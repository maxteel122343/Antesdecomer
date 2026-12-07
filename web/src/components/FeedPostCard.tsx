import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Database,
  Download,
  Dumbbell,
  Heart,
  HelpCircle,
  Info,
  MessageCircle,
  Maximize2,
  Minimize2,
  PanelRight,
  PanelTop,
  Pencil,
  Send,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  Star,
  StarHalf,
  Trash2,
  ThumbsUp
} from 'lucide-react';
import type {
  ChatMessage,
  CommentReply,
  CommentCategory,
  DecisionType,
  FoodComment,
  FoodPost,
  SimilarPhoto
} from '../types';

interface FeedPostCardProps {
  post: FoodPost;
  postIndex: number;
  totalPosts: number;
  isActivePost: boolean;
  selectedCategory: CommentCategory;
  onSelectCategory: (cat: CommentCategory) => void;
  onTogglePostLike: (post: FoodPost) => void;
  onDeletePost: (post: FoodPost) => void;
  onToggleFoodAte: (post: FoodPost) => Promise<void>;
  onToggleLike: (comment: FoodComment) => void;
  onToggleDecisor: (comment: FoodComment) => void;
  onOpenCommentsModal: () => void;
  onLoadFoodData: (post: FoodPost, retry?: boolean) => void;
  isFitnessMode: boolean;
  isEstimatingFitnessNutrition: boolean;
  onRequestFitnessEstimate: (post: FoodPost) => void;
  onOpenFoodChat: (post: FoodPost) => void;
  onOpenCommentComposer: (alreadyAte: boolean) => void;
  onSubmitInlineComment: (post: FoodPost, category: CommentCategory, text: string) => Promise<boolean>;
  onAskFoodChat: (post: FoodPost, question: string, factsContext: string) => Promise<ChatMessage>;
  onOpenReply: (comment: FoodComment) => void;
  onReplyToReply: (parentComment: FoodComment, reply: CommentReply) => void;
  onShareComment: (comment: FoodComment) => void;
  onAnalyzeComment: (comment: FoodComment) => void;
  onAnalyzePostImage: (post: FoodPost) => void;
  onGenerateFoodReport: (post: FoodPost) => void;
  onSelectSimilarPhoto: (photo: SimilarPhoto, openChat?: boolean) => void;
  onRetrySimilarPhotos: (post: FoodPost) => void;
  chatNavigationRequest?: { postId: string; requestId: number } | null;
  onOpenScanner: () => void;
  onDecide: (post: FoodPost, decision: DecisionType) => Promise<void>;
  currentDecision?: DecisionType;
  elapsedSeconds: number;
  rewardEarned: boolean;
  questionText: string;
  questionAnswer?: string;
  onOpenQuestion: () => void;
  onPreviousPost: () => void;
  onNextPost: () => void;
}

interface FoodDecisionPanelProps {
  post: FoodPost;
  currentDecision?: DecisionType;
  onDecide: (post: FoodPost, decision: DecisionType) => Promise<void>;
  onPreviousPost: () => void;
  onNextPost: () => void;
}

interface FitnessNutritionPanelProps {
  post: FoodPost;
  isEstimating: boolean;
  onEstimate: (post: FoodPost) => void;
  onRetry: (post: FoodPost) => void;
}

const FitnessNutritionPanel: React.FC<FitnessNutritionPanelProps> = ({
  post,
  isEstimating,
  onEstimate,
  onRetry
}) => {
  const apiRecords = post.foodDataMatches || [];
  const hasCompleteMacros = (record: (typeof apiRecords)[number]) =>
    [
      record.caloriesPer100g,
      record.proteinGPer100g,
      record.carbohydratesGPer100g,
      record.fatGPer100g
    ].every((value) => typeof value === 'number' && Number.isFinite(value));
  const apiRecord =
    apiRecords.find(hasCompleteMacros) ||
    apiRecords.find((record) =>
      [
        record.caloriesPer100g,
        record.proteinGPer100g,
        record.carbohydratesGPer100g,
        record.fatGPer100g
      ].some((value) => typeof value === 'number' && Number.isFinite(value))
    );
  const estimate = post.fitnessNutrition;
  const values = {
    protein: apiRecord?.proteinGPer100g ?? estimate?.proteinGPer100g,
    calories: apiRecord?.caloriesPer100g ?? estimate?.caloriesKcalPer100g,
    carbohydrates: apiRecord?.carbohydratesGPer100g ?? estimate?.carbohydratesGPer100g,
    fat: apiRecord?.fatGPer100g ?? estimate?.fatGPer100g
  };
  const missingValues = Object.values(values).some((value) => value === undefined);
  const hasEstimatedValues =
    !!estimate &&
    (
      apiRecord?.proteinGPer100g === undefined ||
      apiRecord?.caloriesPer100g === undefined ||
      apiRecord?.carbohydratesGPer100g === undefined ||
      apiRecord?.fatGPer100g === undefined
    );
  const source = apiRecord
    ? hasEstimatedValues
      ? `${apiRecord.source} + estimativa IA`
      : apiRecord.source
    : estimate
      ? 'Estimativa IA · aproximada'
      : '';
  const formatValue = (value: number | undefined) =>
    value === undefined ? '—' : Number.isInteger(value) ? String(value) : value.toFixed(1);

  return (
    <section className="mt-3 rounded-2xl border border-green-200 bg-gradient-to-br from-green-50 via-white to-emerald-50 p-3 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-green-950">
          <Dumbbell className="h-4 w-4 text-green-700" />
          Modo Fitness
        </h3>
        {source && (
          <span className="max-w-[55%] truncate rounded-full bg-white/80 px-2 py-1 text-[9px] font-semibold text-gray-600">
            {source}
          </span>
        )}
      </div>
      <p className="mt-1 text-[10px] text-gray-600">
        Macros por 100 g; os valores da porção dependem da quantidade consumida.
      </p>
      <div className="mt-2 grid grid-cols-4 gap-1.5">
        {[
          { label: 'Proteína', value: values.protein, unit: 'g' },
          { label: 'Calorias', value: values.calories, unit: 'kcal' },
          { label: 'Carboidratos', value: values.carbohydrates, unit: 'g' },
          { label: 'Gorduras', value: values.fat, unit: 'g' }
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-green-100 bg-white/90 px-1.5 py-2 text-center">
            <p className="text-[9px] font-semibold leading-tight text-gray-500">{item.label}</p>
            <p className="mt-1 text-sm font-extrabold text-gray-900">
              {formatValue(item.value)}
              <span className="ml-0.5 text-[9px] font-semibold text-gray-500">{item.unit}</span>
            </p>
          </div>
        ))}
      </div>
      {post.foodDataStatus === 'loading' && (
        <p className="mt-2 text-[10px] text-gray-600">Consultando Open Food Facts e USDA…</p>
      )}
      {missingValues && post.foodDataStatus === 'error' && (
        <button
          type="button"
          onClick={() => onRetry(post)}
          className="mt-2 text-left text-[10px] font-bold text-red-700 underline"
        >
          Não foi possível consultar as APIs. Tentar novamente
        </button>
      )}
      {missingValues && post.foodDataStatus === 'loaded' && (
        <p className="mt-2 text-[10px] text-gray-600">
          Alguns macros não estão disponíveis nas bases consultadas.
        </p>
      )}
      {missingValues && post.imageUrl && post.communityPostId && (
        <button
          type="button"
          disabled={isEstimating}
          onClick={() => onEstimate(post)}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-green-700 bg-green-700 px-3 py-2 text-xs font-bold text-white hover:bg-green-800 disabled:opacity-60"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {isEstimating ? 'Estimando macros…' : `Estimar macros com IA · ${AI_ACTION_CREDIT_COST_LABEL}`}
        </button>
      )}
      {hasEstimatedValues && (
        <p className="mt-1.5 text-[9px] leading-snug text-amber-800">
          Estimativa aproximada de IA; pode diferir da composição real do alimento.
        </p>
      )}
    </section>
  );
};

const AI_ACTION_CREDIT_COST_LABEL = '5 créditos';

const StickyDecisionButtons: React.FC<FoodDecisionPanelProps> = ({
  post,
  currentDecision,
  onDecide,
  onPreviousPost,
  onNextPost
}) => (
  <div
    role="group"
    aria-label="Avaliar alimento e navegar pelos posts"
    className="sticky-vote-buttons border-t border-gray-200 bg-white/95 px-2.5 py-1 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur"
  >
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={onPreviousPost}
        aria-label="Post anterior"
        title="Post anterior"
        className="flex h-9 w-8 shrink-0 items-center justify-center rounded-full text-gray-700 hover:bg-gray-100"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      <div className="grid min-w-0 flex-1 grid-cols-2 gap-1.5">
      <button
        type="button"
        onClick={() => {
          void onDecide(post, 'good');
          onNextPost();
        }}
        aria-pressed={currentDecision === 'good'}
        className={`flex h-9 items-center justify-center gap-1 rounded-xl border-2 px-1 text-[10px] font-extrabold transition-all ${
          currentDecision === 'good'
            ? 'border-green-700 bg-green-700 text-white'
            : 'border-green-600 bg-green-50 text-green-900 hover:bg-green-100'
        }`}
      >
        <ShieldCheck className="h-4 w-4 shrink-0" />
        <span className="truncate">BOM PARA MIM</span>
      </button>

      <button
        type="button"
        onClick={() => {
          void onDecide(post, 'bad');
          onNextPost();
        }}
        aria-pressed={currentDecision === 'bad'}
        className={`flex h-9 items-center justify-center gap-1 rounded-xl border-2 px-1 text-[10px] font-extrabold transition-all ${
          currentDecision === 'bad'
            ? 'border-red-600 bg-red-600 text-white'
            : 'border-red-600 bg-red-50 text-red-900 hover:bg-red-100'
        }`}
      >
        <Shield className="h-4 w-4 shrink-0" />
        <span className="truncate">RUIM PARA MIM</span>
      </button>
      </div>

      <button
        type="button"
        onClick={onNextPost}
        aria-label="Próximo post"
        title="Próximo post"
        className="flex h-9 w-8 shrink-0 items-center justify-center rounded-full text-gray-700 hover:bg-gray-100"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  </div>
);

export const FeedPostCard: React.FC<FeedPostCardProps> = ({
  post,
  postIndex,
  totalPosts,
  isActivePost,
  selectedCategory,
  onSelectCategory,
  onTogglePostLike,
  onDeletePost,
  onToggleFoodAte,
  onToggleLike,
  onToggleDecisor,
  onOpenCommentsModal,
  onLoadFoodData,
  isFitnessMode,
  isEstimatingFitnessNutrition,
  onRequestFitnessEstimate,
  onOpenFoodChat,
  onOpenCommentComposer,
  onSubmitInlineComment,
  onAskFoodChat,
  onOpenReply,
  onReplyToReply,
  onShareComment,
  onAnalyzeComment,
  onAnalyzePostImage,
  onGenerateFoodReport,
  onSelectSimilarPhoto,
  onRetrySimilarPhotos,
  chatNavigationRequest,
  onOpenScanner,
  onDecide,
  currentDecision,
  elapsedSeconds,
  rewardEarned,
  questionText,
  questionAnswer,
  onOpenQuestion,
  onPreviousPost,
  onNextPost
}) => {
  const accentBorder =
    selectedCategory === 'critical'
      ? 'border-red-600'
      : selectedCategory === 'alert'
      ? 'border-amber-500'
      : 'border-green-700';

  const accentText =
    selectedCategory === 'critical'
      ? 'text-red-600'
      : selectedCategory === 'alert'
      ? 'text-amber-600'
      : 'text-green-700';

  const accentDot =
    selectedCategory === 'critical'
      ? 'bg-red-600'
      : selectedCategory === 'alert'
      ? 'bg-amber-500'
      : 'bg-green-700';

  const visibleComments = [...post.comments]
    .filter((c) => c.category === selectedCategory)
    .slice(0, 3);
  const ratingTotals = post.comments.reduce(
    (totals, comment) => {
      totals[comment.category] += 1;
      return totals;
    },
    { critical: 0, alert: 0, positive: 0 }
  );
  const ratingCount = post.comments.length;
  const communityRating =
    ratingCount > 0
      ? (ratingTotals.critical + ratingTotals.alert * 3 + ratingTotals.positive * 5) / ratingCount
      : null;
  const roundedCommunityRating = communityRating === null ? null : Number(communityRating.toFixed(1));

  const [panelTab, setPanelTab] = useState<'comments' | 'info' | 'chat' | 'collapsed'>('comments');
  const [isPhotoExpanded, setIsPhotoExpanded] = useState(!post.collapseImageInitially);
  const [isVerticalLayout, setIsVerticalLayout] = useState(true);
  const [isProductSummaryVisible, setIsProductSummaryVisible] = useState(false);
  const [isTogglingFoodAte, setIsTogglingFoodAte] = useState(false);
  const [selectedFoodMatchId, setSelectedFoodMatchId] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<CommentCategory, string>>({
    critical: '',
    alert: '',
    positive: ''
  });
  const [isSubmittingInlineComment, setIsSubmittingInlineComment] = useState(false);
  const [inlineCommentError, setInlineCommentError] = useState<string | null>(null);
  const [foodChatMessages, setFoodChatMessages] = useState<ChatMessage[]>([]);
  const [foodChatDraft, setFoodChatDraft] = useState('');
  const [isSendingFoodChat, setIsSendingFoodChat] = useState(false);
  const [foodChatError, setFoodChatError] = useState<string | null>(null);
  const fitnessLayoutBeforeRef = useRef<{ vertical: boolean; summary: boolean } | null>(null);

  useEffect(() => {
    if (isFitnessMode && !fitnessLayoutBeforeRef.current) {
      fitnessLayoutBeforeRef.current = {
        vertical: isVerticalLayout,
        summary: isProductSummaryVisible
      };
      setIsVerticalLayout(true);
      setIsProductSummaryVisible(false);
      setPanelTab('comments');
    } else if (!isFitnessMode && fitnessLayoutBeforeRef.current) {
      setIsVerticalLayout(fitnessLayoutBeforeRef.current.vertical);
      setIsProductSummaryVisible(fitnessLayoutBeforeRef.current.summary);
      fitnessLayoutBeforeRef.current = null;
    }
  }, [isFitnessMode]);

  useEffect(() => {
    if (
      isFitnessMode &&
      post.authorId &&
      !post.foodDataStatus
    ) {
      onLoadFoodData(post);
    }
  }, [isFitnessMode, post.id, post.authorId, post.foodDataStatus, onLoadFoodData]);

  const selectedFoodMatch = post.foodDataMatches?.find(
    (match) => `${match.source}:${match.externalId}` === selectedFoodMatchId
  ) || post.foodDataMatches?.[0];
  const foodContextKey = `${post.id}:${selectedFoodMatch
    ? `${selectedFoodMatch.source}:${selectedFoodMatch.externalId}`
    : `visual:${post.name}`}`;
  const summarizedFoodContext = useRef<string | null>(null);
  const activeFoodContext = useRef(foodContextKey);
  const handledChatNavigationRequest = useRef<number | null>(null);
  const foodChatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const firstMatch = post.foodDataMatches?.[0];
    setSelectedFoodMatchId(firstMatch ? `${firstMatch.source}:${firstMatch.externalId}` : null);
  }, [post.id, post.foodDataMatches]);

  const formatNutrient = (value: number | undefined, unit: string) =>
    value === undefined || !Number.isFinite(value) ? '—' : `${Number(value.toFixed(1))} ${unit}`;

  const buildFoodFactsContext = () => {
    if (!selectedFoodMatch) {
      return [
        `Alimento identificado pela análise visual: ${post.name}.`,
        `Descrição visual: ${post.description}.`,
        `Ingredientes identificados: ${post.ingredients.join(', ') || 'não informados'}.`,
        `Dados nutricionais de uma base externa: ${post.foodDataStatus === 'loaded' ? 'não encontrados' : 'indisponíveis'}.`
      ].join('\n');
    }

    return [
      `Fonte do cadastro: ${selectedFoodMatch.source}.`,
      `Produto identificado: ${selectedFoodMatch.name}${selectedFoodMatch.brand ? ` (${selectedFoodMatch.brand})` : ''}.`,
      `Peso ou porção informada pela fonte: ${selectedFoodMatch.quantity || 'não informado'}.`,
      `Energia: ${selectedFoodMatch.caloriesPer100g === undefined ? 'não informada' : `${selectedFoodMatch.caloriesPer100g} kcal por 100 g`}.`,
      `Proteína: ${selectedFoodMatch.proteinGPer100g === undefined ? 'não informada' : `${selectedFoodMatch.proteinGPer100g} g por 100 g`}.`,
      `Carboidratos: ${selectedFoodMatch.carbohydratesGPer100g === undefined ? 'não informados' : `${selectedFoodMatch.carbohydratesGPer100g} g por 100 g`}.`,
      `Gorduras: ${selectedFoodMatch.fatGPer100g === undefined ? 'não informadas' : `${selectedFoodMatch.fatGPer100g} g por 100 g`}.`,
      `Sódio: ${selectedFoodMatch.sodiumMgPer100g === undefined ? 'não informado' : `${selectedFoodMatch.sodiumMgPer100g} mg por 100 g`}.`,
      `Ingredientes do cadastro: ${selectedFoodMatch.ingredients.join(', ') || 'não informados'}.`,
      `Alérgenos declarados: ${selectedFoodMatch.allergens?.join(', ') || 'não informados'}.`
    ].join('\n');
  };

  const buildChatFoodPost = (): FoodPost => {
    if (!selectedFoodMatch) return post;

    return {
      ...post,
      name: selectedFoodMatch.name,
      description: [selectedFoodMatch.brand, selectedFoodMatch.source].filter(Boolean).join(' · '),
      ingredients: selectedFoodMatch.ingredients.length ? selectedFoodMatch.ingredients : post.ingredients,
      nutritionTags: selectedFoodMatch.nutritionTags,
      caloriesKcal: selectedFoodMatch.caloriesPer100g,
      sodiumMg: selectedFoodMatch.sodiumMgPer100g
    };
  };

  const runInitialFoodSummary = async (contextKey = foodContextKey) => {
    summarizedFoodContext.current = contextKey;
    setIsSendingFoodChat(true);
    setFoodChatError(null);
    try {
      const response = await onAskFoodChat(
        buildChatFoodPost(),
        'Faça um resumo curto e útil para decidir sobre este alimento. Destaque os dados nutricionais disponíveis, a porção/peso se informado, pontos de atenção e o que não foi possível confirmar. Não estime valores ausentes.',
        buildFoodFactsContext()
      );
      if (activeFoodContext.current !== contextKey) return;
      setFoodChatMessages([response]);
    } catch (error) {
      if (activeFoodContext.current !== contextKey) return;
      summarizedFoodContext.current = null;
      setFoodChatError(
        error instanceof Error ? error.message : 'Não foi possível gerar o resumo do alimento.'
      );
    } finally {
      if (activeFoodContext.current === contextKey) setIsSendingFoodChat(false);
    }
  };

  useEffect(() => {
    if (activeFoodContext.current === foodContextKey) return;

    activeFoodContext.current = foodContextKey;
    summarizedFoodContext.current = null;
    setFoodChatMessages([]);
    setFoodChatDraft('');
    setFoodChatError(null);
    setIsSendingFoodChat(false);
    if (panelTab === 'chat' && post.foodDataStatus !== 'loading') {
      void runInitialFoodSummary(foodContextKey);
    }
  }, [foodContextKey]);

  useEffect(() => {
    if (chatNavigationRequest?.postId !== post.id) return;
    if (handledChatNavigationRequest.current === chatNavigationRequest.requestId) return;
    handledChatNavigationRequest.current = chatNavigationRequest.requestId;
    onOpenFoodChat(post);
  }, [chatNavigationRequest?.postId, chatNavigationRequest?.requestId, post.id]);

  useEffect(() => {
    if (panelTab !== 'chat') return;
    if (post.foodDataStatus === 'loading') return;
    if (post.foodDataStatus !== 'loaded' && post.foodDataStatus !== 'error') {
      onLoadFoodData(post);
      return;
    }
    if (summarizedFoodContext.current === foodContextKey) return;
    void runInitialFoodSummary(foodContextKey);
  }, [panelTab, post.id, post.foodDataStatus, foodContextKey]);

  useEffect(() => {
    foodChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [foodChatMessages.length, isSendingFoodChat]);

  const handleInlineCommentSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = commentDrafts[selectedCategory].trim();
    if (!text || isSubmittingInlineComment) return;

    setIsSubmittingInlineComment(true);
    setInlineCommentError(null);
    try {
      const submitted = await onSubmitInlineComment(post, selectedCategory, text);
      if (submitted) {
        setCommentDrafts((drafts) => ({ ...drafts, [selectedCategory]: '' }));
      } else {
        setInlineCommentError('Entre na sua conta para publicar um comentário.');
      }
    } catch (error) {
      setInlineCommentError(
        error instanceof Error ? error.message : 'Não foi possível publicar o comentário.'
      );
    } finally {
      setIsSubmittingInlineComment(false);
    }
  };

  const handleToggleFoodAte = async () => {
    if (isTogglingFoodAte) return;
    setIsTogglingFoodAte(true);
    try {
      await onToggleFoodAte(post);
    } finally {
      setIsTogglingFoodAte(false);
    }
  };

  const openFoodChat = () => {
    setIsProductSummaryVisible(false);
    onOpenFoodChat(post);
  };

  const handleFoodChatSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const question = foodChatDraft.trim();
    if (!question || isSendingFoodChat) return;

    const history = foodChatMessages
      .slice(-6)
      .map((message) => `${message.isFromUser ? 'Usuário' : 'Assistente'}: ${message.text}`)
      .join('\n');
    const userMessage: ChatMessage = {
      id: `food_chat_user_${Date.now()}`,
      isFromUser: true,
      text: question,
      timestampLabel: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    };

    setFoodChatMessages((messages) => [...messages, userMessage]);
    setFoodChatDraft('');
    setIsSendingFoodChat(true);
    setFoodChatError(null);
    const requestContextKey = foodContextKey;
    try {
      const response = await onAskFoodChat(
        buildChatFoodPost(),
        `${history ? `Histórico da conversa:\n${history}\n\n` : ''}Pergunta atual: ${question}`,
        buildFoodFactsContext()
      );
      if (activeFoodContext.current === requestContextKey) {
        setFoodChatMessages((messages) => [...messages, response]);
      }
    } catch (error) {
      if (activeFoodContext.current === requestContextKey) {
        setFoodChatError(error instanceof Error ? error.message : 'Não foi possível responder agora.');
      }
    } finally {
      if (activeFoodContext.current === requestContextKey) setIsSendingFoodChat(false);
    }
  };

  const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const ss = String(elapsedSeconds % 60).padStart(2, '0');
  const authorInitials = post.authorName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  return (
    <section className="tiktok-snap-item flex min-h-[calc(100vh-58px)] w-full flex-col bg-white px-3.5 pb-5 pt-2">
      {isActivePost && (
        <StickyDecisionButtons
          post={post}
          currentDecision={currentDecision}
          onDecide={onDecide}
          onPreviousPost={onPreviousPost}
          onNextPost={onNextPost}
        />
      )}

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-100 text-xs font-bold text-green-800">
              {authorInitials}
              {post.authorAvatarUrl && (
                <img
                  src={post.authorAvatarUrl}
                  alt={`Foto de ${post.authorName}`}
                  className="absolute inset-0 h-full w-full object-cover"
                  onError={(event) => {
                    event.currentTarget.style.display = 'none';
                  }}
                />
              )}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-gray-900">{post.authorName}</p>
              <p className="truncate text-[10px] text-gray-500">
                {post.authorHandle} · {post.postedTimeAgo}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {post.isCommunityPost && post.authorId && post.communityPostId && (
              <button
                type="button"
                onClick={() => onDeletePost(post)}
                className="flex h-7 w-7 items-center justify-center rounded-full text-gray-500 hover:bg-red-50 hover:text-red-700"
                aria-label="Excluir meu post"
                title="Excluir meu post"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              onClick={() => onTogglePostLike(post)}
              className={`flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-bold transition-colors ${
                post.isLiked ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
              aria-label={post.isLiked ? 'Remover curtida do post' : 'Curtir post'}
            >
              <Heart className={`h-3 w-3 ${post.isLiked ? 'fill-red-600 text-red-600' : ''}`} />
              <span>{post.likesCount}</span>
            </button>
            {rewardEarned && (
              <span className="rounded-full bg-green-100 px-2 py-1 text-[9px] font-bold text-green-800">
                +15 pts
              </span>
            )}
            <button
              onClick={onNextPost}
              className="flex items-center gap-1 rounded-full bg-gray-100 px-2 py-1 text-[10px] font-medium text-gray-600 hover:bg-gray-200"
              aria-label={`Próximo post, ${postIndex + 1} de ${totalPosts}`}
            >
              <span className="font-bold text-gray-900">{postIndex + 1}/{totalPosts}</span>
            </button>
          </div>
        </div>

        {/* Decision panel at the start of each post */}
        <div className="mb-2.5 space-y-2.5">
          <h3 className="font-display text-xl font-extrabold leading-tight text-gray-900">
            Você consumiria este alimento? Decida agora!
          </h3>

          <div className="grid grid-cols-3 gap-1 text-center text-[10px] font-semibold text-gray-600">
            <span><strong className="text-green-800">{post.goodDecisionCount ?? 0}</strong> bom para mim</span>
            <span><strong className="text-red-700">{post.badDecisionCount ?? 0}</strong> ruim para mim</span>
            <span><strong className="text-gray-900">{post.ateCount ?? 0}</strong> já comeram</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => onDecide(post, 'good')}
              aria-pressed={currentDecision === 'good'}
              className={`flex h-13 items-center justify-center gap-2 rounded-xl border-2 text-xs font-extrabold transition-all ${
                currentDecision === 'good'
                  ? 'border-green-700 bg-green-700 text-white'
                  : 'border-green-600 bg-green-50 text-green-900 hover:bg-green-100'
              }`}
            >
              <ShieldCheck className="h-5 w-5" />
              <span>BOM PARA MIM</span>
            </button>

            <button
              onClick={() => onDecide(post, 'bad')}
              aria-pressed={currentDecision === 'bad'}
              className={`flex h-13 items-center justify-center gap-2 rounded-xl border-2 text-xs font-extrabold transition-all ${
                currentDecision === 'bad'
                  ? 'border-red-600 bg-red-600 text-white'
                  : 'border-red-600 bg-red-50 text-red-900 hover:bg-red-100'
              }`}
            >
              <Shield className="h-5 w-5" />
              <span>RUIM PARA MIM</span>
            </button>
          </div>

          <button
            onClick={onOpenQuestion}
            className="flex w-full items-center gap-3 rounded-2xl border border-gray-200 bg-white px-3.5 py-2.5 text-left shadow-xs hover:bg-gray-50"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-green-700 text-white">
              <HelpCircle className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-gray-900">{questionText}</p>
              <p className="truncate text-xs text-gray-500">
                {questionAnswer ? `Sua resposta: ${questionAnswer} · Toque para alterar` : 'Responda para personalizar suas análises.'}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        {(!isProductSummaryVisible || isFitnessMode) && (
          <h2 className="mt-2 font-display text-base font-bold leading-tight text-gray-900">
            {post.name}
          </h2>
        )}

        {/* Nutritional Tags */}
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {post.nutritionTags.map((tag) => (
            <span
              key={tag}
              className="shrink-0 rounded-full border border-gray-300 bg-white px-3 py-1 text-xs font-medium text-gray-800"
            >
              {tag}
            </span>
          ))}
        </div>

        {isProductSummaryVisible && !isFitnessMode ? (
          <section className="mt-2 rounded-2xl border border-gray-200 bg-white p-3 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold leading-tight text-gray-900">{post.name}</h2>
                <p className="mt-1 text-xs leading-snug text-gray-600">{post.description}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    openFoodChat();
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-green-200 text-green-700 hover:bg-green-50"
                  aria-label="Abrir chat de IA sobre o produto"
                  title="Abrir chat de IA sobre o produto"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    setIsVerticalLayout((vertical) => !vertical);
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50"
                  aria-label={isVerticalLayout ? 'Usar layout horizontal' : 'Usar layout vertical'}
                  title={isVerticalLayout ? 'Layout horizontal' : 'Layout vertical'}
                >
                  <PanelTop className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsPhotoExpanded((expanded) => !expanded)}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 text-gray-600 hover:bg-gray-50"
                  aria-label={isPhotoExpanded ? 'Recolher foto' : 'Expandir foto'}
                  title={isPhotoExpanded ? 'Recolher foto' : 'Expandir foto'}
                >
                  {isPhotoExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPanelTab('comments');
                    setIsProductSummaryVisible(false);
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-green-200 text-green-700 hover:bg-green-50"
                  aria-label="Mostrar comentários"
                  title="Mostrar comentários"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div
              className="mt-2 flex items-center gap-1"
              role="group"
              aria-label={
                roundedCommunityRating === null
                  ? 'Este alimento ainda não tem avaliações'
                  : `Avaliação média ${roundedCommunityRating} de 5, calculada a partir de ${ratingCount} comentários`
              }
            >
              <div className="flex items-center text-amber-500" aria-hidden="true">
                {Array.from({ length: 5 }, (_, index) => {
                  const rating = roundedCommunityRating ?? 0;
                  const isFull = rating >= index + 0.75;
                  const isHalf = !isFull && rating >= index + 0.25;
                  const StarIcon = isHalf ? StarHalf : Star;
                  return (
                    <StarIcon
                      key={index}
                      className={`h-3.5 w-3.5 ${isFull || isHalf ? 'fill-amber-400' : 'text-gray-300'}`}
                    />
                  );
                })}
              </div>
              <span className="text-xs font-bold text-gray-800">
                {roundedCommunityRating === null ? 'Sem avaliações' : roundedCommunityRating.toFixed(1)}
              </span>
            </div>

            {post.imageUrl && (
              <div
                className={`relative mt-2 overflow-hidden rounded-xl bg-gray-100 transition-all ${
                  isPhotoExpanded ? 'h-[190px]' : 'h-[125px]'
                }`}
              >
                <img src={post.imageUrl} alt={post.name} className="h-full w-full object-cover" />
                {isFitnessMode && (
                  <div className="absolute inset-x-0 bottom-0 flex h-16 items-end bg-gradient-to-t from-white/75 to-transparent px-3 pb-2 backdrop-blur-[2px]">
                    <span className="rounded-full bg-green-800/90 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-white">
                      Modo Fitness
                    </span>
                  </div>
                )}
                <div className="absolute top-2 left-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onAnalyzePostImage(post)}
                    className="flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-bold text-white"
                    aria-label="Analisar imagem com IA"
                    title="Descrever e analisar esta imagem · usa 5 créditos"
                  >
                    <Sparkles className="h-3 w-3 text-green-300" />
                    Analisar imagem
                  </button>
                  <button
                    type="button"
                    onClick={() => onGenerateFoodReport(post)}
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/40 bg-black/65 text-white hover:bg-black/80"
                    aria-label="Gerar relatório completo do alimento"
                    title="Gerar relatório completo"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {isFitnessMode && (
              <FitnessNutritionPanel
                post={post}
                isEstimating={isEstimatingFitnessNutrition}
                onEstimate={onRequestFitnessEstimate}
                onRetry={(foodPost) => onLoadFoodData(foodPost, true)}
              />
            )}

            <div className="mt-2 space-y-1.5">
              {post.ingredients.slice(0, 3).map((ingredient) => (
                <div key={ingredient} className="flex items-center gap-2 text-xs text-gray-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-green-700" />
                  <span className="line-clamp-1">{ingredient}</span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={openFoodChat}
              className="mt-3 flex w-full items-center justify-between rounded-xl border border-gray-200 px-3 py-2.5 text-xs font-bold text-green-800 hover:bg-green-50"
            >
              <span className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green-700 text-white">
                  <ChevronRight className="h-4 w-4" />
                </span>
                Ver detalhes do produto
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={isTogglingFoodAte}
              onClick={handleToggleFoodAte}
              aria-pressed={post.hasEaten ?? false}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-green-800"
            >
              <ThumbsUp className="h-5 w-5 fill-white" />
              JÁ COMI
            </button>
            <button
              type="button"
              disabled={isTogglingFoodAte}
              onClick={handleToggleFoodAte}
              aria-pressed={post.hasEaten ?? false}
              aria-label={`Já comi ${post.name}; ${post.ateCount ?? 0} pessoas confirmaram`}
              className="mt-1 flex w-full items-center justify-center gap-1 py-1 text-[10px] font-semibold text-gray-500 disabled:opacity-60"
            >
              <ThumbsUp className={`h-3 w-3 ${post.hasEaten ? 'fill-green-700 text-green-700' : ''}`} />
              {post.ateCount ?? 0} pessoas já comeram
            </button>
          </section>
        ) : (
        /* Inline Food Photo + Comment Panel */
        <div className="relative mt-2 flex flex-wrap items-start gap-y-2">
        <div className="order-0 flex w-full flex-wrap items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onAnalyzePostImage(post);
            }}
            className="flex h-8 items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 text-[10px] font-bold text-gray-700 hover:bg-gray-50"
            aria-label="Analisar imagem com IA"
            title="Descrever e analisar esta imagem"
          >
            <Sparkles className="h-3.5 w-3.5 text-green-700" />
            Analisar imagem
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onGenerateFoodReport(post);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            aria-label="Gerar relatório completo do alimento"
            title="Gerar relatório completo"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setIsVerticalLayout((vertical) => !vertical);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            aria-label={isVerticalLayout ? 'Usar layout horizontal' : 'Usar layout vertical'}
            title={isVerticalLayout ? 'Layout horizontal' : 'Layout vertical'}
          >
            {isVerticalLayout ? <PanelRight className="h-4 w-4" /> : <PanelTop className="h-4 w-4" />}
          </button>
          {!isFitnessMode && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setIsProductSummaryVisible(true);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
              aria-label="Mostrar resumo do produto"
              title="Resumo do produto"
            >
              <Info className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setIsPhotoExpanded((expanded) => !expanded);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            aria-label={isPhotoExpanded ? 'Recolher foto' : 'Expandir foto'}
            title={isPhotoExpanded ? 'Recolher foto' : 'Expandir foto'}
          >
            {isPhotoExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
          {/* Left Food Photo */}
          {post.imageUrl && (
            <div
              className={`relative order-1 mt-3 overflow-hidden rounded-2xl bg-gray-100 shadow-sm transition-all duration-200 ${
                isVerticalLayout
                  ? `w-full ${isPhotoExpanded ? 'h-[230px]' : 'h-[160px]'}`
                  : `w-[36%] ${isPhotoExpanded ? 'h-[304px]' : 'h-[205px]'}`
              }`}
            >
              <img src={post.imageUrl} alt={post.name} className="h-full w-full object-cover" />
            </div>
          )}

          <div
            className={`order-2 w-full rounded-2xl border border-gray-200 bg-white p-3 shadow-sm ${
              isVerticalLayout ? '' : 'order-3'
            }`}
          >
            {isFitnessMode && (
              <FitnessNutritionPanel
                post={post}
                isEstimating={isEstimatingFitnessNutrition}
                onEstimate={onRequestFitnessEstimate}
                onRetry={(foodPost) => onLoadFoodData(foodPost, true)}
              />
            )}
            <div role="group" aria-label="Ingredientes do produto" className="space-y-1.5">
              {post.ingredients.slice(0, 3).map((ingredient) => (
                <div key={ingredient} className="flex min-w-0 items-center gap-2 text-xs text-gray-800" title={ingredient}>
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-green-700" />
                  <span className="truncate">{ingredient}</span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={openFoodChat}
              className="mt-2.5 flex h-9 w-full items-center justify-between rounded-xl border border-gray-200 px-3 text-xs font-bold text-green-800 hover:bg-green-50"
              aria-label="Ver detalhes do produto no chat com IA"
              title="Ver detalhes do produto no chat com IA"
            >
              <span className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-green-700 text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                Ver detalhes do produto
              </span>
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={isTogglingFoodAte}
              onClick={handleToggleFoodAte}
              aria-pressed={post.hasEaten ?? false}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-green-700 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-green-800"
            >
              <ThumbsUp className="h-5 w-5 fill-white" />
              JÁ COMI
            </button>
            <button
              type="button"
              disabled={isTogglingFoodAte}
              onClick={handleToggleFoodAte}
              aria-pressed={post.hasEaten ?? false}
              aria-label={`Já comi ${post.name}; ${post.ateCount ?? 0} pessoas confirmaram`}
              className="mt-1 flex w-full items-center justify-center gap-1 text-[11px] font-semibold text-gray-600 disabled:opacity-60"
            >
              <ThumbsUp className={`h-3.5 w-3.5 ${post.hasEaten ? 'fill-green-700 text-green-700' : ''}`} />
              {post.ateCount ?? 0} pessoas já comeram
            </button>
          </div>

          <div className={`order-3 w-full ${isVerticalLayout ? '' : 'order-4'}`}>
            <button
              onClick={() => onOpenCommentComposer(false)}
              className="flex w-full items-center rounded-xl border border-gray-200 bg-white px-3 py-2 text-left text-xs text-gray-500 shadow-sm hover:bg-gray-50"
            >
              Deixe seu comentário...
            </button>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5" role="group" aria-label="Filtrar comentários por categoria">
              <button
                type="button"
                onClick={() => onSelectCategory('critical')}
                aria-pressed={selectedCategory === 'critical'}
                className={`flex h-8 items-center justify-center gap-1 rounded-lg border text-[10px] font-bold transition-all ${
                  selectedCategory === 'critical'
                    ? 'border-red-600 bg-red-600 text-white'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>Críticos</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectCategory('alert')}
                aria-pressed={selectedCategory === 'alert'}
                className={`flex h-8 items-center justify-center gap-1 rounded-lg border text-[10px] font-bold transition-all ${
                  selectedCategory === 'alert'
                    ? 'border-amber-500 bg-amber-500 text-white'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                <AlertCircle className="h-3 w-3" />
                <span>Alertas</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectCategory('positive')}
                aria-pressed={selectedCategory === 'positive'}
                className={`flex h-8 items-center justify-center gap-1 rounded-lg border text-[10px] font-bold transition-all ${
                  selectedCategory === 'positive'
                    ? 'border-green-700 bg-green-700 text-white'
                    : 'border-green-200 bg-green-50 text-green-800'
                }`}
              >
                <CheckCircle2 className="h-3 w-3" />
                <span>Positivos</span>
              </button>
            </div>
          </div>

          {/* Inline Bordered Comment Panel */}
          <div
            className={`z-10 flex min-w-0 flex-col items-start ${
              isVerticalLayout
                ? 'order-4 w-full'
                : `order-2 ${isPhotoExpanded ? 'w-[56%]' : 'w-[64%]'}`
            }`}
          >
            {!isVerticalLayout && (
              <>
                <div className={`ml-4 h-2 w-2 rounded-full ${accentDot}`} />
                <div className={`ml-[19px] h-2 w-0.5 ${accentDot}`} />
              </>
            )}

            <div className={`w-full overflow-hidden rounded-2xl border-[1.5px] bg-white/98 shadow-lg ${accentBorder}`}>
              <div
                role="group"
                className="flex items-center gap-1 border-b border-gray-100 px-2.5 py-1.5"
                aria-label={
                  roundedCommunityRating === null
                    ? 'Este alimento ainda não tem avaliações'
                    : `Avaliação média ${roundedCommunityRating} de 5, calculada a partir de ${ratingCount} comentários`
                }
              >
                <div className="flex items-center text-amber-500" aria-hidden="true">
                  {Array.from({ length: 5 }, (_, index) => {
                    const rating = roundedCommunityRating ?? 0;
                    const isFull = rating >= index + 0.75;
                    const isHalf = !isFull && rating >= index + 0.25;
                    const StarIcon = isHalf ? StarHalf : Star;
                    return (
                      <StarIcon
                        key={index}
                        className={`h-3 w-3 ${isFull || isHalf ? 'fill-amber-400' : 'text-gray-300'}`}
                      />
                    );
                  })}
                </div>
                <span className="text-[10px] font-bold text-gray-800">
                  {roundedCommunityRating === null ? 'Sem avaliações' : roundedCommunityRating.toFixed(1)}
                </span>
                <button
                  type="button"
                  onClick={openFoodChat}
                  className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-lg bg-green-50 px-1.5 py-1 text-[9px] font-bold text-green-800 transition-colors hover:bg-green-100"
                  aria-label="Ver detalhes do produto no chat com IA"
                  title="Ver detalhes do produto"
                >
                  <span>Ver detalhes</span>
                  <Sparkles className="h-3 w-3" />
                </button>
              </div>

              <div role="group" aria-label="Conteúdo do alimento" className="grid grid-cols-2 border-b border-gray-200">
                <button
                  type="button"
                  role="tab"
                  aria-selected={panelTab === 'comments'}
                  aria-expanded={panelTab === 'comments'}
                  onClick={() => setPanelTab((current) => current === 'comments' ? 'collapsed' : 'comments')}
                  className={`flex items-center justify-center gap-1 border-r border-gray-200 px-1 py-2 text-[10px] font-bold ${
                    panelTab === 'comments' ? accentText : 'text-gray-500'
                  }`}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Comentários
                  {panelTab === 'comments'
                    ? <ChevronUp className="h-3 w-3" />
                    : <ChevronDown className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={openFoodChat}
                  aria-label="Abrir informações do alimento no Chat com IA"
                  className="flex items-center justify-center gap-1 px-1 py-2 text-[10px] font-bold text-gray-500 hover:text-green-700"
                >
                  <Info className="h-3.5 w-3.5" />
                  Informações
                </button>
              </div>

              {panelTab === 'comments' && (
                <>
                  <div
                    className={`space-y-2.5 overflow-y-auto px-2.5 py-2 ${
                      isVerticalLayout ? 'max-h-[260px]' : isPhotoExpanded ? 'max-h-[145px]' : 'max-h-[205px]'
                    }`}
                  >
                    {visibleComments.length === 0 && (
                      <p className="py-4 text-center text-[11px] text-gray-400">Sem comentários nesta aba ainda.</p>
                    )}
                    {visibleComments.map((c) => (
                      <div key={c.id} className="border-b border-gray-100 pb-2 last:border-0 last:pb-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white"
                            style={{ backgroundColor: c.avatarBg }}
                          >
                            {c.authorInitials}
                          </span>
                          <span className="truncate text-[11px] font-bold text-gray-900">{c.authorName}</span>
                          <span className="shrink-0 text-[10px] text-gray-400">· {c.timeAgo}</span>
                          <button
                            type="button"
                            onClick={() => onAnalyzeComment(c)}
                            className="ml-auto rounded-full p-1 text-green-700 hover:bg-green-50"
                            title="Analisar comentário com IA"
                            aria-label="Analisar comentário com IA"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-1 text-[11.5px] leading-snug text-gray-800">{c.text}</p>
                        <button
                          type="button"
                          onClick={() => onToggleDecisor(c)}
                          className={`mt-1.5 inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-semibold ${
                            c.isMarkedDecisor
                              ? 'border-green-600 bg-green-50 text-green-800'
                              : 'border-gray-300 bg-gray-100 text-gray-800 hover:bg-gray-200/70'
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" />
                          <span>{c.isMarkedDecisor ? 'Decisor marcado ✓' : 'é um decisor?'}</span>
                        </button>
                        <div className="mt-1.5 flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onToggleLike(c)}
                              aria-label={c.isLiked ? 'Remover marcação útil' : 'Marcar comentário como útil'}
                              aria-pressed={c.isLiked}
                              title={c.isLiked ? 'Remover marcação útil' : 'Marcar comentário como útil'}
                              className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] ${
                                c.isLiked
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                              }`}
                            >
                              <Heart className={`h-3 w-3 ${c.isLiked ? 'fill-red-600 text-red-600' : ''}`} />
                              Útil {c.likesCount}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenReply(c)}
                              className="flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 text-[10px] text-gray-500 hover:bg-gray-200"
                            >
                              Responder...
                              <Pencil className="h-2.5 w-2.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1">
                            <ThumbsUp className="h-3 w-3 text-gray-600" />
                            <span className="text-[10.5px] font-bold text-gray-800">{c.decisorCount}</span>
                            <div className="flex -space-x-1">
                              {c.decisorAvatars.slice(0, 2).map((avatar, index) => (
                                <span
                                  key={index}
                                  className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white text-[7px] font-bold text-white"
                                  style={{ backgroundColor: avatar.bg }}
                                >
                                  {avatar.initials}
                                </span>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => onShareComment(c)}
                              className="p-0.5 text-gray-600 hover:text-gray-900"
                              aria-label="Compartilhar"
                            >
                              <Share2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                        {c.replies.length > 0 && (
                          <div className="ml-4 mt-2 space-y-1.5 border-l-2 border-gray-200 pl-2">
                            {c.replies.map((reply) => (
                              <div key={reply.id} className="rounded-lg bg-gray-50 px-2 py-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="truncate text-[10px] font-semibold text-gray-800">
                                    {reply.authorName}
                                    <span className="font-normal text-gray-400"> · {reply.timeAgo}</span>
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => onReplyToReply(c, reply)}
                                    className="shrink-0 text-[9px] font-semibold text-green-800 hover:underline"
                                  >
                                    Responder
                                  </button>
                                </div>
                                <p className="mt-0.5 whitespace-pre-wrap text-[10px] leading-snug text-gray-700">
                                  {reply.text}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <form onSubmit={handleInlineCommentSubmit} className="border-t border-gray-100 p-2">
                    <label htmlFor={`comment-${post.id}`} className="mb-1 block text-[9px] font-semibold text-gray-600">
                      {selectedCategory === 'critical'
                        ? 'Deixe sua crítica'
                        : selectedCategory === 'alert'
                        ? 'Deixe seu alerta'
                        : 'Compartilhe um ponto positivo'}
                    </label>
                    <p className="mb-1 text-[9px] text-gray-500">
                      Seu comentário será publicado sem análise automática e sem custo de créditos.
                    </p>
                    <div className="flex items-end gap-1.5">
                      <textarea
                        id={`comment-${post.id}`}
                        value={commentDrafts[selectedCategory]}
                        onChange={(event) =>
                          setCommentDrafts((drafts) => ({ ...drafts, [selectedCategory]: event.target.value }))
                        }
                        rows={2}
                        maxLength={500}
                        placeholder={
                          selectedCategory === 'critical'
                            ? 'O que poderia ser melhor?'
                            : selectedCategory === 'alert'
                            ? 'Que cuidado outras pessoas devem ter?'
                            : 'O que você gostou neste alimento?'
                        }
                        className="min-h-[38px] flex-1 resize-none rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5 text-[10px] outline-none focus:border-green-600"
                      />
                      <button
                        type="submit"
                        disabled={!commentDrafts[selectedCategory].trim() || isSubmittingInlineComment}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-700 text-white disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label="Publicar comentário"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {inlineCommentError && <p className="mt-1 text-[9px] text-red-600">{inlineCommentError}</p>}
                    <div className="mt-1 flex items-center justify-between gap-2 border-t border-gray-100 pt-1.5">
                      <span className="inline-flex items-center gap-1 text-[9px] font-semibold text-gray-500">
                        <Clock className="h-3 w-3" />
                        {mm}:{ss}
                      </span>
                      <button
                        type="button"
                        onClick={onOpenCommentsModal}
                        className={`inline-flex items-center gap-1 text-[9px] font-bold ${accentText}`}
                      >
                        <MessageCircle className="h-3 w-3" />
                        Ver {post.totalCommentsCount} comentários
                      </button>
                    </div>
                  </form>
                </>
              )}

              {panelTab === 'info' && (
                <div
                  className={`space-y-2 overflow-y-auto px-2.5 py-2 ${
                    isVerticalLayout ? 'max-h-[320px]' : isPhotoExpanded ? 'max-h-[246px]' : 'max-h-[320px]'
                  }`}
                >
                  {post.foodDataStatus === 'loading' && (
                    <p className="py-5 text-center text-[11px] text-gray-500">Buscando dados nutricionais...</p>
                  )}
                  {post.foodDataStatus === 'error' && (
                    <div className="rounded-lg bg-red-50 p-2 text-[10px] text-red-700">
                      <p>{post.foodDataError || 'Não foi possível consultar os alimentos.'}</p>
                      <button
                        type="button"
                        onClick={() => onLoadFoodData(post, true)}
                        className="mt-1 font-bold underline"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  )}
                  {post.foodDataStatus === 'loaded' && !post.foodDataMatches?.length && (
                    <p className="py-5 text-center text-[10px] text-gray-500">
                      Nenhuma correspondência nutricional confiável foi encontrada para este alimento.
                    </p>
                  )}
                  {post.foodDataMatches && post.foodDataMatches.length > 1 && (
                    <div className="space-y-1">
                      <p className="text-[9px] font-semibold text-gray-500">Escolha o produto correspondente</p>
                      {post.foodDataMatches.map((match) => (
                        <button
                          key={`${match.source}:${match.externalId}`}
                          type="button"
                          onClick={() => setSelectedFoodMatchId(`${match.source}:${match.externalId}`)}
                          className={`flex w-full items-center gap-2 rounded-lg border p-1.5 text-left ${
                            selectedFoodMatch && selectedFoodMatch.externalId === match.externalId &&
                            selectedFoodMatch.source === match.source
                              ? 'border-green-600 bg-green-50'
                              : 'border-gray-200 bg-white'
                          }`}
                        >
                          {match.imageUrl ? (
                            <img src={match.imageUrl} alt="" className="h-8 w-8 rounded object-cover" />
                          ) : (
                            <span className="flex h-8 w-8 items-center justify-center rounded bg-gray-100">
                              <Info className="h-4 w-4 text-gray-400" />
                            </span>
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-[9px] font-bold text-gray-800">{match.name}</span>
                            <span className="block truncate text-[8px] text-gray-500">{match.source} · {match.brand}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {selectedFoodMatch && (
                    <div className="border-t border-gray-100 pt-2">
                      <div className="mb-1.5">
                        <p className="text-[11px] font-bold leading-tight text-gray-900">{selectedFoodMatch.name}</p>
                        <p className="text-[9px] text-gray-500">
                          {selectedFoodMatch.brand} · {selectedFoodMatch.source}
                          {selectedFoodMatch.quantity ? ` · ${selectedFoodMatch.quantity}` : ''}
                        </p>
                      </div>
                      <p className="mb-1 text-[9px] font-semibold text-gray-500">Por 100 g</p>
                      <div className="grid grid-cols-2 gap-1">
                        {[
                          ['Energia', formatNutrient(selectedFoodMatch.caloriesPer100g, 'kcal')],
                          ['Proteína', formatNutrient(selectedFoodMatch.proteinGPer100g, 'g')],
                          ['Carboidratos', formatNutrient(selectedFoodMatch.carbohydratesGPer100g, 'g')],
                          ['Gorduras', formatNutrient(selectedFoodMatch.fatGPer100g, 'g')],
                          ['Gord. saturada', formatNutrient(selectedFoodMatch.saturatedFatGPer100g, 'g')],
                          ['Açúcares', formatNutrient(selectedFoodMatch.sugarsGPer100g, 'g')],
                          ['Fibras', formatNutrient(selectedFoodMatch.fiberGPer100g, 'g')],
                          ['Sódio', formatNutrient(selectedFoodMatch.sodiumMgPer100g, 'mg')]
                        ].map(([label, value]) => (
                          <div key={label} className="rounded bg-gray-50 px-1.5 py-1">
                            <p className="text-[8px] text-gray-500">{label}</p>
                            <p className="text-[10px] font-bold text-gray-800">{value}</p>
                          </div>
                        ))}
                      </div>
                      {selectedFoodMatch.allergens && selectedFoodMatch.allergens.length > 0 && (
                        <p className="mt-2 text-[9px] text-gray-700">
                          <strong>Alérgenos:</strong> {selectedFoodMatch.allergens.join(', ')}
                        </p>
                      )}
                      {selectedFoodMatch.ingredients.length > 0 && (
                        <p className="mt-1 text-[9px] leading-snug text-gray-700">
                          <strong>Ingredientes:</strong> {selectedFoodMatch.ingredients.join(', ')}
                        </p>
                      )}
                      <p className="mt-2 text-[8px] text-gray-400">
                        Dados conforme o cadastro da fonte; valores ausentes não foram estimados.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {panelTab === 'chat' && (
                <div
                  className={`flex flex-col ${
                    isVerticalLayout
                      ? 'max-h-[420px] min-h-[260px]'
                      : isPhotoExpanded
                        ? 'max-h-[284px] min-h-[220px]'
                        : 'max-h-[360px] min-h-[300px]'
                  }`}
                >
                  <div className="shrink-0 px-2 pt-2">
                    {post.foodDataStatus === 'loading' ? (
                      <div className="rounded-xl bg-green-50 p-2 text-[10px] text-green-800">
                        Buscando informações verificáveis do alimento...
                      </div>
                    ) : selectedFoodMatch ? (
                      <div className="rounded-xl border border-green-100 bg-gradient-to-br from-green-50 to-white p-2">
                        <div className="mb-1 flex items-center gap-1 text-[10px] font-bold text-green-900">
                          <Sparkles className="h-3.5 w-3.5" />
                          Resumo para sua decisão
                        </div>
                        <p className="mb-1 truncate text-[9px] text-gray-600">
                          {selectedFoodMatch.name} · {selectedFoodMatch.source}
                        </p>
                        <div className="grid grid-cols-2 gap-1">
                          <div className="rounded-lg bg-white/80 px-1.5 py-1">
                            <p className="text-[8px] text-gray-500">Energia / 100 g</p>
                            <p className="text-[10px] font-bold text-gray-900">
                              {formatNutrient(selectedFoodMatch.caloriesPer100g, 'kcal')}
                            </p>
                          </div>
                          <div className="rounded-lg bg-white/80 px-1.5 py-1">
                            <p className="text-[8px] text-gray-500">Peso ou porção na fonte</p>
                            <p className="truncate text-[10px] font-bold text-gray-900">
                              {selectedFoodMatch.quantity || 'Não informado'}
                            </p>
                          </div>
                          <div className="rounded-lg bg-white/80 px-1.5 py-1">
                            <p className="text-[8px] text-gray-500">Proteína / 100 g</p>
                            <p className="text-[10px] font-bold text-gray-900">
                              {formatNutrient(selectedFoodMatch.proteinGPer100g, 'g')}
                            </p>
                          </div>
                          <div className="rounded-lg bg-white/80 px-1.5 py-1">
                            <p className="text-[8px] text-gray-500">Sódio / 100 g</p>
                            <p className="text-[10px] font-bold text-gray-900">
                              {formatNutrient(selectedFoodMatch.sodiumMgPer100g, 'mg')}
                            </p>
                          </div>
                        </div>
                        {selectedFoodMatch.allergens && selectedFoodMatch.allergens.length > 0 && (
                          <p className="mt-1 text-[8px] text-amber-800">
                            <strong>Alérgenos declarados:</strong> {selectedFoodMatch.allergens.join(', ')}
                          </p>
                        )}
                        <p className="mt-1 text-[8px] text-gray-500">
                          Valores da fonte, não uma estimativa do peso da foto.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-amber-100 bg-amber-50 p-2 text-[9px] text-amber-900">
                        Não há correspondência nutricional confirmada. O Chat pode responder com base na análise visual,
                        mas não vai inventar calorias, peso ou porções.
                      </div>
                    )}
                  </div>

                  <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 py-2">
                    {foodChatMessages.map((message) => (
                      <div
                        key={message.id}
                        className={`rounded-xl px-2 py-1.5 text-[10px] ${
                          message.isFromUser
                            ? 'ml-4 bg-green-700 text-white'
                            : 'mr-2 border border-gray-100 bg-gray-50 text-gray-800'
                        }`}
                      >
                        <p className="whitespace-pre-wrap leading-relaxed">{message.text}</p>
                        {!message.isFromUser && message.recommendations && message.recommendations.length > 0 && (
                          <ul className="mt-1 list-disc space-y-0.5 pl-3">
                            {message.recommendations.slice(0, 2).map((recommendation, index) => (
                              <li key={index}>{recommendation}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                    {isSendingFoodChat && (
                      <p className="text-[9px] text-gray-500">Analisando as informações do alimento...</p>
                    )}
                    {foodChatError && (
                      <div className="text-[9px] text-red-600">
                        {foodChatError}{' '}
                        {summarizedFoodContext.current !== foodContextKey && (
                          <button
                            type="button"
                            onClick={() => void runInitialFoodSummary()}
                            className="font-bold underline"
                          >
                            Tentar novamente
                          </button>
                        )}
                      </div>
                    )}
                    <div ref={foodChatEndRef} />
                  </div>

                  <form onSubmit={handleFoodChatSubmit} className="shrink-0 border-t border-gray-100 p-2">
                    <div className="flex items-end gap-1.5">
                      <textarea
                        value={foodChatDraft}
                        onChange={(event) => setFoodChatDraft(event.target.value)}
                        rows={2}
                        maxLength={500}
                        placeholder="Pergunte sobre calorias, ingredientes ou cuidados..."
                        aria-label="Pergunte sobre este alimento"
                        className="min-h-[38px] flex-1 resize-none rounded-lg border border-gray-200 bg-gray-50 px-2 py-1.5 text-[10px] outline-none focus:border-green-600"
                      />
                      <button
                        type="submit"
                        disabled={!foodChatDraft.trim() || isSendingFoodChat}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-700 text-white disabled:cursor-not-allowed disabled:opacity-50"
                        aria-label="Enviar pergunta"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-[8px] text-gray-400">Use como orientação; confira o rótulo e consulte um profissional.</p>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
        )}

        {/* Similar Photos Gallery */}
        <div className="mt-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-sm font-bold text-gray-900">Fotos similares</span>
              <Info className="h-4 w-4 text-gray-500" />
            </div>
            <span className="max-w-[175px] truncate text-[11px] font-medium text-gray-500">{post.name}</span>
          </div>

          {post.similarityStatus === 'loading' && (
            <p className="mt-1 text-[10px] text-gray-500">Comparando com posts da comunidade...</p>
          )}
          {post.similarityStatus === 'loaded' && !post.similarPhotos.some((photo) => photo.postId) && (
            <p className="mt-1 text-[10px] text-gray-500">Nenhum post semelhante da comunidade encontrado.</p>
          )}
          {post.similarityStatus === 'error' && (
            <div className="mt-1 flex items-center gap-2 text-[10px] text-red-600">
              <span>{post.similarityError || 'Não foi possível buscar posts semelhantes.'}</span>
              <button
                type="button"
                onClick={() => onRetrySimilarPhotos(post)}
                className="shrink-0 font-semibold underline"
              >
                Tentar novamente
              </button>
            </div>
          )}

          <div className="mt-1.5 flex gap-2.5 overflow-x-auto pb-1">
            {post.similarPhotos.map((sp) => (
              <button
                key={sp.id}
                title={sp.label}
                onClick={() => {
                  if (sp.foodDataMatchKey) setSelectedFoodMatchId(sp.foodDataMatchKey);
                  onSelectSimilarPhoto(sp, panelTab === 'chat');
                }}
                className={`relative h-[74px] w-[74px] shrink-0 overflow-hidden rounded-xl border-2 ${
                  sp.isSelected ? 'border-red-600' : 'border-gray-200'
                }`}
              >
                {sp.imageUrl ? (
                  <img src={sp.imageUrl} alt={sp.label} className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full flex-col items-center justify-center gap-1 bg-green-50 p-1 text-center text-[8px] font-semibold leading-tight text-green-900">
                    <Database className="h-4 w-4 shrink-0" />
                    <span className="line-clamp-3">{sp.label}</span>
                  </span>
                )}
                {sp.isSelected && (
                  <span className="absolute right-1 bottom-1 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-red-600 text-white">
                    <Check className="h-3 w-3" />
                  </span>
                )}
                {sp.foodDataMatchKey && sp.imageUrl && (
                  <span className="absolute bottom-1 left-1 max-w-[55px] truncate rounded bg-black/70 px-1 py-0.5 text-[7px] font-bold text-white">
                    {sp.label.split(' · ').pop()}
                  </span>
                )}
              </button>
            ))}

            <button
              onClick={onOpenScanner}
              className="flex h-[74px] w-[74px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-gray-200 bg-gray-100 text-gray-600 hover:bg-gray-200"
            >
              <Camera className="h-5 w-5" />
              <span className="text-[10px] font-semibold">Nova foto</span>
            </button>
          </div>
        </div>
      </div>

    </section>
  );
};
