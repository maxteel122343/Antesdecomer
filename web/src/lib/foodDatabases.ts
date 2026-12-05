import type { ExternalFoodRecord } from '../types';

const usdaApiKey = (import.meta.env.VITE_USDA_API_KEY as string | undefined) || 'DEMO_KEY';

export async function searchFoodDatabasesWeb(query: string): Promise<ExternalFoodRecord[]> {
  if (!query.trim()) return [];
  const q = encodeURIComponent(query.trim());

  const [offRes, usdaRes] = await Promise.allSettled([
    fetch(
      `https://world.openfoodfacts.org/api/v2/search?search_terms=${q}&page_size=5&fields=code,product_name,product_name_pt,brands,ingredients_text,ingredients_text_pt,allergens_tags,nutriscore_grade,image_front_small_url,nutriments`
    ).then((r) => r.json()),
    fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?query=${q}&api_key=${usdaApiKey}&pageSize=5`).then((r) => r.json())
  ]);

  const results: ExternalFoodRecord[] = [];

  if (offRes.status === 'fulfilled' && Array.isArray(offRes.value?.products)) {
    for (const p of offRes.value.products) {
      const name = p.product_name_pt || p.product_name;
      if (!name) continue;
      const tags: string[] = [];
      if ((p.nutriments?.['sodium_100g'] ?? 0) >= 0.6) tags.push('Alto em sódio');
      if ((p.nutriments?.['saturated-fat_100g'] ?? 0) >= 5) tags.push('Gordura saturada');
      if ((p.nutriments?.['energy-kcal_100g'] ?? 0) >= 300) tags.push('Calorias elevadas');
      if ((p.allergens_tags || []).some((t: string) => t.includes('gluten'))) tags.push('Glúten');

      results.push({
        source: 'Open Food Facts',
        externalId: String(p.code || name),
        name,
        brand: p.brands || 'Open Food Facts',
        ingredients: String(p.ingredients_text_pt || p.ingredients_text || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8),
        nutritionTags: tags,
        caloriesPer100g: p.nutriments?.['energy-kcal_100g'] ? Math.round(p.nutriments['energy-kcal_100g']) : undefined,
        sodiumMgPer100g: p.nutriments?.['sodium_100g'] ? Math.round(p.nutriments['sodium_100g'] * 1000) : undefined,
        nutriScore: p.nutriscore_grade ? String(p.nutriscore_grade).toUpperCase() : undefined,
        imageUrl: p.image_front_small_url
      });
    }
  }

  if (usdaRes.status === 'fulfilled' && Array.isArray(usdaRes.value?.foods)) {
    for (const u of usdaRes.value.foods) {
      const energy = u.foodNutrients?.find((n: { nutrientName: string }) =>
        n.nutrientName?.toLowerCase().includes('energy')
      )?.value;
      const sodium = u.foodNutrients?.find((n: { nutrientName: string }) =>
        n.nutrientName?.toLowerCase().includes('sodium')
      )?.value;
      const tags: string[] = [];
      if ((sodium ?? 0) >= 600) tags.push('Alto em sódio');
      if ((energy ?? 0) >= 300) tags.push('Calorias elevadas');

      results.push({
        source: 'USDA FoodData',
        externalId: String(u.fdcId),
        name: u.description,
        brand: u.brandOwner || 'USDA Padrão',
        ingredients: String(u.ingredients || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8),
        nutritionTags: tags,
        caloriesPer100g: energy ? Math.round(energy) : undefined,
        sodiumMgPer100g: sodium ? Math.round(sodium) : undefined
      });
    }
  }

  return results;
}
