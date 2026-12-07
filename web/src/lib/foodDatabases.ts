import type { ExternalFoodRecord } from '../types';

type OpenFoodFactsProduct = {
  code?: string;
  product_name?: string;
  product_name_pt?: string;
  brands?: string;
  quantity?: string;
  ingredients_text?: string;
  ingredients_text_pt?: string;
  allergens_tags?: string[];
  nutriscore_grade?: string;
  image_front_small_url?: string;
  nutriments?: Record<string, number | string | null | undefined>;
};

type OpenFoodFactsResponse = { products?: OpenFoodFactsProduct[] };
type OpenFoodFactsProductResponse = { status?: number; product?: OpenFoodFactsProduct };
type FoodDataSourceFilter = 'all' | ExternalFoodRecord['source'];

type UsdaNutrient = {
  nutrientId?: number;
  nutrientName?: string;
  unitName?: string;
  value?: number;
};

type UsdaFood = {
  fdcId?: number;
  description?: string;
  brandOwner?: string;
  ingredients?: string;
  foodNutrients?: UsdaNutrient[];
};

type UsdaResponse = { foods?: UsdaFood[] };

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

function numberOrUndefined(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function findUsdaNutrient(food: UsdaFood, id: number, name: string): number | undefined {
  const byId = food.foodNutrients?.find((nutrient) => nutrient.nutrientId === id);
  const nutrient = byId || food.foodNutrients?.find((item) =>
    item.nutrientName?.toLowerCase().includes(name)
  );
  const value = numberOrUndefined(nutrient?.value);
  if (value === undefined) return undefined;
  return nutrient?.unitName?.toLowerCase() === 'kj' ? value / 4.184 : value;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getUsdaSearchQuery(query: string): string {
  const normalizedQuery = normalizeText(query);
  if (/\bfeijao preto\b/.test(normalizedQuery)) {
    return 'beans black mature seeds cooked boiled without salt';
  }
  if (/\bfeijao\b/.test(normalizedQuery)) {
    return 'beans mature seeds cooked boiled without salt';
  }
  return query;
}

function relevanceScore(query: string, record: ExternalFoodRecord): number {
  const normalizedQuery = normalizeText(query);
  const normalizedName = normalizeText(record.name);
  const normalizedBrand = normalizeText(record.brand);
  let score = record.source === 'Open Food Facts' ? 1 : 0;

  if (normalizedName === normalizedQuery) score += 100;
  else if (normalizedName.includes(normalizedQuery)) score += 70;
  else if (normalizedQuery.includes(normalizedName)) score += 50;

  const words = normalizedQuery.split(' ').filter((word) => word.length > 2);
  for (const word of words) {
    if (normalizedName.includes(word)) score += 8;
    else if (normalizedBrand.includes(word)) score += 3;
  }

  return score;
}

function mapOpenFoodFactsProduct(product: OpenFoodFactsProduct): ExternalFoodRecord | null {
  const name = product.product_name_pt || product.product_name;
  if (!name) return null;

  const nutrients = product.nutriments || {};
  const sodiumGrams = numberOrUndefined(nutrients.sodium_100g);
  const nutritionTags: string[] = [];
  if ((sodiumGrams ?? 0) >= 0.6) nutritionTags.push('Alto em sódio');
  if ((numberOrUndefined(nutrients['saturated-fat_100g']) ?? 0) >= 5) {
    nutritionTags.push('Gordura saturada');
  }
  if ((numberOrUndefined(nutrients['energy-kcal_100g']) ?? 0) >= 300) {
    nutritionTags.push('Calorias elevadas');
  }

  return {
    source: 'Open Food Facts',
    externalId: String(product.code || name),
    name,
    brand: product.brands || 'Open Food Facts',
    quantity: product.quantity,
    ingredients: String(product.ingredients_text_pt || product.ingredients_text || '')
      .split(/[,;]/)
      .map((ingredient) => ingredient.trim())
      .filter(Boolean)
      .slice(0, 20),
    allergens: (product.allergens_tags || []).map((allergen) =>
      allergen.split(':').pop()?.replace(/-/g, ' ') || allergen
    ),
    nutritionTags,
    caloriesPer100g: numberOrUndefined(nutrients['energy-kcal_100g']),
    proteinGPer100g: numberOrUndefined(nutrients.proteins_100g),
    carbohydratesGPer100g: numberOrUndefined(nutrients.carbohydrates_100g),
    fatGPer100g: numberOrUndefined(nutrients.fat_100g),
    saturatedFatGPer100g: numberOrUndefined(nutrients['saturated-fat_100g']),
    sugarsGPer100g: numberOrUndefined(nutrients.sugars_100g),
    fiberGPer100g: numberOrUndefined(nutrients.fiber_100g),
    sodiumMgPer100g: sodiumGrams === undefined ? undefined : Math.round(sodiumGrams * 1000),
    nutriScore: product.nutriscore_grade ? product.nutriscore_grade.toUpperCase() : undefined,
    imageUrl: product.image_front_small_url
  };
}

export async function lookupFoodByBarcodeWeb(barcode: string): Promise<ExternalFoodRecord> {
  const digits = barcode.replace(/\D/g, '');
  if (!/^\d{8,14}$/.test(digits)) {
    throw new Error('Digite um código de barras válido, com 8 a 14 dígitos.');
  }

  const fields =
    'code,product_name,product_name_pt,brands,quantity,ingredients_text,ingredients_text_pt,' +
    'allergens_tags,nutriscore_grade,image_front_small_url,nutriments';
  const url = `https://world.openfoodfacts.org/api/v2/product/${digits}?fields=${fields}`;
  const response = await fetchJson<OpenFoodFactsProductResponse>(url);
  if (response.status !== 1 || !response.product) {
    throw new Error('Este código não foi encontrado na Open Food Facts.');
  }

  const record = mapOpenFoodFactsProduct(response.product);
  if (!record) throw new Error('O produto não possui um nome válido na Open Food Facts.');
  return record;
}

export async function searchFoodDatabasesWeb(
  query: string,
  sourceFilter: FoodDataSourceFilter = 'all'
): Promise<ExternalFoodRecord[]> {
  const trimmedQuery = query.trim();
  if (!trimmedQuery) return [];

  const encodedQuery = encodeURIComponent(trimmedQuery);
  const usdaQuery = getUsdaSearchQuery(trimmedQuery);
  const offUrl =
    `https://world.openfoodfacts.org/api/v2/search?search_terms=${encodedQuery}` +
    '&page_size=50&fields=code,product_name,product_name_pt,brands,quantity,ingredients_text,' +
    'ingredients_text_pt,allergens_tags,nutriscore_grade,image_front_small_url,nutriments';
  const usdaUrl = `/api/usda?query=${encodeURIComponent(usdaQuery)}&pageSize=50`;

  const [offResult, usdaResult] = await Promise.allSettled([
    sourceFilter === 'USDA FoodData'
      ? Promise.resolve<OpenFoodFactsResponse>({ products: [] })
      : fetchJson<OpenFoodFactsResponse>(offUrl),
    sourceFilter === 'Open Food Facts'
      ? Promise.resolve<UsdaResponse>({ foods: [] })
      : fetchJson<UsdaResponse>(usdaUrl)
  ]);
  const selectedSourceFailed =
    (sourceFilter === 'Open Food Facts' && offResult.status === 'rejected') ||
    (sourceFilter === 'USDA FoodData' && usdaResult.status === 'rejected');
  if (
    selectedSourceFailed ||
    (sourceFilter === 'all' &&
      offResult.status === 'rejected' &&
      usdaResult.status === 'rejected')
  ) {
    throw new Error('Não foi possível consultar as bases de alimentos. Tente novamente.');
  }

  const records: { record: ExternalFoodRecord; query: string }[] = [];

  if (offResult.status === 'fulfilled' && Array.isArray(offResult.value.products)) {
    for (const product of offResult.value.products) {
      const record = mapOpenFoodFactsProduct(product);
      if (record) records.push({ record, query: trimmedQuery });
    }
  }

  if (usdaResult.status === 'fulfilled' && Array.isArray(usdaResult.value.foods)) {
    for (const food of usdaResult.value.foods) {
      if (!food.description) continue;

      const sodium = findUsdaNutrient(food, 1093, 'sodium');
      const calories = findUsdaNutrient(food, 1008, 'energy');
      const nutritionTags: string[] = [];
      if ((sodium ?? 0) >= 600) nutritionTags.push('Alto em sódio');
      if ((calories ?? 0) >= 300) nutritionTags.push('Calorias elevadas');

      records.push({
        record: {
          source: 'USDA FoodData',
          externalId: String(food.fdcId || food.description),
          name: food.description,
          brand: food.brandOwner || 'USDA',
          ingredients: String(food.ingredients || '')
            .split(/[,;]/)
            .map((ingredient) => ingredient.trim())
            .filter(Boolean)
            .slice(0, 20),
          nutritionTags,
          caloriesPer100g: calories,
          proteinGPer100g: findUsdaNutrient(food, 1003, 'protein'),
          carbohydratesGPer100g: findUsdaNutrient(food, 1005, 'carbohydrate'),
          fatGPer100g: findUsdaNutrient(food, 1004, 'total lipid'),
          saturatedFatGPer100g: findUsdaNutrient(food, 1258, 'saturated'),
          sugarsGPer100g: findUsdaNutrient(food, 2000, 'sugars'),
          fiberGPer100g: findUsdaNutrient(food, 1079, 'fiber'),
          sodiumMgPer100g: sodium
        },
        query: usdaQuery
      });
    }
  }

  return records
    .map(({ record, query }) => ({ record, score: relevanceScore(query, record) }))
    .filter(({ record, score }) => score >= (record.source === 'Open Food Facts' ? 1 : 8))
    .sort(
      (a, b) =>
        Number(Boolean(b.record.imageUrl)) - Number(Boolean(a.record.imageUrl)) ||
        b.score - a.score
    )
    .slice(0, 50)
    .map(({ record }) => record);
}
