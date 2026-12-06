import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders, jsonResponse, paymentMismatch, type PaymentTransaction } from '../_shared/mercadopago.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN');
    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey || !accessToken) {
      console.error('Configuração obrigatória ausente na Edge Function check-pix-status.');
      return jsonResponse({ error: 'O serviço de pagamentos está temporariamente indisponível.' }, 500);
    }

    const authorization = req.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) {
      return jsonResponse({ error: 'Entre na sua conta para consultar o PIX.' }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: authorization } }
    });
    const { data: userData, error: authError } = await userClient.auth.getUser();
    if (authError || !userData.user) return jsonResponse({ error: 'Sessão inválida.' }, 401);

    let body: { transaction_id?: unknown } | null;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: 'Corpo da solicitação inválido.' }, 400);
    }
    if (!body || typeof body !== 'object') {
      return jsonResponse({ error: 'Corpo da solicitação inválido.' }, 400);
    }
    const transactionId = typeof body.transaction_id === 'string' ? body.transaction_id.trim() : '';
    if (!transactionId || transactionId.length > 80) {
      return jsonResponse({ error: 'transaction_id inválido.' }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    const { data: transaction, error: transactionError } = await adminClient
      .from('transactions')
      .select('id, user_id, package_id, mercadopago_payment_id, external_reference, status, amount, currency_id, credits')
      .eq('id', transactionId)
      .eq('user_id', userData.user.id)
      .maybeSingle();
    if (transactionError) {
      console.error('Falha ao consultar transação PIX:', transactionError.message);
      return jsonResponse({ error: 'Não foi possível consultar a transação.' }, 500);
    }
    if (!transaction) return jsonResponse({ error: 'Transação não encontrada.' }, 404);

    if (transaction.status === 'approved') {
      const { data: profile, error: profileError } = await adminClient
        .from('profiles')
        .select('credits')
        .eq('id', userData.user.id)
        .maybeSingle();
      if (profileError || !profile) {
        console.error('Não foi possível ler o saldo após a confirmação:', profileError?.message);
        return jsonResponse({ error: 'Pagamento aprovado; não foi possível atualizar o saldo agora.' }, 500);
      }
      return jsonResponse({ status: 'approved', credits_balance: profile.credits });
    }

    if (['rejected', 'cancelled', 'expired'].includes(transaction.status)) {
      return jsonResponse({ status: transaction.status });
    }
    if (!transaction.mercadopago_payment_id) {
      return jsonResponse({ error: 'O pagamento ainda está sendo registrado. Tente novamente em instantes.' }, 409);
    }

    const mpResponse = await fetch(
      `https://api.mercadopago.com/v1/payments/${encodeURIComponent(transaction.mercadopago_payment_id)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!mpResponse.ok) {
      console.error('Mercado Pago não retornou o status do pagamento:', mpResponse.status);
      return jsonResponse({ error: 'O Mercado Pago não conseguiu confirmar o status agora.' }, 502);
    }

    const payment = (await mpResponse.json()) as Record<string, unknown>;
    const mismatch = paymentMismatch(payment, transaction as PaymentTransaction);
    if (mismatch) {
      console.error('Dados do pagamento não correspondem à transação:', mismatch);
      return jsonResponse({ error: 'Os dados recebidos não correspondem a esta transação.' }, 409);
    }

    const paymentStatus = String(payment.status || '');
    if (paymentStatus === 'approved') {
      const { data: creditResult, error: creditError } = await adminClient.rpc(
        'credit_user_from_transaction',
        { p_payment_id: transaction.mercadopago_payment_id }
      );
      if (creditError) {
        console.error('Falha ao creditar pagamento aprovado:', creditError.message);
        return jsonResponse({ error: 'O pagamento foi aprovado, mas o saldo ainda não foi atualizado.' }, 500);
      }
      if (!creditResult?.ok) {
        console.error('RPC recusou crédito da transação:', creditResult?.reason || 'motivo desconhecido');
        return jsonResponse({ error: 'Não foi possível creditar esta transação.' }, 409);
      }
      return jsonResponse({ status: 'approved', credits_balance: Number(creditResult.credits) });
    }

    const allowedStatuses = ['pending', 'in_process', 'rejected', 'cancelled', 'expired'];
    if (!allowedStatuses.includes(paymentStatus)) {
      console.error('Status de pagamento não suportado:', paymentStatus);
      return jsonResponse({ error: 'O Mercado Pago retornou um status não reconhecido.' }, 502);
    }

    const { error: updateError } = await adminClient
      .from('transactions')
      .update({ status: paymentStatus, updated_at: new Date().toISOString() })
      .eq('id', transaction.id)
      .neq('status', 'approved');
    if (updateError) {
      console.error('Falha ao atualizar status da transação:', updateError.message);
      return jsonResponse({ error: 'Não foi possível atualizar o status do PIX.' }, 500);
    }
    return jsonResponse({ status: paymentStatus });
  } catch (error) {
    console.error('Erro inesperado ao consultar PIX:', error);
    return jsonResponse({ error: 'Não foi possível consultar o PIX. Tente novamente.' }, 500);
  }
});
