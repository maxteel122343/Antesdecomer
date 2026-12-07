const allowedModels = new Set([
  '@cf/microsoft/resnet-50',
  '@cf/meta/llama-3.2-11b-vision-instruct',
  '@cf/meta/llama-3.1-8b-instruct',
  '@cf/baai/bge-m3'
]);

export const config = {
  api: {
    bodyParser: false
  }
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || process.env.VITE_CLOUDFLARE_ACCOUNT_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) {
    res.status(500).json({ error: 'Cloudflare AI is not configured on the server.' });
    return;
  }

  const model = Array.isArray(req.query.model) ? req.query.model[0] : req.query.model;
  if (!allowedModels.has(model)) {
    res.status(404).json({ error: 'Unsupported Cloudflare AI model.' });
    return;
  }

  const contentType = req.headers['content-type'];
  if (contentType !== 'application/json' && contentType !== 'application/octet-stream') {
    res.status(415).json({ error: 'Unsupported content type.' });
    return;
  }

  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': contentType
        },
        body: Buffer.concat(chunks)
      }
    );

    res.status(response.status);
    res.setHeader('Content-Type', response.headers.get('content-type') || 'application/json');
    res.send(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.status(502).json({ error: 'Cloudflare AI request failed.' });
  }
}
