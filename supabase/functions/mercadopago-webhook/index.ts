import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyMercadoPagoSignature(
  xSignature: string | null,
  xRequestId: string | null,
  dataId: string,
  secret: string
): Promise<boolean> {
  if (!xSignature || !xRequestId || !dataId) return false;

  const parts = Object.fromEntries(
    xSignature.split(',').map((kv) => {
      const [k, v] = kv.trim().split('=');
      return [k, v];
    })
  );
  const ts = parts['ts'];
  const v1 = parts['v1'];
  if (!ts || !v1) return false;

  const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(manifest));
  const computedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return constantTimeEquals(computedHex.toLowerCase(), v1.toLowerCase());
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const mpAccessToken = Deno.env.get('MERCADOPAGO_ACCESS_TOKEN')!;
    const webhookSecret = Deno.env.get('MERCADOPAGO_WEBHOOK_SECRET') || '';

    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const paymentId = String(url.searchParams.get('data.id') || body?.data?.id || body?.id || '').trim();

    if (!paymentId) {
      return new Response(JSON.stringify({ received: true, ignored: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Validação criptográfica da assinatura do webhook (obrigatória quando secret estiver configurada)
    if (webhookSecret) {
      const xSignature = req.headers.get('x-signature');
      const xRequestId = req.headers.get('x-request-id');
      const valid = await verifyMercadoPagoSignature(xSignature, xRequestId, paymentId, webhookSecret);
      if (!valid) {
        return new Response(JSON.stringify({ error: 'Assinatura do webhook inválida.' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    // Consulta autoritativa direta na API do Mercado Pago antes de creditar
    const mpResp = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${mpAccessToken}` },
    });

    if (!mpResp.ok) {
      return new Response(JSON.stringify({ error: 'Não foi possível validar o pagamento no Mercado Pago.' }), {
        status: 502,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const payment = await mpResp.json();
    const mpStatus = String(payment?.status || 'pending');
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    if (mpStatus === 'approved') {
      const { data: rpcResult, error: rpcErr } = await adminClient.rpc('credit_user_from_transaction', {
        p_payment_id: paymentId,
      });
      if (rpcErr) {
        return new Response(JSON.stringify({ error: rpcErr.message }), {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ ok: true, status: 'approved', rpc: rpcResult }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (mpStatus === 'rejected' || mpStatus === 'cancelled') {
      await adminClient
        .from('transactions')
        .update({ status: mpStatus, updated_at: new Date().toISOString() })
        .eq('mercadopago_payment_id', paymentId)
        .eq('status', 'pending');
    }

    return new Response(JSON.stringify({ ok: true, status: mpStatus }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Erro no webhook Mercado Pago.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
