import type { AiCrossAnalysis, FitnessNutritionData, FoodPost } from '../types';
import { foodMatchText, rankSimilarFoodPosts } from './foodSimilarity';

const cfUrl = (model: string) => `/api/cf-ai?model=${encodeURIComponent(model)}`;

async function assertCloudflareResponse(response: Response, operation: string): Promise<void> {
  if (response.ok) return;

  const body = await response.text();
  let detail = body.slice(0, 200);
  if (body) {
    try {
      const payload = JSON.parse(body) as {
        errors?: { code?: number; message?: string }[];
        error?: string;
        message?: string;
      };
      detail = Array.isArray(payload.errors)
        ? payload.errors.map((error) => error.message).filter(Boolean).join('; ')
        : payload.message || payload.error || detail;
    } catch {
      // Keep the HTTP status if the upstream response is not JSON.
    }
  }

  const userDetail = detail.replace(/cloudflare/gi, 'Nutrita');
  throw new Error(
    `${operation} HTTP ${response.status}${userDetail ? `: ${userDetail}` : ''}`
  );
}

function responseText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value == null) return '';
  return JSON.stringify(value) ?? String(value);
}

function extractJson(value: unknown): Record<string, unknown> | null {
  const raw = responseText(value);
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
  analysisLabels: string[];
}> {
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
    "food_name": "nome específico do alimento ou prato em português; identifique o conteúdo, não o recipiente",
    "description": "descrição objetiva da aparência, composição e preparo visíveis",
  "ingredients": ["ingrediente 1", "ingrediente 2"],
  "nutrition_tags": ["Alto em sódio", "Glúten", "Calorias elevadas"]
}
  Se não conseguir identificar o prato com segurança, use um nome genérico em vez de adivinhar.
Hints: ${resnetHints.join(', ')}`;

  const visionResp = await fetch(cfUrl('@cf/meta/llama-3.2-11b-vision-instruct'), {
    method: 'POST',
    headers: {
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

  await assertCloudflareResponse(visionResp, 'Nutrita Vision');
  const visionJson = await visionResp.json();
  const parsed = extractJson(visionJson?.result?.response || '');

  return {
    foodName: String(parsed?.food_name || resnetHints[0] || 'Alimento Escaneado'),
    description: String(parsed?.description || 'Alimento analisado pela Nutrita.'),
    ingredients: Array.isArray(parsed?.ingredients) ? parsed.ingredients.map(String) : ['Ingredientes em análise'],
    nutritionTags: Array.isArray(parsed?.nutrition_tags) ? parsed.nutrition_tags.map(String) : ['Analisado por IA'],
    analysisLabels: resnetHints
  };
}

export async function estimateFitnessNutritionWeb(
  image: File | string,
  foodName: string,
  description: string
): Promise<FitnessNutritionData> {
  let blob: Blob;
  if (image instanceof File) {
    blob = image;
  } else if (image.startsWith('data:image/')) {
    const response = await fetch(image);
    if (!response.ok) throw new Error('Não foi possível carregar a imagem para estimar os macros.');
    blob = await response.blob();
  } else {
    const response = await fetch(image);
    if (!response.ok) throw new Error('Não foi possível carregar a imagem para estimar os macros.');
    blob = await response.blob();
  }

  const buffer = await blob.arrayBuffer();
  const base64 = btoa(
    new Uint8Array(buffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
  );
  const prompt = `Estime os valores nutricionais aproximados por 100 g do alimento visível na imagem.
Use o nome e a descrição apenas como contexto; não invente precisão que a imagem não permite.
Responda exclusivamente com JSON válido:
{"calories_kcal_per_100g":0,"protein_g_per_100g":0,"carbohydrates_g_per_100g":0,"fat_g_per_100g":0}
Nome informado: ${foodName}
Descrição informada: ${description}`;

  const response = await fetch(cfUrl('@cf/meta/llama-3.2-11b-vision-instruct'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            {
              type: 'image_url',
              image_url: { url: `data:${blob.type || 'image/jpeg'};base64,${base64}` }
            }
          ]
        }
      ],
      max_tokens: 160,
      temperature: 0
    })
  });

  await assertCloudflareResponse(response, 'Estimativa nutricional');
  const payload = await response.json();
  const parsed = extractJson(payload?.result?.response || '');
  const readValue = (key: string): number => {
    const rawValue = parsed?.[key];
    if (
      (typeof rawValue !== 'number' && typeof rawValue !== 'string') ||
      (typeof rawValue === 'string' && !rawValue.trim())
    ) {
      throw new Error('A IA não retornou valores nutricionais válidos. Tente novamente.');
    }
    const value = Number(rawValue);
    if (!Number.isFinite(value) || value < 0 || value > 1000) {
      throw new Error('A IA não retornou valores nutricionais válidos. Tente novamente.');
    }
    return value;
  };

  return {
    caloriesKcalPer100g: readValue('calories_kcal_per_100g'),
    proteinGPer100g: readValue('protein_g_per_100g'),
    carbohydratesGPer100g: readValue('carbohydrates_g_per_100g'),
    fatGPer100g: readValue('fat_g_per_100g')
  };
}

export async function findSimilarCommunityFoodPostsWeb(
  post: FoodPost,
  candidates: FoodPost[]
): Promise<{ post: FoodPost; score: number }[]> {
  const eligibleCandidates = candidates.filter(
    (candidate) =>
      candidate.id !== post.id &&
      candidate.isCommunityPost &&
      (!post.authorId || candidate.authorId !== post.authorId) &&
      candidate.imageUrl &&
      candidate.imageUrl !== '/images/burger.jpg'
  );
  if (eligibleCandidates.length === 0) return [];

  const texts = [post, ...eligibleCandidates].map(foodMatchText);
  const response = await fetch(cfUrl('@cf/baai/bge-m3'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text: texts })
  });

  await assertCloudflareResponse(response, 'Nutrita - busca de alimentos');
  const payload = (await response.json()) as { result?: { data?: number[][] } };
  const embeddings = payload.result?.data;
  if (
    !Array.isArray(embeddings) ||
    embeddings.length !== texts.length ||
    embeddings.some(
      (embedding) =>
        !Array.isArray(embedding) || embedding.some((value) => !Number.isFinite(value))
    )
  ) {
    throw new Error('A Nutrita não retornou dados válidos para comparar os alimentos.');
  }

  return rankSimilarFoodPosts(post, eligibleCandidates, embeddings);
}

export async function crossAnalyzeCommentWeb(
  foodName: string,
  ingredients: string[],
  commentText: string
): Promise<AiCrossAnalysis> {
  const resp = await fetch(cfUrl('@cf/meta/llama-3.1-8b-instruct'), {
    method: 'POST',
    headers: {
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

  await assertCloudflareResponse(resp, 'Nutrita');
  const json = await resp.json();
  const raw = responseText(json?.result?.response);
  const parsed = extractJson(raw);

  return {
    commentText,
    scientificExplanation: String(
      parsed?.scientific_explanation || raw || 'Correlação científica avaliada entre ingredientes e relato.'
    ),
    accuracyPercent: Number(parsed?.accuracy_percent || 86),
    matchedIngredients: Array.isArray(parsed?.matched_ingredients) ? parsed.matched_ingredients.map(String) : [],
    modelUsed: '@cf/meta/llama-3.1-8b-instruct'
  };
}

async function toBase64FromInput(input?: File | string | null): Promise<string | null> {
  if (!input) return null;
  try {
    if (input instanceof File) {
      const buf = await input.arrayBuffer();
      return btoa(new Uint8Array(buf).reduce((d, b) => d + String.fromCharCode(b), ''));
    }
    const resp = await fetch(input);
    if (!resp.ok) return null;
    const buf = await resp.arrayBuffer();
    return btoa(new Uint8Array(buf).reduce((d, b) => d + String.fromCharCode(b), ''));
  } catch {
    return null;
  }
}

export async function chatNutritionWeb(
  userMessage: string,
  foodName: string,
  ingredients: string[],
  imageInput?: File | string | null,
  factsContext = '',
  conversationHistory: { role: 'user' | 'assistant'; content: string }[] = []
): Promise<{
  introText: string;
  possibleCauses: string[];
  recommendations: string[];
}> {
  const base64 = await toBase64FromInput(imageInput);
  const useVision = Boolean(base64);
  const model = useVision ? '@cf/meta/llama-3.2-11b-vision-instruct' : '@cf/meta/llama-3.1-8b-instruct';

  const prompt = `Você é um assistente nutricionista científico do app Escanear Alimento.
Alimento em foco: ${foodName}
Ingredientes conhecidos: ${ingredients.join(', ')}
Dados nutricionais e fonte disponíveis:
${factsContext.trim() || 'Nenhum dado nutricional verificado foi fornecido.'}
Pergunta atual do usuário: "${userMessage}"

Converse naturalmente e responda primeiro à pergunta atual, considerando o histórico da conversa. Faça uma pergunta curta quando precisar saber a variedade, o preparo ou a porção para responder com segurança; não repita um relatório completo em toda mensagem. Use os dados fornecidos sem alterar números, unidades ou fonte. Diferencie sempre valores por 100 g de valores por porção. Não estime calorias, peso, porção, ingredientes ou alergênicos ausentes; diga claramente quando a informação não estiver disponível. Não faça diagnóstico médico.
Se houver registros de variedades ou preparos diferentes e o usuário não especificar qual deseja, deixe a diferença clara e não escolha um valor como se fosse universal. Cite a fonte dos valores utilizados.

Responda em texto simples, com no máximo 3 frases curtas. Não use títulos como "Introdução", não repita a lista de ingredientes ou dados que não sejam necessários e não use listas genéricas.`;

  const recentHistory = conversationHistory.slice(-10).map((turn) => ({
    role: turn.role,
    content: turn.content.slice(0, 1200)
  }));
  const userContent = useVision
    ? [
        { type: 'text', text: prompt },
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64}` } }
      ]
    : prompt;
  const messages = [
    {
      role: 'system',
      content: 'Responda em português brasileiro, mantenha o contexto da conversa e use texto simples, curto e direto, sem markdown.'
    },
    ...recentHistory,
    { role: 'user', content: userContent }
  ];

  const resp = await fetch(cfUrl(model), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ messages, max_tokens: 480 })
  });

  await assertCloudflareResponse(resp, 'Nutrita');
  const json = await resp.json();
  const raw = responseText(json?.result?.response);
  const parsed = extractJson(raw);

  return {
    introText: String(parsed?.intro_text || raw || `Análise gerada para ${foodName}.`),
    possibleCauses: Array.isArray(parsed?.possible_causes) ? parsed.possible_causes.map(String) : [],
    recommendations: Array.isArray(parsed?.recommendations) ? parsed.recommendations.map(String) : []
  };
}

