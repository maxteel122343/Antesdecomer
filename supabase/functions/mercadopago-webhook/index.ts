import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  jsonResponse,
  paymentMismatch,
  verifyMercadoPagoSignature,
  type PaymentTransaction
} from '../_shared/mercadopago.ts';

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return jsonResponse({ error: 'Método não permitido.' }, 405);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const accessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN');
    const webhookSecret = Deno.env.get('MERCADOPAGO_WEBHOOK_SECRET');
    if (!supabaseUrl || !serviceRoleKey || !accessToken || !webhookSecret) {
      console.error('Configuração obrigatória ausente na Edge Function mercadopago-webhook.');
      return jsonResponse({ error: 'Configuração do webhook incompleta.' }, 500);
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return jsonResponse({ error: 'Notificação inválida.' }, 400);
    }

    const eventType = String(body.type || body.topic || '');
    if (eventType && eventType !== 'payment') {
      return jsonResponse({ received: true, ignored: true });
    }
    const data =
      body.data && typeof body.data === 'object' ? (body.data as Record<string, unknown>) : {};
    const url = new URL(req.url);
    const paymentId = String(url.searchParams.get('data.id') || data.id || body.id || '').trim();
    if (!paymentId) return jsonResponse({ error: 'Identificador de pagamento ausente.' }, 400);

    const signatureIsValid = await verifyMercadoPagoSignature(
      req.headers.get('x-signature'),
      req.headers.get('x-request-id'),
      paymentId,
      webhookSecret
    );
    if (!signatureIsValid) {
      return jsonResponse({ error: 'Assinatura do webhook inválida.' }, 401);
    }

    const mpResponse = await fetch(
      `https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!mpResponse.ok) {
      console.error('Mercado Pago não permitiu validar a notificação:', mpResponse.status);
      return jsonResponse({ error: 'Não foi possível validar o pagamento agora.' }, 502);
    }
    const payment = (await mpResponse.json()) as Record<string, unknown>;
    if (String(payment.id || '') !== paymentId) {
      return jsonResponse({ error: 'O identificador retornado não corresponde à notificação.' }, 409);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    let { data: transaction, error: transactionError } = await adminClient
      .from('transactions')
      .select('id, user_id, package_id, mercadopago_payment_id, external_reference, status, amount, currency_id, credits')
      .eq('mercadopago_payment_id', paymentId)
      .maybeSingle();
    if (transactionError) {
      console.error('Falha ao localizar transação do webhook:', transactionError.message);
      return jsonResponse({ error: 'Não foi possível localizar a transação.' }, 500);
    }
    if (!transaction) {
      const externalReference =
        typeof payment.external_reference === 'string' ? payment.external_reference : '';
      if (externalReference) {
        const recovery = await adminClient
          .from('transactions')
          .select('id, user_id, package_id, mercadopago_payment_id, external_reference, status, amount, currency_id, credits')
          .eq('external_reference', externalReference)
          .maybeSingle();
        transaction = recovery.data;
        transactionError = recovery.error;
      }
    }
    if (transactionError) {
      console.error('Falha ao localizar transação do webhook:', transactionError.message);
      return jsonResponse({ error: 'Não foi possível localizar a transação.' }, 500);
    }
    if (!transaction) {
      console.error('Notificação recebida para pagamento ainda não registrado:', paymentId);
      return jsonResponse({ error: 'Transação ainda não registrada.' }, 503);
    }

    const candidateTransaction: PaymentTransaction = {
      ...transaction,
      mercadopago_payment_id: transaction.mercadopago_payment_id || paymentId
    };
    const mismatch = paymentMismatch(payment, candidateTransaction);
    if (mismatch) {
      console.error('Dados do pagamento não correspondem à transação:', mismatch);
      return jsonResponse({ error: 'Os dados recebidos não correspondem à transação.' }, 409);
    }
    if (!transaction.mercadopago_payment_id) {
      const { error: recoveryError } = await adminClient
        .from('transactions')
        .update({ mercadopago_payment_id: paymentId, updated_at: new Date().toISOString() })
        .eq('id', transaction.id)
        .is('mercadopago_payment_id', null);
      if (recoveryError) {
        console.error('Falha ao reparar transação recebida pelo webhook:', recoveryError.message);
        return jsonResponse({ error: 'Não foi possível registrar o pagamento recebido.' }, 500);
      }
    }

    const paymentStatus = String(payment.status || '');
    if (paymentStatus === 'approved') {
      const { data: creditResult, error: creditError } = await adminClient.rpc(
        'credit_user_from_transaction',
        { p_payment_id: paymentId }
      );
      if (creditError) {
        console.error('Falha ao creditar pagamento aprovado:', creditError.message);
        return jsonResponse({ error: 'O pagamento foi aprovado, mas o saldo não foi atualizado.' }, 500);
      }
      if (!creditResult?.ok) {
        console.error('RPC recusou crédito da transação:', creditResult?.reason || 'motivo desconhecido');
        return jsonResponse({ error: 'Não foi possível creditar esta transação.' }, 409);
      }
      return jsonResponse({ received: true, status: 'approved' });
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
      console.error('Falha ao salvar status recebido pelo webhook:', updateError.message);
      return jsonResponse({ error: 'Não foi possível atualizar a transação.' }, 500);
    }
    return jsonResponse({ received: true, status: paymentStatus });
  } catch (error) {
    console.error('Erro inesperado no webhook do Mercado Pago:', error);
    return jsonResponse({ error: 'Falha ao processar a notificação do pagamento.' }, 500);
  }
});
