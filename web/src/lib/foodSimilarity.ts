import type { FoodPost } from '../types';

export interface RankedFoodPost {
  post: FoodPost;
  score: number;
}

const FOOD_FAMILIES: Record<string, string[]> = {
  coffee: ['cafe', 'cafes', 'cafezinho', 'coffee', 'espresso', 'expresso', 'cappuccino', 'capuccino', 'latte', 'macchiato', 'mocha'],
  hamburger: ['hamburguer', 'hamburgueres', 'hamburger', 'hamburgers', 'burger', 'burguer', 'burgers', 'cheeseburger', 'cheeseburguer'],
  pizza: ['pizza', 'pizzas'],
  sushi: ['sushi', 'sashimi', 'nigiri', 'temaki'],
  pasta: ['macarrao', 'massa', 'lasanha', 'ravioli', 'espaguete', 'spaghetti', 'penne', 'nhoque'],
  salad: ['salada'],
  soup: ['sopa', 'caldo', 'soup'],
  sandwich: ['sanduiche', 'sandwich', 'panini', 'wrap'],
  cake: ['bolo', 'cake', 'cupcake', 'muffin'],
  beans: ['feijao', 'feijoes', 'feijoada', 'bean', 'beans'],
  rice: ['arroz', 'risoto', 'rice']
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getFoodFamily(name: string): string | undefined {
  const words = new Set(normalizeText(name).split(' '));
  return Object.entries(FOOD_FAMILIES).find(([, keywords]) =>
    keywords.some((keyword) => words.has(keyword))
  )?.[0];
}

export function foodMatchText(post: FoodPost): string {
  const ingredients = post.ingredients.slice(0, 8).join(', ');
  const analysisLabels = post.analysisLabels?.slice(0, 8).join(', ');
  return [
    `Alimento: ${post.name}.`,
    `Descrição: ${post.description}.`,
    post.detectedName && post.detectedName !== post.name
      ? `Identificação automática: ${post.detectedName}.`
      : '',
    post.analysisDescription && post.analysisDescription !== post.description
      ? `Análise visual: ${post.analysisDescription}.`
      : '',
    analysisLabels ? `Rótulos visuais: ${analysisLabels}.` : '',
    ingredients ? `Ingredientes identificados: ${ingredients}.` : ''
  ]
    .filter(Boolean)
    .join(' ');
}

function cosineSimilarity(left: number[], right: number[]): number {
  if (left.length === 0 || left.length !== right.length) return 0;

  let dotProduct = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;
  for (let index = 0; index < left.length; index++) {
    dotProduct += left[index] * right[index];
    leftMagnitude += left[index] ** 2;
    rightMagnitude += right[index] ** 2;
  }

  if (leftMagnitude === 0 || rightMagnitude === 0) return 0;
  return dotProduct / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

export function rankSimilarFoodPosts(
  query: FoodPost,
  candidates: FoodPost[],
  embeddings: number[][]
): RankedFoodPost[] {
  if (embeddings.length !== candidates.length + 1) {
    throw new Error('A resposta de similaridade não corresponde aos posts enviados.');
  }

  const queryFamily = getFoodFamily(query.name);
  return candidates
    .map((post, index) => {
      const candidateFamily = getFoodFamily(post.name);
      if (queryFamily && candidateFamily && queryFamily !== candidateFamily) return null;

      const score = cosineSimilarity(embeddings[0], embeddings[index + 1]);
      const sameKnownFamily = Boolean(queryFamily && candidateFamily && queryFamily === candidateFamily);
      const oneFamilyUnknown = Boolean(queryFamily) !== Boolean(candidateFamily);
      const minimumScore = sameKnownFamily ? 0.78 : oneFamilyUnknown ? 0.9 : 0.86;
      if (score < minimumScore) return null;

      return { post, score };
    })
    .filter((match): match is RankedFoodPost => match !== null)
    .sort((left, right) => right.score - left.score)
    .slice(0, 4);
}
