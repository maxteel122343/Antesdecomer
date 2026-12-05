import type { AiCrossAnalysis } from '../types';

const accountId = (import.meta.env.VITE_CLOUDFLARE_ACCOUNT_ID as string | undefined) || '';
const apiToken = (import.meta.env.VITE_CLOUDFLARE_API_TOKEN as string | undefined) || '';

export const isCloudflareConfigured =
  Boolean(accountId) &&
  Boolean(apiToken) &&
  !accountId.startsWith('YOUR_') &&
  !apiToken.startsWith('YOUR_');

const cfUrl = (model: string) => `/api/cf-ai/accounts/${accountId}/ai/run/${model}`;

function extractJson(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    return null;
  }
}

export async function analyzeFoodImageWeb(file: File): Promise<{
  foodName: string;
  description: string;
  ingredients: string[];
  nutritionTags: string[];
}> {
  if (!isCloudflareConfigured) {
    throw new Error('Configure VITE_CLOUDFLARE_ACCOUNT_ID e VITE_CLOUDFLARE_API_TOKEN no arquivo .env.');
  }

  const buffer = await file.arrayBuffer();
  const base64 = btoa(
    new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
  );

  // 1. Fast classification with ResNet-50
  let resnetHints: string[] = [];
  try {
    const resNetResp = await fetch(cfUrl('@cf/microsoft/resnet-50'), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/octet-stream'
      },
      body: buffer
    });
    if (resNetResp.ok) {
      const json = await resNetResp.json();
      resnetHints = (json.result || []).slice(0, 3).map((x: { label: string }) => x.label);
    }
  } catch {
    // Continue with vision model even if ResNet hint fails
  }

  // 2. Multimodal analysis with Llama 3.2 Vision
  const prompt = `Analise esta foto de alimento e responda EXCLUSIVAMENTE em JSON válido:
{
  "food_name": "nome curto em português",
  "description": "resumo nutricional em 1 frase",
  "ingredients": ["ingrediente 1", "ingrediente 2"],
  "nutrition_tags": ["Alto em sódio", "Glúten", "Calorias elevadas"]
}
Hints: ${resnetHints.join(', ')}`;

  const visionResp = await fetch(cfUrl('@cf/meta/llama-3.2-11b-vision-instruct'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64}` } }
          ]
        }
      ],
      max_tokens: 350
    })
  });

  if (!visionResp.ok) {
    throw new Error(`Cloudflare Vision HTTP ${visionResp.status}`);
  }
  const visionJson = await visionResp.json();
  const parsed = extractJson(visionJson?.result?.response || '');

  return {
    foodName: String(parsed?.food_name || resnetHints[0] || 'Alimento Escaneado'),
    description: String(parsed?.description || 'Alimento analisado por Cloudflare Workers AI.'),
    ingredients: Array.isArray(parsed?.ingredients) ? parsed.ingredients.map(String) : ['Ingredientes em análise'],
    nutritionTags: Array.isArray(parsed?.nutrition_tags) ? parsed.nutrition_tags.map(String) : ['Analisado por IA']
  };
}

export async function crossAnalyzeCommentWeb(
  foodName: string,
  ingredients: string[],
  commentText: string
): Promise<AiCrossAnalysis> {
  if (!isCloudflareConfigured) {
    throw new Error('Configure VITE_CLOUDFLARE_ACCOUNT_ID e VITE_CLOUDFLARE_API_TOKEN no arquivo .env.');
  }

  const resp = await fetch(cfUrl('@cf/meta/llama-3.1-8b-instruct'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messages: [
        { role: 'system', content: 'Responda apenas JSON válido em português brasileiro.' },
        {
          role: 'user',
          content: `Alimento: ${foodName}. Ingredientes: ${ingredients.join(', ')}. Relato: "${commentText}". Retorne {"scientific_explanation":"máximo 2 frases","accuracy_percent":88,"matched_ingredients":["ingrediente"]}`
        }
      ],
      max_tokens: 260
    })
  });

  if (!resp.ok) throw new Error(`Cloudflare AI HTTP ${resp.status}`);
  const json = await resp.json();
  const parsed = extractJson(json?.result?.response || '');

  return {
    commentText,
    scientificExplanation: String(
      parsed?.scientific_explanation || json?.result?.response || 'Correlação científica avaliada entre ingredientes e relato.'
    ),
    accuracyPercent: Number(parsed?.accuracy_percent || 86),
    matchedIngredients: Array.isArray(parsed?.matched_ingredients) ? parsed.matched_ingredients.map(String) : [],
    modelUsed: '@cf/meta/llama-3.1-8b-instruct'
  };
}
