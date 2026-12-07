import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Camera,
  CalendarDays,
  Dumbbell,
  MessageCircle,
  MoreHorizontal,
  Music,
  Search,
  Sparkles,
  Trophy,
  User as UserIcon,
  Wallet,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { SEED_FEED_POSTS } from './data/seedFeed';
import {
  fetchCommentsForFood,
  fetchCreditPackagesWeb,
  fetchFoodDecisionStats,
  fetchFoodAteLikeStats,
  fetchFoodCalendarEntries,
  fetchPostLikeStats,
  fetchProfileCredits,
  fetchRemoteFoodPosts,
  fetchTransactionsWeb,
  insertRemoteComment,
  createPixPaymentWeb,
  checkPixStatusWeb,
  consumeAiCreditsWeb,
  DEFAULT_CREDIT_PACKAGES,
  INITIAL_FREE_CREDITS,
  AI_ACTION_CREDIT_COST,
  persistCommentDecisor,
  persistCommentLike,
  persistDecision,
  persistFoodAteLike,
  persistPostLike,
  persistFitnessNutritionForPost,
  persistPreference,
  deleteFoodScanPost,
  saveFoodScanPost,
  supabase,
  uploadFoodScanImage
} from './lib/supabase';
import {
  analyzeFoodImageWeb,
  chatNutritionWeb,
  estimateFitnessNutritionWeb,
  findSimilarCommunityFoodPostsWeb
} from './lib/cloudflareAi';
import { searchFoodDatabasesWeb } from './lib/foodDatabases';
import type {
  ChatMessage,
  CommentCategory,
  CommentReply,
  CreditPackage,
  DecisionType,
  ExternalFoodRecord,
  FoodComment,
  FitnessNutritionData,
  FoodCalendarEntry,
  FoodPost,
  PersonalListItem,
  PixPaymentState,
  PixTransaction,
  SimilarPhoto
} from './types';
import { FeedPostCard } from './components/FeedPostCard';
import { CommentsModal } from './components/CommentsModal';
import { ChatAiModal } from './components/ChatAiModal';
import { CalendarModal } from './components/CalendarModal';
import { CreditsDepositModal } from './components/CreditsDepositModal';
import {
  AuthModal,
  FoodDbSearchModal,
  FoodPostComposerModal,
  PersonalListsModal,
  ScannerModal
} from './components/Overlays';

const QUESTIONS = [
  { key: 'gluten_allergy', question: 'Você tem alergia a glúten?', options: ['Sim, tenho', 'Sensibilidade leve', 'Não tenho'] },
  { key: 'lactose_intolerance', question: 'Você tem intolerância à lactose?', options: ['Sim, tenho', 'Moderada', 'Não tenho'] },
  { key: 'sodium_control', question: 'Você controla ingestão de sódio?', options: ['Sim, rigoroso', 'Moderado', 'Não controlo'] }
];

type AiCreditResult =
  | { ok: true }
  | { ok: false; reason: 'insufficient' | 'session' | 'error'; message: string };

export default function App() {
  const [posts, setPosts] = useState<FoodPost[]>(SEED_FEED_POSTS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<CommentCategory>('critical');
  const [chatNavigationRequest, setChatNavigationRequest] = useState<{
    postId: string;
    requestId: number;
  } | null>(null);
  const chatNavigationRequestCounter = useRef(0);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [points, setPoints] = useState<number>(() => Number(localStorage.getItem('ea_points') || '0'));
  const [credits, setCredits] = useState<number>(() => {
    const stored = localStorage.getItem('ea_guest_credits');
    const parsed = stored === null ? INITIAL_FREE_CREDITS : Number(stored);
    return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : INITIAL_FREE_CREDITS;
  });
  const [creditPackages, setCreditPackages] = useState<CreditPackage[]>(DEFAULT_CREDIT_PACKAGES);
  const [transactions, setTransactions] = useState<PixTransaction[]>([]);
  const [pixPayment, setPixPayment] = useState<PixPaymentState | null>(null);
  const [isGeneratingPix, setIsGeneratingPix] = useState(false);
  const [isCheckingPixStatus, setIsCheckingPixStatus] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentHistoryError, setPaymentHistoryError] = useState<string | null>(null);
  const pixCheckInFlightRef = useRef(false);
  const [personalLists, setPersonalLists] = useState<PersonalListItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('ea_lists') || '[]');
    } catch {
      return [];
    }
  });
  const [questionIdx, setQuestionIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem('ea_answers') || '{}');
    } catch {
      return {};
    }
  });

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [rewardEarned, setRewardEarned] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [showChatAiModal, setShowChatAiModal] = useState(false);
  const [showCreditsModal, setShowCreditsModal] = useState(false);
  const [chatFoodPostId, setChatFoodPostId] = useState<string | null>(null);
  const [chatFoodPostOverride, setChatFoodPostOverride] = useState<FoodPost | null>(null);
  const [chatInitialTab, setChatInitialTab] = useState<'chat' | 'ingredients'>('chat');
  const [chatInitialPrompt, setChatInitialPrompt] = useState<string | null>(null);
  const [autoResearchOnChatOpen, setAutoResearchOnChatOpen] = useState(true);
  const [autoDownloadReportRequestId, setAutoDownloadReportRequestId] = useState(0);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [showListsModal, setShowListsModal] = useState(false);
  const [showDbModal, setShowDbModal] = useState(false);
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [calendarEntries, setCalendarEntries] = useState<FoodCalendarEntry[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [pendingBarcode, setPendingBarcode] = useState<string | null>(null);
  const [fitnessMode, setFitnessMode] = useState(false);
  const [fitnessEstimatePostId, setFitnessEstimatePostId] = useState<string | null>(null);
  const [estimatingFitnessPostId, setEstimatingFitnessPostId] = useState<string | null>(null);
  const [postComposerDraft, setPostComposerDraft] = useState<{
    post: FoodPost;
    imageFile?: File;
    fallbackImageUrl: string;
  } | null>(null);
  const [isPublishingPost, setIsPublishingPost] = useState(false);
  const [showQuestionDialog, setShowQuestionDialog] = useState(false);

  const [isChatThinking, setIsChatThinking] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome_ai',
      isFromUser: false,
      text: 'Olá! Sou a Nutrita. Envie perguntas ou fotos de alimentos pelo botão + e eu analiso ingredientes, possíveis causas e recomendações.',
      timestampLabel: 'Agora',
      possibleCauses: [
        'Toque no ícone de IA em qualquer comentário ou na foto do post para análise imediata.',
        'Envie qualquer foto do seu dispositivo pelo botão + abaixo.'
      ],
      accuracyPercent: 94,
      recommendations: [
        'Confira alergênicos como glúten, lactose e excesso de sódio antes de consumir.',
        'Se os sintomas persistirem ou piorarem, consulte um médico ou nutricionista.'
      ]
    }
  ]);

  const [composerState, setComposerState] = useState<{ open: boolean; alreadyAte: boolean }>({
    open: false,
    alreadyAte: false
  });
  const [commentDraft, setCommentDraft] = useState('');
  const [commentSubmissionError, setCommentSubmissionError] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<FoodComment | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replySubmissionError, setReplySubmissionError] = useState<string | null>(null);

  const [musicOn, setMusicOn] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const musicTimerRef = useRef<number | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const foodDataRequestsRef = useRef(new Map<string, Promise<ExternalFoodRecord[] | null>>());
  const similarityRequestsRef = useRef(new Set<string>());
  const foodAteMutationVersionsRef = useRef(new Map<string, number>());
  const foodDecisionMutationVersionsRef = useRef(new Map<string, number>());
  const postLikeMutationVersionsRef = useRef(new Map<string, number>());
  const calendarLoadRequestRef = useRef(0);

  const activePost = posts[activeIndex] || posts[0];
  const fitnessEstimatePost = posts.find((post) => post.id === fitnessEstimatePostId) || null;
  const chatFoodPost =
    chatFoodPostOverride ||
    (chatFoodPostId ? posts.find((post) => post.id === chatFoodPostId) || null : null);
  const openFoodChatModal = (
    post: FoodPost = activePost,
    autoResearch = true,
    initialTab: 'chat' | 'ingredients' = 'chat'
  ) => {
    setChatFoodPostOverride(null);
    setChatInitialPrompt(null);
    setChatFoodPostId(post.id);
    setChatInitialTab(initialTab);
    setAutoResearchOnChatOpen(autoResearch);
    setAutoDownloadReportRequestId(0);
    setShowChatAiModal(true);
  };

  const loadFoodCalendar = useCallback(async (userId: string) => {
    const requestId = ++calendarLoadRequestRef.current;
    setCalendarLoading(true);
    setCalendarError(null);
    try {
      const entries = await fetchFoodCalendarEntries(userId);
      if (calendarLoadRequestRef.current === requestId) setCalendarEntries(entries);
    } catch (error) {
      if (calendarLoadRequestRef.current === requestId) {
        setCalendarError(
          error instanceof Error ? error.message : 'Não foi possível carregar o calendário.'
        );
      }
    } finally {
      if (calendarLoadRequestRef.current === requestId) setCalendarLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setFitnessMode(false);
      return;
    }
    setFitnessMode(localStorage.getItem(`ea_fitness_mode_${user.id}`) === 'true');
  }, [user?.id]);

  useEffect(() => {
    if (!user) {
      calendarLoadRequestRef.current += 1;
      setCalendarEntries([]);
      setCalendarError(null);
      setCalendarLoading(false);
      return;
    }
    void loadFoodCalendar(user.id);
  }, [user?.id, loadFoodCalendar]);

  const openFoodReportModal = (post: FoodPost) => {
    setChatFoodPostOverride(null);
    setChatInitialPrompt(null);
    setChatFoodPostId(post.id);
    setChatInitialTab('chat');
    setAutoResearchOnChatOpen(true);
    setAutoDownloadReportRequestId((requestId) => requestId + 1);
    setShowChatAiModal(true);
  };
  const openGeneralChatModal = () => {
    setChatMessages([]);
    openFoodChatModal(activePost, false, 'chat');
  };
  const handleUserUpdated = (updatedUser: User) => {
    setUser(updatedUser);
    const authorName =
      (updatedUser.user_metadata?.display_name as string | undefined) ||
      updatedUser.email?.split('@')[0] ||
      'Usuário';
    const authorAvatarUrl = updatedUser.user_metadata?.avatar_url as string | undefined;
    setPosts((currentPosts) =>
      currentPosts.map((post) =>
        post.authorId === updatedUser.id
          ? {
              ...post,
              authorName,
              authorHandle: `@${authorName.toLowerCase().replace(/\s+/g, '.')}`,
              authorAvatarUrl
            }
          : post
      )
    );
  };
  const currentQuestion = QUESTIONS[questionIdx % QUESTIONS.length];
  const foodPostIdsKey = posts.map((post) => post.id).join('\u001f');
  const communityFoodPostIdsKey = posts
    .filter((post) => post.isCommunityPost)
    .map((post) => post.id)
    .join('\u001f');

  // Supabase Auth session listener & initial feed hydration
  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    const supabaseClient = supabase;
    supabaseClient.auth.getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        setUser(data.session?.user ?? null);
      })
      .catch((error) => {
        setToast(error instanceof Error ? `Não foi possível validar a sessão: ${error.message}` : 'Não foi possível validar a sessão.');
      })
      .finally(() => setAuthReady(true));
    const { data: sub } = supabaseClient.auth.onAuthStateChange((_evt, session) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
    });

    fetchRemoteFoodPosts()
      .then(async (remotePosts) => {
        if (remotePosts.length === 0) return;
        const hydrationResults = await Promise.all(
          remotePosts.map(async (p) => {
            try {
              const comments = await fetchCommentsForFood(p.id);
              return {
                post: { ...p, comments: comments.length ? comments : p.comments },
                error: null
              };
            } catch (error) {
              return { post: p, error };
            }
          })
        );
        setPosts((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          return [
            ...hydrationResults
              .map((result) => result.post)
              .filter((post) => !existingIds.has(post.id)),
            ...prev
          ];
        });
        const commentLoadError = hydrationResults.find((result) => result.error)?.error;
        if (commentLoadError) {
          const detail =
            commentLoadError instanceof Error ? ` ${commentLoadError.message}` : '';
          setToast(`As postagens foram carregadas, mas alguns comentários falharam.${detail}`);
        }
      })
      .catch((error) => {
        setToast(
          error instanceof Error ? `Não foi possível carregar o feed: ${error.message}` : 'Não foi possível carregar o feed.'
        );
      });

    const channel = supabaseClient
      .channel('public:comments')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments' }, async (payload) => {
        try {
          const foodId = payload.new?.food_id;
          if (typeof foodId !== 'string') return;
          const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();
          if (sessionError) throw sessionError;
          const latestComments = await fetchCommentsForFood(foodId, sessionData.session?.user.id);
          const totalCommentsCount = latestComments.reduce(
            (count, comment) => count + 1 + comment.replies.length,
            0
          );
          setPosts((prev) =>
            prev.map((post) =>
              post.id === foodId ? { ...post, comments: latestComments, totalCommentsCount } : post
            )
          );
        } catch (error) {
          setToast(
            error instanceof Error ? `Não foi possível atualizar os comentários: ${error.message}` : 'Não foi possível atualizar os comentários.'
          );
        }
      })
      .subscribe();

    return () => {
      sub.subscription.unsubscribe();
      supabase?.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setPaymentError(null);
    setPaymentHistoryError(null);
    setPixPayment(null);
    if (!user) {
      const stored = localStorage.getItem('ea_guest_credits');
      const parsed = stored === null ? INITIAL_FREE_CREDITS : Number(stored);
      setCredits(Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : INITIAL_FREE_CREDITS);
      setTransactions([]);
      return () => {
        cancelled = true;
      };
    }

    void Promise.allSettled([fetchProfileCredits(user.id), fetchTransactionsWeb(user.id)])
      .then(([balanceResult, historyResult]) => {
        if (cancelled) return;
        if (balanceResult.status === 'fulfilled') {
          setCredits(balanceResult.value);
        } else {
          setPaymentError(
            balanceResult.reason instanceof Error
              ? balanceResult.reason.message
              : 'Não foi possível carregar o saldo de créditos.'
          );
        }
        if (historyResult.status === 'fulfilled') {
          setTransactions(historyResult.value);
        } else {
          setPaymentHistoryError(
            historyResult.reason instanceof Error
              ? historyResult.reason.message
              : 'Não foi possível carregar o histórico de pagamentos.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const consumeAiAction = async (): Promise<AiCreditResult> => {
    if (!authReady) {
      const message = 'Aguarde a validação da sua sessão antes de usar a IA.';
      setToast(message);
      return { ok: false, reason: 'session', message };
    }

    try {
      const result = await consumeAiCreditsWeb(user);
      if (result.ok) {
        setCredits(result.remaining);
        return { ok: true };
      }

      const freshBalance = user ? await fetchProfileCredits(user.id) : result.remaining;
      setCredits(freshBalance);
      if (freshBalance >= AI_ACTION_CREDIT_COST) {
        const message = 'Seu saldo é suficiente, mas não foi possível confirmar o débito. Tente novamente.';
        setToast(message);
        return { ok: false, reason: 'error', message };
      }
      setPaymentError(null);
      setShowCreditsModal(true);
      const message = `Saldo insuficiente: esta análise usa ${AI_ACTION_CREDIT_COST} créditos.`;
      setToast(message);
      return { ok: false, reason: 'insufficient', message };
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'erro desconhecido';
      const message = `Não foi possível validar seus créditos: ${detail}`;
      setToast(message);
      return { ok: false, reason: 'error', message };
    }
  };

  const confirmFitnessEstimate = async () => {
    const post = fitnessEstimatePost;
    if (!post?.communityPostId || !post.imageUrl) {
      setFitnessEstimatePostId(null);
      setToast('Não foi possível estimar: publique uma foto para continuar.');
      return;
    }

    setFitnessEstimatePostId(null);
    setEstimatingFitnessPostId(post.id);
    const creditResult = await consumeAiAction();
    if (!creditResult.ok) {
      setEstimatingFitnessPostId(null);
      return;
    }

    try {
      const nutrition: FitnessNutritionData = await estimateFitnessNutritionWeb(
        post.imageUrl,
        post.name,
        post.description
      );
      await persistFitnessNutritionForPost(post.communityPostId, nutrition);
      setPosts((currentPosts) =>
        currentPosts.map((item) =>
          item.id === post.id
            ? {
                ...item,
                fitnessNutrition: nutrition,
                fitnessNutritionEstimated: true,
                caloriesKcal: Math.round(nutrition.caloriesKcalPer100g)
              }
            : item
        )
      );
      setToast('Estimativa de macros salva. Os valores são aproximados.');
    } catch (error) {
      setToast(
        error instanceof Error
          ? `Não foi possível salvar a estimativa: ${error.message}`
          : 'Não foi possível salvar a estimativa nutricional.'
      );
    } finally {
      setEstimatingFitnessPostId(null);
    }
  };

  const handleBarcodeDetected = (barcode: string) => {
    setPendingBarcode(barcode);
    setShowScannerModal(false);
    setShowDbModal(true);
  };

  const handleGeneratePix = async (packageId: string) => {
    if (!user) {
      setShowCreditsModal(false);
      setShowAuthModal(true);
      return;
    }

    setIsGeneratingPix(true);
    setPaymentError(null);
    try {
      const payment = await createPixPaymentWeb(packageId);
      setPixPayment(payment);
      try {
        setTransactions(await fetchTransactionsWeb(user.id));
        setPaymentHistoryError(null);
      } catch (error) {
        setPaymentHistoryError(
          error instanceof Error ? error.message : 'Não foi possível carregar o histórico de pagamentos.'
        );
      }
    } catch (error) {
      setPaymentError(
        error instanceof Error ? error.message : 'Não foi possível gerar o pagamento PIX.'
      );
    } finally {
      setIsGeneratingPix(false);
    }
  };

  const handleCheckPixStatus = useCallback(async (transactionId: string, quiet = false) => {
    if (!user || pixCheckInFlightRef.current) return;
    pixCheckInFlightRef.current = true;
    if (!quiet) setIsCheckingPixStatus(true);
    try {
      const result = await checkPixStatusWeb(transactionId);
      setPixPayment((current) =>
        current?.transactionId === transactionId
          ? { ...current, status: result.status }
          : current
      );
      if (result.status === 'approved') {
        const balance = result.creditsBalance ?? (await fetchProfileCredits(user.id));
        setCredits(balance);
        if (!quiet) setToast('Pagamento confirmado. Seus créditos já estão disponíveis.');
      }
      if (['approved', 'rejected', 'cancelled', 'expired'].includes(result.status)) {
        try {
          setTransactions(await fetchTransactionsWeb(user.id));
          setPaymentHistoryError(null);
        } catch (error) {
          setPaymentHistoryError(
            error instanceof Error ? error.message : 'Não foi possível carregar o histórico de pagamentos.'
          );
        }
      }
      setPaymentError(null);
    } catch (error) {
      setPaymentError(
        error instanceof Error ? error.message : 'Não foi possível consultar o pagamento PIX.'
      );
    } finally {
      pixCheckInFlightRef.current = false;
      if (!quiet) setIsCheckingPixStatus(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user || !pixPayment) return;
    const finished = ['approved', 'rejected', 'cancelled', 'expired'].includes(pixPayment.status);
    if (finished) return;

    const transactionId = pixPayment.transactionId;
    const timerId = window.setInterval(() => {
      void handleCheckPixStatus(transactionId, true);
    }, 3000);
    const channel = supabase
      ?.channel(`credits-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'transactions',
          filter: `user_id=eq.${user.id}`
        },
        () => void handleCheckPixStatus(transactionId, true)
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${user.id}`
        },
        (payload) => {
          const balance = (payload.new as Record<string, unknown>).credits;
          if (typeof balance === 'number' && balance >= 0) setCredits(balance);
        }
      )
      .subscribe();

    return () => {
      window.clearInterval(timerId);
      if (channel) void supabase?.removeChannel(channel);
    };
  }, [user?.id, pixPayment?.transactionId, pixPayment?.status, handleCheckPixStatus]);

  useEffect(() => {
    if (!showCreditsModal) return;
    let cancelled = false;
    setPaymentHistoryError(null);
    void fetchCreditPackagesWeb()
      .then((packages) => {
        if (!cancelled) setCreditPackages(packages);
      })
      .catch((error) => {
        if (!cancelled) {
          setPaymentError(
            error instanceof Error ? error.message : 'Não foi possível carregar os pacotes.'
          );
        }
      });
    if (user) {
      void fetchTransactionsWeb(user.id)
        .then((history) => {
          if (!cancelled) {
            setTransactions(history);
            setPaymentHistoryError(null);
          }
        })
        .catch((error) => {
          if (!cancelled) {
            setPaymentHistoryError(
              error instanceof Error ? error.message : 'Não foi possível carregar o histórico de pagamentos.'
            );
          }
        });
    }
    return () => {
      cancelled = true;
    };
  }, [showCreditsModal, user?.id]);

  useEffect(() => {
    const foodIds = posts.map((post) => post.id);
    const requestVersions = new Map<string, number>();
    for (const foodId of foodIds) {
      requestVersions.set(foodId, foodAteMutationVersionsRef.current.get(foodId) ?? 0);
    }

    let cancelled = false;
    void fetchFoodAteLikeStats(foodIds)
      .then((stats) => {
        if (cancelled) return;
        setPosts((previousPosts) =>
          previousPosts.map((post) => {
            const requestedVersion = requestVersions.get(post.id) ?? 0;
            const currentVersion = foodAteMutationVersionsRef.current.get(post.id) ?? 0;
            if (currentVersion !== requestedVersion) return post;

            const postStats = stats[post.id];
            return {
              ...post,
              ateCount: postStats?.count ?? 0,
              hasEaten: postStats?.hasEaten ?? false
            };
          })
        );
      })
      .catch((error) => {
        if (!cancelled) {
          setToast(
            error instanceof Error
              ? `Não foi possível carregar quem já comeu: ${error.message}`
              : 'Não foi possível carregar quem já comeu.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [foodPostIdsKey, user?.id]);

  useEffect(() => {
    const postIds = posts.map((post) => post.id);
    const requestVersions = new Map<string, number>();
    for (const postId of postIds) {
      requestVersions.set(postId, postLikeMutationVersionsRef.current.get(postId) ?? 0);
    }

    let cancelled = false;
    void fetchPostLikeStats(postIds, user?.id)
      .then((stats) => {
        if (cancelled) return;
        setPosts((previousPosts) =>
          previousPosts.map((post) => {
            const requestedVersion = requestVersions.get(post.id) ?? 0;
            const currentVersion = postLikeMutationVersionsRef.current.get(post.id) ?? 0;
            if (currentVersion !== requestedVersion) return post;

            const postStats = stats[post.id];
            const seedPost = SEED_FEED_POSTS.find((seed) => seed.id === post.id);
            return {
              ...post,
              isLiked: postStats?.isLiked ?? false,
              likesCount:
                !post.isCommunityPost && seedPost
                  ? seedPost.likesCount + (postStats?.count ?? 0)
                  : post.likesCount
            };
          })
        );
      })
      .catch((error) => {
        if (!cancelled) {
          setToast(
            error instanceof Error
              ? `Não foi possível carregar as curtidas: ${error.message}`
              : 'Não foi possível carregar as curtidas.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [foodPostIdsKey, user?.id]);

  useEffect(() => {
    if (!communityFoodPostIdsKey) return;
    const communityPosts = posts.filter((post) => post.isCommunityPost);
    let cancelled = false;

    void Promise.all(
      communityPosts.map(async (post) => ({
        postId: post.id,
        comments: await fetchCommentsForFood(post.id, user?.id)
      }))
    )
      .then((results) => {
        if (cancelled) return;
        const commentsByPostId = new Map(results.map((result) => [result.postId, result.comments]));
        setPosts((previousPosts) =>
          previousPosts.map((post) => {
            const comments = commentsByPostId.get(post.id);
            if (!comments) return post;
            return {
              ...post,
              comments,
              totalCommentsCount: comments.reduce(
                (count, comment) => count + 1 + comment.replies.length,
                0
              )
            };
          })
        );
      })
      .catch((error) => {
        if (!cancelled) {
          setToast(
            error instanceof Error
              ? `Não foi possível sincronizar os comentários: ${error.message}`
              : 'Não foi possível sincronizar os comentários.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [communityFoodPostIdsKey, user?.id]);

  useEffect(() => {
    const foodIds = posts.map((post) => post.id);
    const requestVersions = new Map<string, number>();
    for (const foodId of foodIds) {
      requestVersions.set(foodId, foodDecisionMutationVersionsRef.current.get(foodId) ?? 0);
    }

    let cancelled = false;
    void fetchFoodDecisionStats(foodIds)
      .then((stats) => {
        if (cancelled) return;
        setPosts((previousPosts) =>
          previousPosts.map((post) => {
            const requestedVersion = requestVersions.get(post.id) ?? 0;
            const currentVersion = foodDecisionMutationVersionsRef.current.get(post.id) ?? 0;
            if (currentVersion !== requestedVersion) return post;

            const postStats = stats[post.id];
            return postStats
              ? { ...post, goodDecisionCount: postStats.good, badDecisionCount: postStats.bad }
              : post;
          })
        );
      })
      .catch((error) => {
        if (!cancelled) {
          const message =
            error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
              ? error.message
              : 'Não foi possível carregar as decisões.';
          setToast(
            `Não foi possível carregar as decisões: ${message}`
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [foodPostIdsKey, user?.id]);

  // 30s Reading Timer + Reward
  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next >= 30 && !rewardEarned) {
          setRewardEarned(true);
          setPoints((pts) => {
            const updated = pts + 15;
            localStorage.setItem('ea_points', String(updated));
            return updated;
          });
          setToast('Hábito Consciente! 30s+ de leitura (+15 pts)');
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeIndex, rewardEarned]);

  // Auto-hide toast
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Ambient Classical Music Web Audio Synthesizer
  const toggleMusic = () => {
    if (musicOn) {
      if (musicTimerRef.current) window.clearInterval(musicTimerRef.current);
      audioCtxRef.current?.close();
      audioCtxRef.current = null;
      setMusicOn(false);
      setToast('Música clássica pausada');
      return;
    }
    const ctx = new AudioContext();
    audioCtxRef.current = ctx;
    const notes = [261.63, 329.63, 392.0, 523.25, 220.0, 261.63, 329.63, 440.0];
    let step = 0;
    musicTimerRef.current = window.setInterval(() => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = notes[step % notes.length];
      gain.gain.setValueAtTime(0.03, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.72);
      step++;
    }, 650);
    setMusicOn(true);
    setToast('Música clássica leve ativada');
  };

  const handleFeedScroll = () => {
    const el = feedRef.current;
    if (!el) return;

    const feedBounds = el.getBoundingClientRect();
    const items = el.querySelectorAll<HTMLElement>('.tiktok-snap-item');
    let idx = 0;
    let largestVisibleHeight = -1;
    items.forEach((item, index) => {
      const bounds = item.getBoundingClientRect();
      const visibleHeight = Math.max(
        0,
        Math.min(bounds.bottom, feedBounds.bottom) - Math.max(bounds.top, feedBounds.top)
      );
      if (visibleHeight > largestVisibleHeight) {
        largestVisibleHeight = visibleHeight;
        idx = index;
      }
    });

    if (idx !== activeIndex && idx >= 0 && idx < posts.length) {
      setActiveIndex(idx);
      setElapsedSeconds(0);
      setRewardEarned(false);
    }
  };

  const scrollToPost = (idx: number) => {
    const el = feedRef.current;
    if (!el) return;
    const target = el.querySelectorAll<HTMLElement>('.tiktok-snap-item')[idx];
    if (!target) return;

    const top = el.scrollTop + target.getBoundingClientRect().top - el.getBoundingClientRect().top;
    el.scrollTo({ top, behavior: 'smooth' });
  };

  const handleTogglePostLike = async (post: FoodPost) => {
    if (!user) {
      setToast('Entre na sua conta para curtir posts.');
      setShowAuthModal(true);
      return;
    }

    const liked = !post.isLiked;
    const newCount = liked ? post.likesCount + 1 : Math.max(0, post.likesCount - 1);
    const mutationVersion = (postLikeMutationVersionsRef.current.get(post.id) ?? 0) + 1;
    postLikeMutationVersionsRef.current.set(post.id, mutationVersion);
    setPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, isLiked: liked, likesCount: newCount } : p))
    );
    try {
      await persistPostLike(post.id, newCount, liked, user);
    } catch (error) {
      if (postLikeMutationVersionsRef.current.get(post.id) === mutationVersion) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === post.id
              ? { ...p, isLiked: post.isLiked, likesCount: post.likesCount }
              : p
          )
        );
      }
      setToast(
        error instanceof Error
          ? `Não foi possível salvar a curtida: ${error.message}`
          : 'Não foi possível salvar a curtida.'
      );
    }
  };

  const handleToggleFoodAte = async (post: FoodPost) => {
    if (!user) {
      setToast('Entre na sua conta para registrar que já comeu este alimento.');
      setShowAuthModal(true);
      return;
    }

    const hasEaten = !post.hasEaten;
    const previousCount = post.ateCount ?? 0;
    const nextCount = Math.max(0, previousCount + (hasEaten ? 1 : -1));
    const mutationVersion = (foodAteMutationVersionsRef.current.get(post.id) ?? 0) + 1;
    foodAteMutationVersionsRef.current.set(post.id, mutationVersion);

    setPosts((previousPosts) =>
      previousPosts.map((item) =>
        item.id === post.id ? { ...item, hasEaten, ateCount: nextCount } : item
      )
    );

    try {
      const ateCount = await persistFoodAteLike(post.id, user.id, hasEaten);
      setPosts((previousPosts) =>
        previousPosts.map((item) =>
          item.id === post.id ? { ...item, hasEaten, ateCount } : item
        )
      );
    } catch (error) {
      setPosts((previousPosts) =>
        previousPosts.map((item) =>
          item.id === post.id
            ? { ...item, hasEaten: !hasEaten, ateCount: previousCount }
            : item
        )
      );
      setToast(
        error instanceof Error
          ? `Não foi possível registrar que já comeu: ${error.message}`
          : 'Não foi possível registrar que já comeu este alimento.'
      );
    }
  };

  const handleToggleCommentLike = async (comment: FoodComment) => {
    if (!user) {
      setToast('Entre na sua conta para marcar comentários como úteis.');
      setShowAuthModal(true);
      return;
    }

    const liked = !comment.isLiked;
    const newCount = liked ? comment.likesCount + 1 : Math.max(0, comment.likesCount - 1);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === comment.foodId
          ? {
              ...p,
              comments: p.comments.map((c) =>
                c.id === comment.id ? { ...c, isLiked: liked, likesCount: newCount } : c
              )
            }
          : p
      )
    );
    try {
      await persistCommentLike(comment.id, newCount, liked, user);
    } catch (error) {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === comment.foodId
            ? {
                ...p,
                comments: p.comments.map((item) =>
                  item.id === comment.id
                    ? { ...item, isLiked: comment.isLiked, likesCount: comment.likesCount }
                    : item
                )
              }
            : p
        )
      );
      setToast(
        error instanceof Error
          ? `Não foi possível salvar a marcação útil: ${error.message}`
          : 'Não foi possível salvar a marcação útil.'
      );
    }
  };

  const handleToggleDecisor = async (comment: FoodComment) => {
    if (!user) {
      setToast('Entre na sua conta para marcar um comentário como decisivo.');
      setShowAuthModal(true);
      return;
    }

    const marked = !comment.isMarkedDecisor;
    const newCount = marked ? comment.decisorCount + 1 : Math.max(0, comment.decisorCount - 1);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === comment.foodId
          ? {
              ...p,
              comments: p.comments.map((c) =>
                c.id === comment.id ? { ...c, isMarkedDecisor: marked, decisorCount: newCount } : c
              )
            }
          : p
      )
    );
    const authorName = (user?.user_metadata?.display_name as string) || 'Você';
    try {
      await persistCommentDecisor(comment.id, newCount, marked, user, authorName);
      if (marked) setToast('Marcado como decisivo! Ranking atualizado.');
    } catch (error) {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === comment.foodId
            ? {
                ...p,
                comments: p.comments.map((item) =>
                  item.id === comment.id
                    ? {
                        ...item,
                        isMarkedDecisor: comment.isMarkedDecisor,
                        decisorCount: comment.decisorCount
                      }
                    : item
                )
              }
            : p
        )
      );
      setToast(
        error instanceof Error
          ? `Não foi possível salvar a avaliação: ${error.message}`
          : 'Não foi possível salvar a avaliação.'
      );
    }
  };

  const submitComment = async (
    post: FoodPost,
    category: CommentCategory,
    rawText: string
  ): Promise<boolean> => {
    const text = rawText.trim();
    if (!text) return false;
    const authorName = (user?.user_metadata?.display_name as string) || 'Você';
    const remoteId = await insertRemoteComment(post.id, authorName, category, text, user);

    const newComment: FoodComment = {
      id: remoteId,
      foodId: post.id,
      category,
      authorName,
      authorHandle: authorName.toLowerCase().replace(/\s+/g, '.'),
      authorInitials: authorName.slice(0, 2).toUpperCase(),
      avatarBg: '#E53935',
      timeAgo: 'agora',
      text,
      likesCount: 0,
      isLiked: false,
      decisorCount: 0,
      isMarkedDecisor: false,
      isCurrentUser: true,
      decisorAvatars: [],
      replies: []
    };

    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id
          ? p.comments.some((comment) => comment.id === newComment.id)
            ? p
            : { ...p, totalCommentsCount: p.totalCommentsCount + 1, comments: [newComment, ...p.comments] }
          : p
      )
    );
    return true;
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommentSubmissionError(null);
    try {
      const submitted = await submitComment(activePost, selectedCategory, commentDraft);
      if (!submitted) return;
      setCommentDraft('');
      setCommentSubmissionError(null);
      setComposerState({ open: false, alreadyAte: false });
    } catch (error) {
      setCommentSubmissionError(
        error instanceof Error ? error.message : 'Não foi possível publicar o comentário.'
      );
    }
  };

  const handleOpenReply = (comment: FoodComment, initialDraft = '') => {
    if (!user) {
      setToast('Entre na sua conta para responder aos comentários.');
      setShowAuthModal(true);
      return;
    }
    setReplyTarget(comment);
    setReplyDraft(initialDraft);
    setReplySubmissionError(null);
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget || !replyDraft.trim()) return;
    setReplySubmissionError(null);
    const authorName = (user?.user_metadata?.display_name as string) || 'Você';
    const isPersistedComment = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      replyTarget.id
    );
    const draftText = replyDraft.trim();
    const text =
      isPersistedComment || draftText.toLowerCase().startsWith(`@${replyTarget.authorName.toLowerCase()}`)
        ? draftText
        : `@${replyTarget.authorName}: ${draftText}`;
    try {
      const replyId = await insertRemoteComment(
        replyTarget.foodId,
        authorName,
        replyTarget.category,
        text,
        user,
        isPersistedComment ? replyTarget.id : undefined
      );

      setPosts((prev) =>
        prev.map((p) =>
          p.id === replyTarget.foodId
            ? {
                ...p,
                totalCommentsCount: p.totalCommentsCount + 1,
                comments: p.comments.map((c) =>
                  c.id === replyTarget.id
                    ? {
                        ...c,
                        replies: c.replies.some((reply) => reply.id === replyId)
                          ? c.replies
                          : [
                            ...c.replies,
                            {
                            id: replyId,
                            commentId: c.id,
                            authorName,
                            text,
                            timeAgo: 'agora'
                          }
                          ]
                      }
                    : c
                )
              }
            : p
        )
      );
      setReplyTarget(null);
      setReplyDraft('');
      setReplySubmissionError(null);
    } catch (error) {
      setReplySubmissionError(
        error instanceof Error ? error.message : 'Não foi possível publicar a resposta.'
      );
    }
  };

  const handleDecide = async (post: FoodPost, decision: DecisionType) => {
    const previousEntry = personalLists.find((item) => item.foodId === post.id);
    const previousDecision = previousEntry?.decision;
    const entry: PersonalListItem = {
      foodId: post.id,
      foodName: post.name,
      decision,
      imageUrl: post.imageUrl,
      nutritionTags: post.nutritionTags,
      decidedAtLabel: 'Hoje'
    };
    const updated = [entry, ...personalLists.filter((x) => x.foodId !== post.id)];
    setPersonalLists(updated);
    localStorage.setItem('ea_lists', JSON.stringify(updated));
    if (previousDecision !== decision) {
      foodDecisionMutationVersionsRef.current.set(
        post.id,
        (foodDecisionMutationVersionsRef.current.get(post.id) ?? 0) + 1
      );
      setPosts((previousPosts) =>
        previousPosts.map((item) => {
          if (item.id !== post.id) return item;
          return {
            ...item,
            goodDecisionCount: Math.max(
              0,
              (item.goodDecisionCount ?? 0) + (decision === 'good' ? 1 : previousDecision === 'good' ? -1 : 0)
            ),
            badDecisionCount: Math.max(
              0,
              (item.badDecisionCount ?? 0) + (decision === 'bad' ? 1 : previousDecision === 'bad' ? -1 : 0)
            )
          };
        })
      );
    }

    try {
      await persistDecision(post, decision, user);
      setToast(decision === 'good' ? 'Adicionado à Lista Verde!' : 'Adicionado à Lista Vermelha!');
    } catch (error) {
      if (previousDecision !== decision) {
        foodDecisionMutationVersionsRef.current.set(
          post.id,
          (foodDecisionMutationVersionsRef.current.get(post.id) ?? 0) + 1
        );
        setPosts((previousPosts) =>
          previousPosts.map((item) => {
            if (item.id !== post.id) return item;
            return {
              ...item,
              goodDecisionCount: Math.max(
                0,
                (item.goodDecisionCount ?? 0) + (decision === 'good' ? -1 : previousDecision === 'good' ? 1 : 0)
              ),
              badDecisionCount: Math.max(
                0,
                (item.badDecisionCount ?? 0) + (decision === 'bad' ? -1 : previousDecision === 'bad' ? 1 : 0)
              )
            };
          })
        );
      }
      setPersonalLists((items) => {
        const reverted = previousEntry
          ? [previousEntry, ...items.filter((item) => item.foodId !== post.id)]
          : items.filter((item) => item.foodId !== post.id);
        localStorage.setItem('ea_lists', JSON.stringify(reverted));
        return reverted;
      });
      const message =
        error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
          ? error.message
          : 'Não foi possível salvar sua decisão.';
      setToast(
        `Não foi possível salvar sua decisão: ${message}`
      );
    }
  };

  const loadSimilarCommunityPhotos = async (post: FoodPost, retry = false) => {
    if (
      !post.isCommunityPost ||
      (!retry && (post.similarityStatus === 'loading' || post.similarityStatus === 'loaded')) ||
      similarityRequestsRef.current.has(post.id)
    ) {
      return;
    }

    similarityRequestsRef.current.add(post.id);
    setPosts((prev) =>
      prev.map((item) =>
        item.id === post.id
          ? { ...item, similarityStatus: 'loading', similarityError: undefined }
          : item
      )
    );

    try {
      const [candidates] = await Promise.all([
        fetchRemoteFoodPosts(50),
        loadFoodDataForPost(post)
      ]);
      const rankedMatches = await findSimilarCommunityFoodPostsWeb(post, candidates);
      const matchedPosts = await Promise.all(
        rankedMatches.map(async ({ post: match }) => {
          const comments = await fetchCommentsForFood(match.id, user?.id);
          return { ...match, comments: comments.length ? comments : match.comments };
        })
      );
      const communityPhotos: SimilarPhoto[] = rankedMatches.map(({ post: match }) => ({
        id: `community_match_${match.id}`,
        postId: match.id,
        label: `${match.name} · ${match.authorName}`,
        imageUrl: match.imageUrl,
        isSelected: false
      }));

      setPosts((prev) => {
        const next = [...prev];
        for (const match of matchedPosts) {
          const existingIndex = next.findIndex((item) => item.id === match.id);
          if (existingIndex === -1) {
            next.push(match);
          } else if (!next[existingIndex].isCommunityPost) {
            next[existingIndex] = match;
          } else {
            next[existingIndex] = { ...next[existingIndex], ...match };
          }
        }

        return next.map((item) => {
          if (item.id !== post.id) return item;
          const photos = new Map<string, SimilarPhoto>();
          for (const photo of [...item.similarPhotos.filter((entry) => !entry.postId), ...communityPhotos]) {
            const key = photo.postId
              ? `post:${photo.postId}`
              : photo.foodDataMatchKey
                ? `api:${photo.foodDataMatchKey}`
                : `image:${photo.imageUrl}`;
            if (!photos.has(key)) photos.set(key, photo);
          }
          return {
            ...item,
            similarityStatus: 'loaded',
            similarityError: undefined,
            similarPhotos: Array.from(photos.values())
          };
        });
      });
    } catch (error) {
      setPosts((prev) =>
        prev.map((item) =>
          item.id === post.id
            ? {
                ...item,
                similarityStatus: 'error',
                similarityError:
                  error instanceof Error ? error.message : 'Não foi possível buscar posts semelhantes.'
              }
            : item
        )
      );
    } finally {
      similarityRequestsRef.current.delete(post.id);
    }
  };

  useEffect(() => {
    if (activePost?.isCommunityPost) {
      void loadSimilarCommunityPhotos(activePost);
    }
  }, [activePost?.id]);

  const loadFoodDataForPost = (
    post: FoodPost,
    retry = false
  ): Promise<ExternalFoodRecord[] | null> => {
    const pendingRequest = foodDataRequestsRef.current.get(post.id);
    if (pendingRequest) return pendingRequest;
    if (!retry && post.foodDataStatus === 'loading') return Promise.resolve(null);
    if (!retry && post.foodDataStatus === 'loaded') {
      return Promise.resolve(post.foodDataMatches || []);
    }

    const request = (async (): Promise<ExternalFoodRecord[] | null> => {
      setPosts((prev) =>
        prev.map((item) =>
          item.id === post.id
            ? { ...item, foodDataStatus: 'loading', foodDataError: undefined }
            : item
        )
      );

      try {
        const matches = await searchFoodDatabasesWeb(post.detectedName || post.name);
        const databasePhotos = matches
          .slice(0, 10)
          .map((match) => ({
            id: `food_data_${match.source}_${match.externalId}`,
            label: `${match.name} · ${match.source}`,
            imageUrl: match.imageUrl || '',
            isSelected: false,
            foodDataMatchKey: `${match.source}:${match.externalId}`
          }));

        setPosts((prev) =>
          prev.map((item) =>
            item.id === post.id
              ? {
                  ...item,
                  foodDataMatches: matches,
                  foodDataStatus: 'loaded',
                  foodDataError: undefined,
                  similarPhotos: [
                    ...item.similarPhotos,
                    ...databasePhotos.filter(
                      (photo) =>
                        !item.similarPhotos.some(
                          (existing) =>
                            existing.foodDataMatchKey === photo.foodDataMatchKey ||
                            (photo.imageUrl && existing.imageUrl === photo.imageUrl)
                        )
                    )
                  ]
                }
              : item
          )
        );
        return matches;
      } catch (error) {
        setPosts((prev) =>
          prev.map((item) =>
            item.id === post.id
              ? {
                  ...item,
                  foodDataStatus: 'error',
                  foodDataError:
                    error instanceof Error ? error.message : 'Não foi possível consultar os alimentos.'
                }
              : item
          )
        );
        return null;
      } finally {
        foodDataRequestsRef.current.delete(post.id);
      }
    })();

    foodDataRequestsRef.current.set(post.id, request);
    return request;
  };

  const handlePhotoFile = async (file: File) => {
    const creditResult = await consumeAiAction();
    if (!creditResult.ok) return;
    setShutterFlash(true);
    setTimeout(() => setShutterFlash(false), 260);
    const localUrl = URL.createObjectURL(file);

    let vision: Awaited<ReturnType<typeof analyzeFoodImageWeb>> | null = null;
    let analysisError: string | null = null;
    try {
      vision = await analyzeFoodImageWeb(file);
    } catch (err) {
      analysisError = err instanceof Error ? err.message : 'Não foi possível analisar a foto.';
    }

    const authorName = (user?.user_metadata?.display_name as string) || 'Você';
    const newPost: FoodPost = {
      id: `scan_${crypto.randomUUID()}`,
      communityPostId: crypto.randomUUID(),
      name: vision?.foodName || 'Foto enviada',
      description: vision?.description || 'Foto enviada; a análise do alimento não foi concluída.',
      detectedName: vision?.foodName,
      analysisDescription: vision?.description,
      analysisLabels: vision?.analysisLabels || [],
      authorName,
      authorHandle: `@${authorName.toLowerCase().replace(/\s+/g, '.')}`,
      authorId: user?.id,
      authorAvatarUrl: user?.user_metadata?.avatar_url as string | undefined,
      postedTimeAgo: 'agora',
      imageUrl: localUrl,
      nutritionTags: vision?.nutritionTags || [],
      ingredients: vision?.ingredients || [],
      likesCount: 0,
      isLiked: false,
      totalCommentsCount: 0,
      similarPhotos: localUrl
        ? [{ id: `sim_${crypto.randomUUID()}`, label: vision?.foodName || 'Foto enviada', imageUrl: localUrl, isSelected: true }]
        : [],
      comments: []
    };

    setPostComposerDraft({ post: newPost, imageFile: file, fallbackImageUrl: '' });
    if (analysisError) setToast(`A análise não foi concluída: ${analysisError}. Você ainda pode descrever o alimento.`);
  };

  const handleSelectExternal = async (rec: ExternalFoodRecord, imageFile?: File) => {
    const localImageUrl = imageFile ? URL.createObjectURL(imageFile) : '';
    const imageUrl = localImageUrl || rec.imageUrl || '';

    const authorName = (user?.user_metadata?.display_name as string) || 'Você';
    const newPost: FoodPost = {
      id: `api_${crypto.randomUUID()}`,
      communityPostId: crypto.randomUUID(),
      name: rec.name,
      description: `${rec.brand ? `${rec.brand} · ` : ''}${rec.source}`,
      detectedName: rec.name,
      authorName,
      authorHandle: `@${authorName.toLowerCase().replace(/\s+/g, '.')}`,
      authorId: user?.id,
      authorAvatarUrl: user?.user_metadata?.avatar_url as string | undefined,
      postedTimeAgo: 'agora',
      imageUrl,
      nutritionTags: [...new Set([rec.source, ...rec.nutritionTags])],
      ingredients: rec.ingredients.length ? rec.ingredients : ['Consulte o rótulo'],
      caloriesKcal: rec.caloriesPer100g,
      sodiumMg: rec.sodiumMgPer100g,
      likesCount: 0,
      isLiked: false,
      totalCommentsCount: 0,
      similarPhotos: imageUrl
        ? [{ id: `ext_s_${crypto.randomUUID()}`, label: rec.name, imageUrl, isSelected: true }]
        : [],
      comments: [],
      foodDataMatches: [rec],
      foodDataStatus: 'loaded'
    };

    setPostComposerDraft({
      post: newPost,
      imageFile,
      fallbackImageUrl: imageFile ? rec.imageUrl || '' : imageUrl
    });
  };

  const handleAnalyzeExternalRecipe = (record: ExternalFoodRecord) => {
    const foodPost: FoodPost = {
      id: `api_analysis_${crypto.randomUUID()}`,
      name: record.name,
      description: `Cadastro consultado em ${record.source}.`,
      authorName: record.source,
      authorHandle: '@base-de-alimentos',
      postedTimeAgo: 'agora',
      imageUrl: record.imageUrl || '',
      nutritionTags: record.nutritionTags,
      ingredients: record.ingredients,
      caloriesKcal: record.caloriesPer100g,
      sodiumMg: record.sodiumMgPer100g,
      likesCount: 0,
      isLiked: false,
      totalCommentsCount: 0,
      similarPhotos: [],
      comments: [],
      foodDataMatches: [record],
      foodDataStatus: 'loaded'
    };

    setChatMessages([]);
    setChatFoodPostId(null);
    setChatFoodPostOverride(foodPost);
    setChatInitialTab('chat');
    setAutoResearchOnChatOpen(false);
    setAutoDownloadReportRequestId(0);
    setChatInitialPrompt(
      `Analise a receita ou alimento "${record.name}" com base nos ingredientes informados pelo cadastro ${record.source}: ${record.ingredients.join(', ') || 'a fonte não informou ingredientes'}. Explique os ingredientes disponíveis e os dados nutricionais sem inventar quantidades, preparo ou ingredientes ausentes; diferencie os dados confirmados de qualquer hipótese.`
    );
    setShowChatAiModal(true);
  };

  const publishPostDraft = async (title: string, description: string) => {
    if (!postComposerDraft) return;
    setIsPublishingPost(true);
    try {
      const { post, imageFile, fallbackImageUrl } = postComposerDraft;
      let persistentImageUrl = imageFile ? fallbackImageUrl : post.imageUrl;
      let imageUploadWarning: string | null = null;
      if (imageFile && user) {
        try {
          persistentImageUrl = await uploadFoodScanImage(imageFile);
        } catch (error) {
          persistentImageUrl = fallbackImageUrl;
          imageUploadWarning =
            error instanceof Error ? error.message : 'Não foi possível enviar a imagem para a comunidade.';
        }
      } else if (imageFile && !user) {
        persistentImageUrl = '';
      }

      const postToPublish: FoodPost = {
        ...post,
        createdAt: new Date().toISOString(),
        communityPostId: post.communityPostId || crypto.randomUUID(),
        name: title,
        description,
        userTitle: title,
        userDescription: description,
        imageUrl: user ? persistentImageUrl : post.imageUrl,
        similarPhotos: persistentImageUrl
          ? [{ id: `sim_${crypto.randomUUID()}`, label: title, imageUrl: persistentImageUrl, isSelected: true }]
          : [],
        isCommunityPost: Boolean(user)
      };

      if (user) {
        await saveFoodScanPost(postToPublish, user);
        void loadFoodCalendar(user.id);
      }
      setPosts((current) => [postToPublish, ...current]);
      setPostComposerDraft(null);
      setActiveIndex(0);
      scrollToPost(0);
      void loadFoodDataForPost(postToPublish);

      if (user) {
        if (persistentImageUrl) void loadSimilarCommunityPhotos(postToPublish);
        setToast(
          imageUploadWarning
            ? `Post salvo sem a foto enviada: ${imageUploadWarning}`
            : `Post de ${title} salvo na comunidade.`
        );
      } else {
        setToast('Post exibido nesta sessão. Entre na sua conta para salvá-lo permanentemente.');
      }

      if (post.imageUrl.startsWith('blob:')) URL.revokeObjectURL(post.imageUrl);
    } finally {
      setIsPublishingPost(false);
    }
  };

  const cancelPostDraft = () => {
    if (postComposerDraft?.post.imageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(postComposerDraft.post.imageUrl);
    }
    setPostComposerDraft(null);
  };

  const handleDeletePost = async (post: FoodPost) => {
    if (!user || post.authorId !== user.id || !post.communityPostId) return;
    if (!window.confirm(`Excluir o post "${post.name}"? Esta ação não pode ser desfeita.`)) return;

    try {
      const imageCleanupWarning = await deleteFoodScanPost(post.communityPostId);
      setPosts((current) => current.filter((item) => item.communityPostId !== post.communityPostId));
      setCalendarEntries((current) =>
        current.filter((entry) => entry.id !== post.communityPostId)
      );
      setActiveIndex((index) => Math.min(index, Math.max(0, posts.length - 2)));
      setToast(
        imageCleanupWarning
          ? `Post excluído, mas não foi possível remover a imagem: ${imageCleanupWarning}`
          : 'Post excluído.'
      );
    } catch (error) {
      setToast(error instanceof Error ? `Não foi possível excluir o post: ${error.message}` : 'Não foi possível excluir o post.');
    }
  };

  const timeNowHHmm = () =>
    new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const buildFoodCalendarContext = (): string => {
    if (!user) return 'Calendário alimentar: não há histórico pessoal disponível nesta sessão.';
    if (calendarLoading) return 'Calendário alimentar: o histórico pessoal ainda está carregando; não presuma que não existam posts.';
    if (calendarError) return 'Calendário alimentar: não foi possível carregar o histórico pessoal.';
    if (!calendarEntries.length) return 'Calendário alimentar: nenhum post pessoal registrado.';

    const recentEntries = [...calendarEntries]
      .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
      .slice(0, 30);
    return [
      'Histórico pessoal de publicações (horários no fuso local; até 30 posts recentes):',
      ...recentEntries.map((entry) => {
        const nutrients = [
          entry.caloriesKcal !== undefined ? `${Math.round(entry.caloriesKcal)} kcal` : null,
          entry.proteinG !== undefined ? `${entry.proteinG.toFixed(1)} g proteína` : null,
          entry.carbohydratesG !== undefined ? `${entry.carbohydratesG.toFixed(1)} g carboidratos` : null,
          entry.fatG !== undefined ? `${entry.fatG.toFixed(1)} g gorduras` : null
        ].filter(Boolean);
        const timestamp = new Date(entry.createdAt).toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        });
        return `- ${timestamp}: ${entry.title}${nutrients.length ? ` (${nutrients.join(', ')}; dados do post, possivelmente estimados ou por 100 g)` : ''}.`;
      }),
      'Esses registros indicam publicações, não confirmam consumo, quantidade ingerida ou horário de uma refeição. Valores nutricionais podem ser estimativas ou estar expressos por 100 g; não some como ingestão diária. Não infira ingestão nem padrões de saúde a partir deles.'
    ].join('\n');
  };

  const askFoodChat = async (
    targetFood: FoodPost,
    question: string,
    factsContext: string,
    imageInput?: File | string | null,
    conversationHistory: { role: 'user' | 'assistant'; content: string }[] = []
  ): Promise<ChatMessage> => {
    const completeFactsContext = [factsContext, buildFoodCalendarContext()]
      .filter(Boolean)
      .join('\n\n');
    const creditResult = await consumeAiAction();
    if (!creditResult.ok) {
      throw new Error(creditResult.message);
    }
    const response = await chatNutritionWeb(
      question,
      targetFood.name,
      targetFood.ingredients,
      imageInput,
      completeFactsContext,
      conversationHistory
    );
    return {
      id: `food_ai_${Date.now()}`,
      isFromUser: false,
      text: response.introText,
      possibleCauses: response.possibleCauses,
      recommendations: response.recommendations,
      timestampLabel: timeNowHHmm()
    };
  };

  const buildChatFoodFactsContext = (targetFood: FoodPost): string => {
    const matches = targetFood.foodDataMatches || [];
    if (!matches.length) {
      return [
        `Alimento em foco: ${targetFood.name}.`,
        `Ingredientes do post, ainda não confirmados pela API: ${targetFood.ingredients.join(', ') || 'não informados'}.`,
        'Valores nutricionais verificados: não disponíveis. Não estime peso, porção, ingredientes ou nutrientes ausentes.'
      ].join('\n');
    }

    const selectedMatchKey = targetFood.similarPhotos.find((photo) => photo.isSelected)?.foodDataMatchKey;
    const selectedMatch = matches.find(
      (match) => `${match.source}:${match.externalId}` === selectedMatchKey
    );
    const records = selectedMatch ? [selectedMatch] : matches.slice(0, 3);

    return [
      'Registros nutricionais encontrados; cada registro pode representar variedade ou preparo diferente:',
      ...records.map((match, index) => [
        `Registro ${index + 1}: ${match.name}.`,
        `Fonte: ${match.source}.`,
        `Por 100 g — energia: ${match.caloriesPer100g ?? 'não informada'} kcal; proteína: ${match.proteinGPer100g ?? 'não informada'} g; carboidratos: ${match.carbohydratesGPer100g ?? 'não informados'} g; gorduras: ${match.fatGPer100g ?? 'não informadas'} g; sódio: ${match.sodiumMgPer100g ?? 'não informado'} mg.`
      ].join(' ')),
      'Não trate variedades diferentes como equivalentes. Preserve os valores e a fonte; não estime valores ausentes nem faça diagnóstico.'
    ].join('\n');
  };

  const sendChatMessage = async (
    text: string,
    imageInput?: File | string | null,
    targetFood: FoodPost | null = activePost
  ): Promise<boolean> => {
    const promptText = text.trim() || 'Analise esta foto de alimento e seus possíveis riscos.';
    const previewUrl =
      imageInput instanceof File ? URL.createObjectURL(imageInput) : imageInput || undefined;
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      isFromUser: true,
      text: promptText,
      imageUrl: previewUrl,
      timestampLabel: timeNowHHmm()
    };
    setIsChatThinking(true);
    let userMessageAdded = false;
    let factsContext = '';
    let hasApiRecords = false;
    try {
      const explicitSearch = /\b(pesquise|pesquisar|pesquisa|busque|buscar|procure|encontre|consulte|compare)\b/i.test(
        promptText
      );
      const apiQuery = promptText
        .replace(/^\s*(?:por favor[, ]*)?(?:pesquise|pesquisar|pesquisa|busque|buscar|procure|encontre|consulte|compare)\s*/i, '')
        .trim() || promptText;
      let contextFood = targetFood;
      let responseFoodName = targetFood?.name || promptText;
      let responseIngredients = targetFood?.ingredients || [];
      let imageForAnalysis = imageInput ?? targetFood?.imageUrl ?? null;

      if (explicitSearch || !targetFood) {
        const matches = await searchFoodDatabasesWeb(apiQuery);
        hasApiRecords = matches.length > 0;
        factsContext = matches.length
          ? [
              'Registros nutricionais encontrados nas APIs; cada registro pode representar variedade ou preparo diferente:',
              ...matches.slice(0, 5).map((match, index) => [
                `Registro ${index + 1}: ${match.name}.`,
                `Fonte: ${match.source}.`,
                `Marca: ${match.brand}.`,
                `Por 100 g — energia: ${match.caloriesPer100g ?? 'não informada'} kcal; proteína: ${match.proteinGPer100g ?? 'não informada'} g; carboidratos: ${match.carbohydratesGPer100g ?? 'não informados'} g; gorduras: ${match.fatGPer100g ?? 'não informadas'} g; sódio: ${match.sodiumMgPer100g ?? 'não informado'} mg.`,
                `Ingredientes: ${match.ingredients.join(', ') || 'não informados'}.`
              ].join(' ')),
              'Não trate variedades diferentes como equivalentes. Preserve as fontes e não estime valores ausentes.'
            ].join('\n')
          : `Nenhum registro nutricional verificado foi encontrado nas APIs para "${apiQuery}". Não invente valores e informe essa limitação.`;

        if (matches.length) {
          responseFoodName = matches[0].name;
          responseIngredients = matches[0].ingredients;
        }
        if (explicitSearch) {
          contextFood = null;
          imageForAnalysis = imageInput ?? null;
        }
      } else {
        let matches = targetFood.foodDataMatches || [];
        if (!matches.length && targetFood.foodDataStatus !== 'loaded') {
          matches = (await loadFoodDataForPost(targetFood)) || [];
        }
        hasApiRecords = matches.length > 0;
        contextFood =
          matches.length > 0
            ? { ...targetFood, foodDataMatches: matches, foodDataStatus: 'loaded' }
            : targetFood;
        factsContext = buildChatFoodFactsContext(contextFood);
      }

      factsContext = [factsContext, buildFoodCalendarContext()].filter(Boolean).join('\n\n');
      const creditResult = await consumeAiAction();
      if (!creditResult.ok) {
        if (!hasApiRecords) return false;
        const apiFallback = [
          `Não consegui concluir a resposta com IA. ${creditResult.message}`,
          'Como alternativa, estes são os dados retornados pela API; eles não substituem uma avaliação nutricional individual:',
          factsContext
        ].join('\n\n');
        setChatMessages((prev) => [
          ...prev,
          userMsg,
          {
            id: `api_fallback_${Date.now()}`,
            isFromUser: false,
            text: apiFallback,
            timestampLabel: timeNowHHmm()
          }
        ]);
        userMessageAdded = true;
        return true;
      }

      setChatMessages((prev) => [...prev, userMsg]);
      userMessageAdded = true;
      const res = await chatNutritionWeb(
        promptText,
        responseFoodName,
        responseIngredients,
        imageForAnalysis,
        factsContext,
        chatMessages.slice(-10).map((message) => ({
          role: message.isFromUser ? 'user' : 'assistant',
          content: message.text || (message.imageUrl ? '[Imagem de alimento enviada anteriormente]' : '')
        }))
      );
      setChatMessages((prev) => [
        ...prev,
        {
          id: `ai_${Date.now()}`,
          isFromUser: false,
          text: res.introText,
          possibleCauses: res.possibleCauses,
          recommendations: res.recommendations,
          timestampLabel: timeNowHHmm()
        }
      ]);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao consultar a Nutrita.';
      const apiFallback = hasApiRecords
        ? `\n\nDados da API disponíveis como alternativa (sem análise da IA):\n${factsContext}`
        : '';
      setChatMessages((prev) => [
        ...prev,
        ...(!userMessageAdded ? [userMsg] : []),
        {
          id: `ai_err_${Date.now()}`,
          isFromUser: false,
          text: `${errorMessage}${apiFallback}`,
          timestampLabel: timeNowHHmm()
        }
      ]);
    } finally {
      setIsChatThinking(false);
    }
    return true;
  };

  const handleAnalyzeCommentInChat = (comment: FoodComment) => {
    setShowCommentsModal(false);
    openFoodChatModal(activePost, false);
    sendChatMessage(
      `Analise este comentário de ${comment.authorName} sobre ${activePost.name}: "${comment.text}"`
    );
  };

  const handleAnalyzePostImageInChat = (post: FoodPost) => {
    openFoodChatModal(post, false);
    sendChatMessage(
      `Descreva objetivamente o que aparece na imagem de ${post.name} (aparência, camadas, preparo e ingredientes visíveis). Separe observações visuais de ingredientes que não podem ser confirmados e explique os pontos de atenção sem inventar calorias, peso ou composição.`,
      post.imageUrl,
      post
    );
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 sm:p-4">
      <div className="relative flex h-screen w-full max-w-[440px] flex-col overflow-hidden bg-white shadow-2xl sm:h-[92vh] sm:rounded-3xl sm:border sm:border-gray-200">
        {/* Top App Bar */}
        <header className="relative z-20 flex h-[56px] shrink-0 items-center justify-between border-b border-gray-100 bg-white px-3">
          <button
            onClick={() => setShowScannerModal(true)}
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-gray-100"
            aria-label="Abrir câmera ao vivo"
          >
            <ArrowLeft className="h-5 w-5 text-gray-900" />
          </button>

          <h1 className="font-display text-lg font-bold text-gray-900">Escanear Alimento</h1>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setPaymentError(null);
                setShowCreditsModal(true);
              }}
              className="flex h-8 items-center gap-1 rounded-full bg-green-50 px-2 text-[10px] font-bold text-green-800 hover:bg-green-100"
              aria-label={`Saldo de créditos: ${credits}. Abrir depósito de créditos`}
              title="Adicionar créditos"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>{credits}</span>
            </button>
            <button
              onClick={() => setShowScannerModal(true)}
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-gray-100"
              aria-label="Escanear foto"
            >
              <Camera className="h-5 w-5 text-gray-900" />
            </button>
            <div className="relative">
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-gray-100"
                aria-label="Menu"
              >
                <MoreHorizontal className="h-5 w-5 text-gray-900" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-1 w-60 rounded-2xl border border-gray-200 bg-white py-1.5 shadow-xl z-40">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setShowScannerModal(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold hover:bg-gray-50"
                  >
                    <Camera className="h-4 w-4" /> Escanear / Enviar Foto
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      openGeneralChatModal();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold hover:bg-gray-50"
                  >
                    <Sparkles className="h-4 w-4 text-green-700" /> Chat com Nutrita
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setPaymentError(null);
                      setShowCreditsModal(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold hover:bg-gray-50"
                  >
                    <Wallet className="h-4 w-4 text-green-700" /> Créditos · {credits}
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={fitnessMode}
                    onClick={() => {
                      setMenuOpen(false);
                      if (!user) {
                        setShowAuthModal(true);
                        setToast('Entre na sua conta para ativar o Modo Fitness.');
                        return;
                      }
                      const nextMode = !fitnessMode;
                      setFitnessMode(nextMode);
                      localStorage.setItem(`ea_fitness_mode_${user.id}`, String(nextMode));
                      setToast(nextMode ? 'Modo Fitness ativado nos seus posts.' : 'Modo Fitness desativado.');
                    }}
                    className={`flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold hover:bg-gray-50 ${
                      fitnessMode ? 'text-green-800' : 'text-gray-700'
                    }`}
                    title="Mostra macros e informações de treino somente nos seus posts"
                  >
                    <Dumbbell className={`h-4 w-4 ${fitnessMode ? 'text-green-700' : 'text-gray-500'}`} />
                    <span className="flex-1">Modo Fitness</span>
                    <span className={`rounded-full px-2 py-0.5 text-[9px] ${
                      fitnessMode ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'
                    }`}>
                      {fitnessMode ? 'Ativo' : 'Desativado'}
                    </span>
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setShowDbModal(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold hover:bg-gray-50"
                  >
                    <Search className="h-4 w-4" /> Open Food Facts / USDA
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setShowListsModal(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold hover:bg-gray-50"
                  >
                    <Bookmark className="h-4 w-4" /> Minhas Listas (Verde/Vermelha)
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      toggleMusic();
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold hover:bg-gray-50"
                  >
                    <Music className="h-4 w-4" /> {musicOn ? 'Pausar música clássica' : 'Música clássica leve'}
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setShowAuthModal(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold hover:bg-gray-50"
                  >
                    <UserIcon className="h-4 w-4" /> {user ? `Conta (${user.email})` : 'Entrar / Criar Conta'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Toast / 30s Reward */}
        {toast && (
          <div className="pointer-events-none absolute top-16 left-1/2 z-40 -translate-x-1/2 rounded-full bg-gray-900/90 px-4 py-2 text-xs font-semibold text-white shadow-lg flex items-center gap-1.5 whitespace-nowrap">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span>{toast}</span>
          </div>
        )}

        {/* TikTok-style Vertical Scroll-Snap Feed */}
        <div
          ref={feedRef}
          onScroll={handleFeedScroll}
          className="tiktok-snap-container flex-1"
        >
          {posts.map((post, idx) => (
            <FeedPostCard
              key={post.id}
              post={post}
              isFitnessMode={Boolean(fitnessMode && user && post.authorId === user.id)}
              isEstimatingFitnessNutrition={estimatingFitnessPostId === post.id}
              onRequestFitnessEstimate={(foodPost) => setFitnessEstimatePostId(foodPost.id)}
              postIndex={idx}
              totalPosts={posts.length}
              isActivePost={idx === activeIndex}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              onTogglePostLike={handleTogglePostLike}
              onDeletePost={(foodPost) => void handleDeletePost(foodPost)}
              onToggleFoodAte={handleToggleFoodAte}
              onToggleLike={handleToggleCommentLike}
              onToggleDecisor={handleToggleDecisor}
              onOpenCommentsModal={() => setShowCommentsModal(true)}
              onLoadFoodData={(foodPost, retry) => void loadFoodDataForPost(foodPost, retry)}
              onOpenFoodChat={openFoodChatModal}
              onOpenCommentComposer={(alreadyAte) => setComposerState({ open: true, alreadyAte })}
              onSubmitInlineComment={submitComment}
              onAskFoodChat={askFoodChat}
              onOpenReply={handleOpenReply}
              onReplyToReply={(comment, reply) => handleOpenReply(comment, `@${reply.authorName} `)}
              onShareComment={(c) => {
                navigator.clipboard?.writeText(`${post.name} — ${c.authorName}: "${c.text}"`);
                setToast('Comentário copiado para compartilhar!');
              }}
              onAnalyzeComment={handleAnalyzeCommentInChat}
              onAnalyzePostImage={handleAnalyzePostImageInChat}
              onGenerateFoodReport={openFoodReportModal}
              onSelectSimilarPhoto={(sp: SimilarPhoto, openChat) => {
                if (sp.postId) {
                  const matchIndex = posts.findIndex((p) => p.id === sp.postId);
                  if (matchIndex >= 0) {
                    if (openChat) {
                      chatNavigationRequestCounter.current += 1;
                      setChatNavigationRequest({
                        postId: sp.postId,
                        requestId: chatNavigationRequestCounter.current
                      });
                    }
                    scrollToPost(matchIndex);
                  }
                  return;
                }
                setPosts((prev) =>
                  prev.map((p) =>
                    p.id === post.id
                      ? {
                          ...p,
                          imageUrl: sp.imageUrl || p.imageUrl,
                          similarPhotos: p.similarPhotos.map((x) => ({ ...x, isSelected: x.id === sp.id }))
                        }
                      : p
                  )
                );
              }}
              onRetrySimilarPhotos={(foodPost) => void loadSimilarCommunityPhotos(foodPost, true)}
              chatNavigationRequest={chatNavigationRequest}
              onOpenScanner={() => setShowScannerModal(true)}
              onDecide={handleDecide}
              currentDecision={personalLists.find((item) => item.foodId === post.id)?.decision}
              elapsedSeconds={idx === activeIndex ? elapsedSeconds : 0}
              rewardEarned={idx === activeIndex && rewardEarned}
              questionText={currentQuestion.question}
              questionAnswer={answers[currentQuestion.key]}
              onOpenQuestion={() => setShowQuestionDialog(true)}
              onPreviousPost={() => scrollToPost((idx - 1 + posts.length) % posts.length)}
              onNextPost={() => scrollToPost((idx + 1) % posts.length)}
            />
          ))}
        </div>

        {/* Prominent Bottom Camera CTA + Quick Navigation Bar */}
        <nav className="z-20 flex shrink-0 items-center justify-around border-t border-gray-200 bg-white px-2 py-2">
          <button
            onClick={() => setShowDbModal(true)}
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-600 hover:text-gray-900"
          >
            <Search className="h-5 w-5" />
            <span>Explorar</span>
          </button>
          <button
            onClick={() => setShowListsModal(true)}
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-600 hover:text-gray-900"
          >
            <Bookmark className="h-5 w-5" />
            <span>Listas</span>
          </button>
          <button
            onClick={() => setShowCalendarModal(true)}
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-600 hover:text-gray-900"
            aria-label="Abrir calendário de posts"
          >
            <CalendarDays className="h-5 w-5" />
            <span>Calendário</span>
          </button>
          <button
            onClick={() => setShowScannerModal(true)}
            className="flex items-center gap-1.5 rounded-full bg-green-700 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-green-800"
            aria-label="Abrir câmera ao vivo"
          >
            <Camera className="h-4 w-4" />
            <span>Câmera</span>
          </button>
          <button
            onClick={openGeneralChatModal}
            className="flex flex-col items-center gap-0.5 text-[11px] font-bold text-green-700 hover:text-green-900"
          >
            <MessageCircle className="h-5 w-5" />
            <span>Chat IA</span>
          </button>
          <button
            onClick={() => setShowAuthModal(true)}
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-600 hover:text-gray-900"
          >
            <UserIcon className="h-5 w-5" />
            <span>Perfil</span>
          </button>
        </nav>

        {/* Shutter flash overlay */}
        {shutterFlash && <div className="pointer-events-none fixed inset-0 z-50 bg-white/90" />}
      </div>

      {/* Comments Modal matching image_fdc2a96a.png */}
      {showCommentsModal && (
        <CommentsModal
          post={activePost}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          onToggleLike={handleToggleCommentLike}
          onToggleDecisor={handleToggleDecisor}
          onOpenReply={handleOpenReply}
          onReplyToReply={(parent, reply) => handleOpenReply(parent, `@${reply.authorName} `)}
          onShareComment={(c) => {
            navigator.clipboard?.writeText(`${activePost.name} — ${c.authorName}: "${c.text}"`);
            setToast('Comentário copiado!');
          }}
          onAnalyzeComment={handleAnalyzeCommentInChat}
          onNavigateTab={(tab) => {
            if (tab === 'lists') setShowListsModal(true);
            if (tab === 'profile') setShowAuthModal(true);
          }}
          onReport={() => {
            setShowCommentsModal(false);
            setToast('Denúncia registrada para revisão.');
          }}
          onClose={() => setShowCommentsModal(false)}
        />
      )}

      {showCalendarModal && (
        <CalendarModal
          entries={calendarEntries}
          isAuthenticated={Boolean(user)}
          isLoading={calendarLoading}
          error={calendarError}
          onRetry={() => {
            if (user) void loadFoodCalendar(user.id);
          }}
          onOpenAuth={() => {
            setShowCalendarModal(false);
            setShowAuthModal(true);
          }}
          onClose={() => setShowCalendarModal(false)}
        />
      )}

      {showChatAiModal && (
        <ChatAiModal
          messages={chatMessages}
          isThinking={isChatThinking}
          foodPost={chatFoodPost}
          initialTab={chatInitialTab}
          initialPrompt={chatInitialPrompt}
          onAskFoodChat={askFoodChat}
          onLoadFoodData={loadFoodDataForPost}
          onRemoveFoodContext={() => {
            setChatFoodPostId(null);
            setChatFoodPostOverride(null);
          }}
          autoResearchOnOpen={autoResearchOnChatOpen}
          autoDownloadReportRequestId={autoDownloadReportRequestId}
          onSendMessage={(text, file, foodPost) => sendChatMessage(text, file, foodPost)}
          onNavigateTab={(tab) => {
            if (tab === 'explore') setShowDbModal(true);
            if (tab === 'meals') setShowListsModal(true);
            if (tab === 'profile') setShowAuthModal(true);
          }}
          onClose={() => {
            setShowChatAiModal(false);
            setChatFoodPostId(null);
            setChatFoodPostOverride(null);
            setChatInitialPrompt(null);
            setChatInitialTab('chat');
            setAutoDownloadReportRequestId(0);
          }}
        />
      )}

      {showAuthModal && (
        <AuthModal
          user={user}
          points={points}
          onUserUpdated={handleUserUpdated}
          onClose={() => setShowAuthModal(false)}
          onStatus={setToast}
        />
      )}

      {showCreditsModal && (
        <CreditsDepositModal
          credits={credits}
          user={user}
          packages={creditPackages}
          transactions={transactions}
          pixPayment={pixPayment}
          isGeneratingPix={isGeneratingPix}
          isCheckingStatus={isCheckingPixStatus}
          errorMessage={paymentError}
          historyError={paymentHistoryError}
          onGeneratePix={handleGeneratePix}
          onCheckStatus={(transactionId) => void handleCheckPixStatus(transactionId)}
          onClearPixPayment={() => {
            setPixPayment(null);
            setPaymentError(null);
            setPaymentHistoryError(null);
          }}
          onOpenAuth={() => {
            setShowCreditsModal(false);
            setShowAuthModal(true);
          }}
          onClose={() => setShowCreditsModal(false)}
        />
      )}

      {showScannerModal && (
        <ScannerModal
          onFileSelected={handlePhotoFile}
          onOpenHistory={() => setShowListsModal(true)}
          onOpenProfile={() => setShowAuthModal(true)}
          onOpenFoodDb={() => setShowDbModal(true)}
          onBarcodeDetected={handleBarcodeDetected}
          onOpenNutritionChat={() => openFoodChatModal(activePost, true, 'ingredients')}
          onOpenChatAi={openGeneralChatModal}
          onClose={() => setShowScannerModal(false)}
        />
      )}

      {showListsModal && (
        <PersonalListsModal items={personalLists} onClose={() => setShowListsModal(false)} />
      )}

      {showDbModal && (
        <FoodDbSearchModal
          onSelectRecord={handleSelectExternal}
          onAnalyzeRecipe={handleAnalyzeExternalRecipe}
          initialBarcode={pendingBarcode}
          onClose={() => {
            setShowDbModal(false);
            setPendingBarcode(null);
          }}
        />
      )}

      {fitnessEstimatePost && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="fitness-estimate-title"
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl"
          >
            <h2 id="fitness-estimate-title" className="font-display text-lg font-bold text-gray-900">
              Estimar macros com IA?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-gray-600">
              A foto de <strong>{fitnessEstimatePost.name}</strong> será enviada para análise. A IA
              estimará proteína, calorias, carboidratos e gorduras por 100 g; os valores podem não
              corresponder à composição real.
            </p>
            <p className="mt-2 rounded-xl bg-amber-50 p-2.5 text-xs font-semibold text-amber-900">
              Esta estimativa custa {AI_ACTION_CREDIT_COST} créditos e será salva no seu post.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFitnessEstimatePostId(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void confirmFitnessEstimate()}
                disabled={estimatingFitnessPostId !== null}
                className="rounded-xl bg-green-700 px-4 py-2 text-sm font-bold text-white hover:bg-green-800 disabled:opacity-60"
              >
                Confirmar · {AI_ACTION_CREDIT_COST} créditos
              </button>
            </div>
          </div>
        </div>
      )}

      {postComposerDraft && (
        <FoodPostComposerModal
          imageUrl={postComposerDraft.post.imageUrl}
          initialTitle={postComposerDraft.post.name}
          initialDescription={postComposerDraft.post.description}
          isPublishing={isPublishingPost}
          onPublish={publishPostDraft}
          onClose={cancelPostDraft}
        />
      )}

      {/* Comment Composer Dialog */}
      {composerState.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleSubmitComment} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="font-display text-lg font-bold">
              {composerState.alreadyAte ? 'Já comi este alimento' : 'Deixe seu comentário'}
            </h3>
            <p className="mt-1 text-xs text-gray-500">
              Seu comentário será publicado sem análise automática e sem custo de créditos.
            </p>
            <textarea
              rows={3}
              value={commentDraft}
              onChange={(e) => {
                setCommentDraft(e.target.value);
                setCommentSubmissionError(null);
              }}
              placeholder="Ex: Me deixou com náusea, ou achei muito salgado..."
              className="mt-3 w-full rounded-xl border border-gray-300 p-3 text-sm"
              required
            />
            {commentSubmissionError && (
              <p role="alert" className="mt-2 text-xs text-red-600">{commentSubmissionError}</p>
            )}
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setComposerState({ open: false, alreadyAte: false });
                  setCommentSubmissionError(null);
                }}
                className="rounded-xl px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-green-700 px-4 py-2 text-xs font-bold text-white hover:bg-green-800"
              >
                Enviar comentário
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reply Dialog */}
      {replyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleSubmitReply} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="font-display text-base font-bold">Responder a {replyTarget.authorName}</h3>
            <p className="mt-1 text-xs text-gray-500">"{replyTarget.text}"</p>
            <textarea
              rows={2}
              value={replyDraft}
              onChange={(e) => {
                setReplyDraft(e.target.value);
                setReplySubmissionError(null);
              }}
              placeholder="Escreva sua resposta..."
              className="mt-3 w-full rounded-xl border border-gray-300 p-3 text-sm"
              required
            />
            {replySubmissionError && (
              <p role="alert" className="mt-2 text-xs text-red-600">{replySubmissionError}</p>
            )}
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setReplyTarget(null);
                  setReplySubmissionError(null);
                }}
                className="rounded-xl px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-green-700 px-4 py-2 text-xs font-bold text-white hover:bg-green-800"
              >
                Responder
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Allergy Question Dialog */}
      {showQuestionDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="font-display text-base font-bold">{currentQuestion.question}</h3>
            <div className="mt-3 space-y-2">
              {currentQuestion.options.map((opt) => (
                <button
                  key={opt}
                  onClick={async () => {
                    const updated = { ...answers, [currentQuestion.key]: opt };
                    setAnswers(updated);
                    localStorage.setItem('ea_answers', JSON.stringify(updated));
                    await persistPreference(currentQuestion.key, opt, user);
                    setQuestionIdx((i) => i + 1);
                    setShowQuestionDialog(false);
                    setToast(`Preferência salva: ${opt}`);
                  }}
                  className="w-full rounded-xl border border-gray-300 py-2.5 text-sm font-semibold hover:bg-green-50"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
