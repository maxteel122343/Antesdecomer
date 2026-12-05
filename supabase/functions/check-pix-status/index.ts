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
    const mpAccessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN')!;

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Não autenticado.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
    } = await userClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Sessão inválida.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const transactionId = String(body?.transaction_id || '').trim();
    if (!transactionId) {
      return new Response(JSON.stringify({ error: 'transaction_id obrigatório.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: tx } = await adminClient
      .from('transactions')
      .select('*')
      .eq('id', transactionId)
      .eq('user_id', user.id)
      .single();

    if (!tx) {
      return new Response(JSON.stringify({ error: 'Transação não encontrada.' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (tx.status === 'approved') {
      const { data: profile } = await adminClient
        .from('profiles')
        .select('credits')
        .eq('id', user.id)
        .single();
      return new Response(
        JSON.stringify({ status: 'approved', credits_balance: profile?.credits ?? 0 }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const mpResp = await fetch(
      `https://api.mercadopago.com/v1/payments/${encodeURIComponent(tx.mercadopago_payment_id)}`,
      { headers: { Authorization: `Bearer ${mpAccessToken}` } }
    );

    if (mpResp.ok) {
      const payment = await mpResp.json();
      if (payment?.status === 'approved') {
        const { data: rpc } = await adminClient.rpc('credit_user_from_transaction', {
          p_payment_id: tx.mercadopago_payment_id,
        });
        return new Response(
          JSON.stringify({ status: 'approved', credits_balance: rpc?.credits ?? 0 }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (payment?.status === 'rejected' || payment?.status === 'cancelled') {
        await adminClient
          .from('transactions')
          .update({ status: payment.status, updated_at: new Date().toISOString() })
          .eq('id', tx.id);
        return new Response(JSON.stringify({ status: payment.status }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    return new Response(JSON.stringify({ status: tx.status }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erro ao consultar PIX.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
