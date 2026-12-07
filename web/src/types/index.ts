export type CommentCategory = 'critical' | 'alert' | 'positive';
export type DecisionType = 'good' | 'bad';

export interface CommentReply {
  id: string;
  commentId: string;
  authorName: string;
  text: string;
  timeAgo: string;
}

export interface FoodComment {
  id: string;
  foodId: string;
  category: CommentCategory;
  authorName: string;
  authorHandle: string;
  authorInitials: string;
  avatarBg: string;
  timeAgo: string;
  text: string;
  likesCount: number;
  isLiked: boolean;
  decisorCount: number;
  isMarkedDecisor: boolean;
  isCurrentUser?: boolean;
  decisorAvatars: { initials: string; bg: string }[];
  replies: CommentReply[];
  aiScientificNote?: string;
  aiAccuracyPercent?: number;
}

export interface SimilarPhoto {
  id: string;
  label: string;
  imageUrl: string;
  isSelected: boolean;
  postId?: string;
  foodDataMatchKey?: string;
}

export interface FitnessNutritionData {
  caloriesKcalPer100g: number;
  proteinGPer100g: number;
  carbohydratesGPer100g: number;
  fatGPer100g: number;
}

export interface FoodPost {
  id: string;
  communityPostId?: string;
  name: string;
  description: string;
  detectedName?: string;
  analysisDescription?: string;
  analysisLabels?: string[];
  userTitle?: string;
  userDescription?: string;
  authorName: string;
  authorHandle: string;
  authorId?: string;
  authorAvatarUrl?: string;
  postedTimeAgo: string;
  createdAt?: string;
  imageUrl: string;
  nutritionTags: string[];
  ingredients: string[];
  caloriesKcal?: number;
  sodiumMg?: number;
  fitnessNutrition?: FitnessNutritionData;
  fitnessNutritionEstimated?: boolean;
  likesCount: number;
  isLiked: boolean;
  ateCount?: number;
  hasEaten?: boolean;
  goodDecisionCount?: number;
  badDecisionCount?: number;
  collapseImageInitially?: boolean;
  totalCommentsCount: number;
  similarPhotos: SimilarPhoto[];
  isCommunityPost?: boolean;
  similarityStatus?: 'idle' | 'loading' | 'loaded' | 'error';
  similarityError?: string;
  comments: FoodComment[];
  foodDataMatches?: ExternalFoodRecord[];
  foodDataStatus?: 'loading' | 'loaded' | 'error';
  foodDataError?: string;
}

export interface FoodCalendarEntry {
  id: string;
  title: string;
  createdAt: string;
  imageUrl: string;
  caloriesKcal?: number;
  proteinG?: number;
  carbohydratesG?: number;
  fatG?: number;
}

export interface PersonalListItem {
  foodId: string;
  foodName: string;
  decision: DecisionType;
  imageUrl: string;
  nutritionTags: string[];
  decidedAtLabel: string;
}

export interface CreditPackage {
  id: string;
  name: string;
  description: string;
  price: number;
  creditsAmount: number;
  bonusLabel: string | null;
}

export interface PixTransaction {
  id: string;
  packageId: string;
  status: string;
  amount: number;
  credits: number;
  createdAt: string | null;
}

export interface PixPaymentState {
  transactionId: string;
  packageId: string;
  amount: number;
  credits: number;
  status: string;
  qrCode: string;
  qrCodeBase64: string | null;
  ticketUrl: string | null;
  expiresAt: string | null;
}

export interface AiCrossAnalysis {
  commentText: string;
  scientificExplanation: string;
  accuracyPercent: number;
  matchedIngredients: string[];
  modelUsed: string;
}

export interface ExternalFoodRecord {
  source: 'Open Food Facts' | 'USDA FoodData';
  externalId: string;
  name: string;
  brand: string;
  ingredients: string[];
  allergens?: string[];
  quantity?: string;
  nutritionTags: string[];
  caloriesPer100g?: number;
  proteinGPer100g?: number;
  carbohydratesGPer100g?: number;
  fatGPer100g?: number;
  saturatedFatGPer100g?: number;
  sugarsGPer100g?: number;
  fiberGPer100g?: number;
  sodiumMgPer100g?: number;
  nutriScore?: string;
  imageUrl?: string;
}

export interface ChatMessage {
  id: string;
  isFromUser: boolean;
  text: string;
  imageUrl?: string;
  timestampLabel: string;
  possibleCauses?: string[];
  accuracyPercent?: number;
  recommendations?: string[];
}

export interface LiveCameraRecognition {
  foodName: string;
  confidencePercent: number;
  ingredientChips: { emoji: string; label: string }[];
}

