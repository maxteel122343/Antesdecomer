import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const mpAccessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN');
    const appBaseUrl = Deno.env.get('APP_BASE_URL') || supabaseUrl;

    if (!mpAccessToken) {
      return new Response(
        JSON.stringify({ error: 'MERCADOPAGO_ACCESS_TOKEN não configurado nos Secrets do Supabase.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Token de autenticação ausente.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authErr,
    } = await userClient.auth.getUser();

    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Sessão inválida. Faça login novamente.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const packageId = String(body?.package_id || '').trim();
    if (!packageId) {
      return new Response(JSON.stringify({ error: 'package_id é obrigatório.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: pkg, error: pkgErr } = await adminClient
      .from('credit_packages')
      .select('*')
      .eq('id', packageId)
      .eq('active', true)
      .single();

    if (pkgErr || !pkg) {
      return new Response(JSON.stringify({ error: 'Pacote de créditos não encontrado.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const idempotencyKey = crypto.randomUUID();
    const notificationUrl = `${supabaseUrl}/functions/v1/mercadopago-webhook`;

    const mpPayload = {
      transaction_amount: Number(pkg.price),
      description: `Escanear Alimento - ${pkg.name} (${pkg.credits_amount} créditos IA)`,
      payment_method_id: 'pix',
      notification_url: notificationUrl,
      external_reference: `${user.id}:${pkg.id}:${idempotencyKey}`,
      payer: {
        email: user.email || 'usuario@escanearalimento.app',
        first_name: String(user.user_metadata?.display_name || 'Usuario').slice(0, 40),
      },
      metadata: {
        user_id: user.id,
        package_id: pkg.id,
        credits_amount: pkg.credits_amount,
        app_base_url: appBaseUrl,
      },
    };

    const mpResp = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mpAccessToken}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(mpPayload),
    });

    const mpData = await mpResp.json();
    if (!mpResp.ok) {
      return new Response(
        JSON.stringify({ error: mpData?.message || 'Erro ao criar pagamento PIX no Mercado Pago.', details: mpData }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const txData = mpData?.point_of_interaction?.transaction_data || {};
    const paymentId = String(mpData.id);
    const qrCode = String(txData.qr_code || '');
    const qrCodeBase64 = String(txData.qr_code_base64 || '');
    const ticketUrl = String(txData.ticket_url || '');

    const { data: insertedTx, error: txErr } = await adminClient
      .from('transactions')
      .insert({
        user_id: user.id,
        package_id: pkg.id,
        mercadopago_payment_id: paymentId,
        status: 'pending',
        amount: Number(pkg.price),
        credits: Number(pkg.credits_amount),
        pix_qr_code: qrCode,
        pix_qr_code_base64: qrCodeBase64,
        pix_ticket_url: ticketUrl,
      })
      .select('*')
      .single();

    if (txErr) {
      return new Response(JSON.stringify({ error: 'Falha ao registrar transação no banco.' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        transaction_id: insertedTx.id,
        mercadopago_payment_id: paymentId,
        status: insertedTx.status,
        amount: insertedTx.amount,
        credits: insertedTx.credits,
        qr_code: qrCode,
        qr_code_base64: qrCodeBase64,
        ticket_url: ticketUrl,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erro interno ao gerar PIX.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
