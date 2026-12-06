import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, jsonResponse } from '../_shared/mercadopago.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN');
    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey || !accessToken) {
      console.error('Configuração obrigatória ausente na Edge Function create-pix-payment.');
      return jsonResponse({ error: 'O serviço de pagamentos está temporariamente indisponível.' }, 500);
    }

    const authorization = req.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Entre na sua conta para gerar um PIX.' }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: authorization } }
    });
    const { data: userData, error: authError } = await userClient.auth.getUser();
    if (authError || !userData.user) {
      return jsonResponse({ error: 'Sessão inválida. Entre novamente.' }, 401);
    }
    if (!userData.user.email) {
      return jsonResponse({ error: 'Adicione um e-mail à sua conta antes de gerar o PIX.' }, 400);
    }

    let body: { package_id?: unknown } | null;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: 'Corpo da solicitação inválido.' }, 400);
    }
    if (!body || typeof body !== 'object') {
      return jsonResponse({ error: 'Corpo da solicitação inválido.' }, 400);
    }
    const packageId = typeof body.package_id === 'string' ? body.package_id.trim() : '';
    if (!packageId || packageId.length > 64) {
      return jsonResponse({ error: 'package_id inválido.' }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    const { data: creditPackage, error: packageError } = await adminClient
      .from('credit_packages')
      .select('id, name, price, credits_amount')
      .eq('id', packageId)
      .eq('active', true)
      .maybeSingle();
    if (packageError) {
      console.error('Falha ao consultar pacote de créditos:', packageError.message);
      return jsonResponse({ error: 'Não foi possível validar o pacote de créditos.' }, 500);
    }
    if (!creditPackage) return jsonResponse({ error: 'Pacote de créditos não encontrado.' }, 404);

    const idempotencyKey = crypto.randomUUID();
    const externalReference = `${userData.user.id}:${creditPackage.id}:${idempotencyKey}`;
    const notificationUrl = `${supabaseUrl}/functions/v1/mercadopago-webhook`;
    const { data: transaction, error: createTransactionError } = await adminClient
      .from('transactions')
      .insert({
        user_id: userData.user.id,
        package_id: creditPackage.id,
        external_reference: externalReference,
        status: 'pending',
        amount: Number(creditPackage.price),
        currency_id: 'BRL',
        credits: Number(creditPackage.credits_amount)
      })
      .select('id')
      .single();
    if (createTransactionError || !transaction) {
      console.error('Falha ao criar registro inicial do PIX:', createTransactionError?.message || 'sem resposta');
      return jsonResponse({ error: 'Não foi possível iniciar a transação PIX.' }, 500);
    }

    const paymentPayload = {
      transaction_amount: Number(creditPackage.price),
      description: `Escanear Alimento - ${creditPackage.name} (${creditPackage.credits_amount} créditos)`,
      payment_method_id: 'pix',
      notification_url: notificationUrl,
      external_reference: externalReference,
      payer: {
        email: userData.user.email,
        first_name: String(userData.user.user_metadata?.display_name || 'Usuario').slice(0, 40)
      },
      metadata: {
        user_id: userData.user.id,
        package_id: creditPackage.id,
        credits_amount: Number(creditPackage.credits_amount)
      }
    };

    const mpResponse = await fetch('https://api.mercadopago.com/v1/payments', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': idempotencyKey
      },
      body: JSON.stringify(paymentPayload)
    });
    const mpPayload = (await mpResponse.json()) as Record<string, unknown>;
    if (!mpResponse.ok) {
      console.error('Mercado Pago recusou a criação do PIX:', mpPayload.message || mpResponse.status);
      const { error: rejectedUpdateError } = await adminClient
        .from('transactions')
        .update({ status: 'rejected', updated_at: new Date().toISOString() })
        .eq('id', transaction.id)
        .eq('status', 'pending');
      if (rejectedUpdateError) {
        console.error('Falha ao registrar recusa da criação do PIX:', rejectedUpdateError.message);
      }
      return jsonResponse({ error: 'O Mercado Pago não conseguiu gerar o PIX. Tente novamente.' }, 502);
    }

    const paymentId = String(mpPayload.id || '');
    const interaction =
      mpPayload.point_of_interaction && typeof mpPayload.point_of_interaction === 'object'
        ? (mpPayload.point_of_interaction as Record<string, unknown>)
        : {};
    const transactionData =
      interaction.transaction_data && typeof interaction.transaction_data === 'object'
        ? (interaction.transaction_data as Record<string, unknown>)
        : {};
    const qrCode = typeof transactionData.qr_code === 'string' ? transactionData.qr_code : '';
    const qrCodeBase64 =
      typeof transactionData.qr_code_base64 === 'string' ? transactionData.qr_code_base64 : '';
    const ticketUrl = typeof transactionData.ticket_url === 'string' ? transactionData.ticket_url : '';
    if (!paymentId || !qrCode) {
      console.error('Mercado Pago não retornou o identificador e o código PIX esperados.');
      const { error: rejectedUpdateError } = await adminClient
        .from('transactions')
        .update({ status: 'rejected', updated_at: new Date().toISOString() })
        .eq('id', transaction.id)
        .eq('status', 'pending');
      if (rejectedUpdateError) {
        console.error('Falha ao registrar PIX sem os dados esperados:', rejectedUpdateError.message);
      }
      return jsonResponse({ error: 'O Mercado Pago não retornou os dados necessários para o PIX.' }, 502);
    }

    const expiresAt =
      typeof mpPayload.date_of_expiration === 'string' ? mpPayload.date_of_expiration : null;
    const { data: updatedTransaction, error: transactionError } = await adminClient
      .from('transactions')
      .update({
        mercadopago_payment_id: paymentId,
        pix_qr_code: qrCode,
        pix_qr_code_base64: qrCodeBase64 || null,
        pix_ticket_url: ticketUrl || null,
        expires_at: expiresAt
      })
      .eq('id', transaction.id)
      .select('id, status, amount, credits')
      .single();
    if (transactionError || !updatedTransaction) {
      console.error('Falha ao registrar transação PIX:', transactionError?.message || 'sem resposta');
      return jsonResponse({ error: 'O pagamento foi criado, mas não foi possível registrar a transação. Contate o suporte antes de pagar.' }, 500);
    }

    return jsonResponse({
      transaction_id: updatedTransaction.id,
      package_id: creditPackage.id,
      mercadopago_payment_id: paymentId,
      status: updatedTransaction.status,
      amount: Number(updatedTransaction.amount),
      credits: Number(updatedTransaction.credits),
      qr_code: qrCode,
      qr_code_base64: qrCodeBase64 || null,
      ticket_url: ticketUrl || null,
      expires_at: expiresAt
    });
  } catch (error) {
    console.error('Erro inesperado ao gerar PIX:', error);
    return jsonResponse({ error: 'Não foi possível gerar o PIX. Tente novamente.' }, 500);
  }
});
