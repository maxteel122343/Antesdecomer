export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

export interface PaymentTransaction {
  mercadopago_payment_id: string | null;
  external_reference: string | null;
  user_id: string;
  package_id: string;
  amount: number;
  currency_id: string;
  credits: number;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

export function paymentMismatch(
  payment: Record<string, unknown>,
  transaction: PaymentTransaction
): string | null {
  const metadata =
    payment.metadata && typeof payment.metadata === 'object'
      ? (payment.metadata as Record<string, unknown>)
      : {};
  const paymentAmount = Number(payment.transaction_amount);
  const storedAmount = Number(transaction.amount);

  if (String(payment.id ?? '') !== String(transaction.mercadopago_payment_id ?? '')) {
    return 'O identificador do pagamento não corresponde à transação.';
  }
  if (!Number.isFinite(paymentAmount) || Math.round(paymentAmount * 100) !== Math.round(storedAmount * 100)) {
    return 'O valor confirmado não corresponde ao valor da transação.';
  }
  if (payment.currency_id !== transaction.currency_id || payment.currency_id !== 'BRL') {
    return 'A moeda do pagamento não corresponde à transação.';
  }
  if (payment.external_reference !== transaction.external_reference) {
    return 'A referência externa do pagamento não corresponde à transação.';
  }
  if (
    String(metadata.user_id ?? '') !== transaction.user_id ||
    String(metadata.package_id ?? '') !== transaction.package_id ||
    Number(metadata.credits_amount) !== transaction.credits
  ) {
    return 'Os dados do pacote não correspondem à transação.';
  }
  return null;
}

function constantTimeEquals(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

export async function verifyMercadoPagoSignature(
  signatureHeader: string | null,
  requestId: string | null,
  dataId: string,
  secret: string
): Promise<boolean> {
  if (!signatureHeader || !requestId || !dataId || !secret) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(',').map((part) => {
      const [key, value] = part.trim().split('=');
      return [key, value];
    })
  );
  const timestamp = parts.ts;
  const signature = parts.v1;
  if (!timestamp || !signature) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${timestamp};`;
  const signed = await crypto.subtle.sign('HMAC', key, encoder.encode(manifest));
  const expected = Array.from(new Uint8Array(signed), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return constantTimeEquals(expected.toLowerCase(), signature.toLowerCase());
}
