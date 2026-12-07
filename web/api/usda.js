export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const query = typeof req.query.query === 'string' ? req.query.query.trim() : '';
  if (!query || query.length > 120) {
    res.status(400).json({ error: 'A food query is required (maximum 120 characters).' });
    return;
  }

  const pageSizeValue = Number(req.query.pageSize);
  const pageSize = Number.isFinite(pageSizeValue)
    ? Math.max(1, Math.min(50, Math.floor(pageSizeValue)))
    : 50;
  const apiKey = process.env.USDA_API_KEY || 'DEMO_KEY';
  const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
  url.searchParams.set('query', query);
  url.searchParams.set('pageSize', String(pageSize));
  url.searchParams.set('api_key', apiKey);

  try {
    const response = await fetch(url);
    res.status(response.status);
    res.setHeader('Content-Type', response.headers.get('content-type') || 'application/json');
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.send(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.status(502).json({ error: 'FoodData Central request failed.' });
  }
}
