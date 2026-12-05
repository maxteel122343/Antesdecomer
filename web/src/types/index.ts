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
}

export interface FoodPost {
  id: string;
  name: string;
  description: string;
  authorName: string;
  authorHandle: string;
  postedTimeAgo: string;
  imageUrl: string;
  nutritionTags: string[];
  ingredients: string[];
  caloriesKcal?: number;
  sodiumMg?: number;
  likesCount: number;
  isLiked: boolean;
  totalCommentsCount: number;
  similarityPercent?: number;
  matchedSimilarFoodName?: string;
  similarPhotos: SimilarPhoto[];
  comments: FoodComment[];
}

export interface CreditPackage {
  id: string;
  name: string;
  description: string;
  price: number;
  creditsAmount: number;
  bonusLabel?: string | null;
}

export interface PixTransaction {
  id: string;
  packageId: string;
  mercadopagoPaymentId?: number | string | null;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'in_process' | 'expired' | string;
  amount: number;
  credits: number;
  qrCode?: string | null;
  qrCodeBase64?: string | null;
  expiresAt?: string | null;
  createdAt?: string | null;
}

export interface PixPaymentState {
  transactionId: string;
  packageId: string;
  amount: number;
  credits: number;
  status: string;
  qrCode: string;
  qrCodeBase64?: string | null;
  expiresAt?: string | null;
}

export interface PersonalListItem {
  foodId: string;
  foodName: string;
  decision: DecisionType;
  imageUrl: string;
  nutritionTags: string[];
  decidedAtLabel: string;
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
  nutritionTags: string[];
  caloriesPer100g?: number;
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

