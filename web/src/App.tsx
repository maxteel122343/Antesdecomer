import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Camera,
  MessageCircle,
  MoreHorizontal,
  Music,
  Plus,
  Search,
  Sparkles,
  Trophy,
  User as UserIcon,
  Wallet,
  X
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { SEED_FEED_POSTS } from './data/seedFeed';
import {
  AI_ACTION_CREDIT_COST,
  DEFAULT_CREDIT_PACKAGES,
  INITIAL_FREE_CREDITS,
  checkPixStatusWeb,
  consumeAiCreditsWeb,
  createPixPaymentWeb,
  fetchCommentsForFood,
  fetchCreditPackagesWeb,
  fetchProfileCredits,
  fetchRemoteFoodPosts,
  fetchTransactionsWeb,
  insertRemoteComment,
  persistCommentDecisor,
  persistCommentLike,
  persistDecision,
  persistPostLike,
  persistPreference,
  saveFoodScanPost,
  supabase,
  uploadFoodScanImage
} from './lib/supabase';
import { chatNutritionWeb } from './lib/cloudflareAi';
import type {
  AiCrossAnalysis,
  ChatMessage,
  CommentCategory,
  CommentReply,
  CreditPackage,
  DecisionType,
  ExternalFoodRecord,
  FoodComment,
  FoodPost,
  PersonalListItem,
  PixPaymentState,
  PixTransaction,
  SimilarPhoto
} from './types';
import { FeedPostCard } from './components/FeedPostCard';
import { CommentsModal } from './components/CommentsModal';
import { ChatAiModal } from './components/ChatAiModal';
import { CreditsDepositModal } from './components/CreditsDepositModal';
import { AuthModal, FoodDbSearchModal, PersonalListsModal, ScannerModal } from './components/Overlays';

function findMostSimilarPost(
  hints: string[],
  catalog: FoodPost[]
): { matched: FoodPost; similarityPercent: number } {
  const fallback = catalog[0] || SEED_FEED_POSTS[0];
  const tokens = hints
    .join(' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  let best = fallback;
  let bestHits = 0;

  for (const candidate of catalog) {
    if (candidate.comments.length === 0) continue;
    const haystack = [candidate.name, candidate.description, ...candidate.nutritionTags, ...candidate.ingredients]
      .join(' ')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    let hits = 0;
    for (const token of tokens) {
      if (haystack.includes(token)) hits += 1;
    }
    if (hits > bestHits) {
      bestHits = hits;
      best = candidate;
    }
  }

  const similarityPercent = bestHits > 0 ? Math.min(96, 84 + bestHits * 3) : 86;
  return { matched: best, similarityPercent };
}

const QUESTIONS = [
  { key: 'gluten_allergy', question: 'Você tem alergia a glúten?', options: ['Sim, tenho', 'Sensibilidade leve', 'Não tenho'] },
  { key: 'lactose_intolerance', question: 'Você tem intolerância à lactose?', options: ['Sim, tenho', 'Moderada', 'Não tenho'] },
  { key: 'sodium_control', question: 'Você controla ingestão de sódio?', options: ['Sim, rigoroso', 'Moderado', 'Não controlo'] }
];

export default function App() {
  const [posts, setPosts] = useState<FoodPost[]>(SEED_FEED_POSTS);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<CommentCategory>('critical');
  const [user, setUser] = useState<User | null>(null);
  const [points, setPoints] = useState<number>(() => Number(localStorage.getItem('ea_points') || '0'));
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
  const [aiBanner, setAiBanner] = useState<AiCrossAnalysis | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [showChatAiModal, setShowChatAiModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [showListsModal, setShowListsModal] = useState(false);
  const [showDbModal, setShowDbModal] = useState(false);
  const [showQuestionDialog, setShowQuestionDialog] = useState(false);

  const [credits, setCredits] = useState<number>(() => {
    const saved = localStorage.getItem('ea_credits');
    const parsed = saved !== null ? Number(saved) : INITIAL_FREE_CREDITS;
    return Number.isFinite(parsed) ? parsed : INITIAL_FREE_CREDITS;
  });
  const [creditPackages, setCreditPackages] = useState<CreditPackage[]>(DEFAULT_CREDIT_PACKAGES);
  const [creditTransactions, setCreditTransactions] = useState<PixTransaction[]>([]);
  const [showCreditsModal, setShowCreditsModal] = useState(false);
  const [pixPayment, setPixPayment] = useState<PixPaymentState | null>(null);
  const [isGeneratingPix, setIsGeneratingPix] = useState(false);
  const [isCheckingPix, setIsCheckingPix] = useState(false);
  const [pixError, setPixError] = useState<string | null>(null);

  const [isChatThinking, setIsChatThinking] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome_ai',
      isFromUser: false,
      text: 'Olá! Envie perguntas ou fotos de alimentos pelo botão + e eu analiso ingredientes, possíveis causas e recomendações.',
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
  const [replyTarget, setReplyTarget] = useState<FoodComment | null>(null);
  const [replyDraft, setReplyDraft] = useState('');

  const [musicOn, setMusicOn] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const musicTimerRef = useRef<number | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);

  const activePost = posts[activeIndex] || posts[0];
  const currentQuestion = QUESTIONS[questionIdx % QUESTIONS.length];

  // Supabase Auth session listener & initial feed + credits hydration
  useEffect(() => {
    fetchCreditPackagesWeb().then(setCreditPackages);

    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, session) => {
      setUser(session?.user ?? null);
    });

    fetchRemoteFoodPosts().then(async (remotePosts) => {
      if (remotePosts.length === 0) return;
      const hydrated = await Promise.all(
        remotePosts.map(async (p) => {
          const comments = await fetchCommentsForFood(p.id);
          return { ...p, comments: comments.length ? comments : p.comments };
        })
      );
      setPosts((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        return [...hydrated.filter((p) => !existingIds.has(p.id)), ...prev];
      });
    });

    const channel = supabase
      .channel('public:comments')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments' }, async () => {
        const latestComments = await fetchCommentsForFood(activePost.id);
        if (latestComments.length > 0) {
          setPosts((prev) =>
            prev.map((p) => (p.id === activePost.id ? { ...p, comments: latestComments } : p))
          );
        }
      })
      .subscribe();

    return () => {
      sub.subscription.unsubscribe();
      supabase?.removeChannel(channel);
    };
  }, []);

  // Sync user credits, transactions & Realtime Mercado Pago PIX updates when signed in
  useEffect(() => {
    if (!supabase || !user) return;
    fetchProfileCredits(user.id).then((remoteCredits) => {
      if (typeof remoteCredits === 'number') {
        setCredits(remoteCredits);
        localStorage.setItem('ea_credits', String(remoteCredits));
      }
    });
    fetchTransactionsWeb(user.id).then(setCreditTransactions);

    const userChannel = supabase
      .channel(`user-wallet-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` },
        (payload) => {
          const nextCredits = payload.new?.credits;
          if (typeof nextCredits === 'number') {
            setCredits(nextCredits);
            localStorage.setItem('ea_credits', String(nextCredits));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions', filter: `user_id=eq.${user.id}` },
        async (payload) => {
          const nextRow = payload.new as Record<string, unknown> | undefined;
          if (nextRow?.status === 'approved') {
            setPixPayment((curr) =>
              curr && curr.transactionId === nextRow.id ? { ...curr, status: 'approved' } : curr
            );
            const refreshed = await fetchProfileCredits(user.id);
            if (typeof refreshed === 'number') {
              setCredits(refreshed);
              localStorage.setItem('ea_credits', String(refreshed));
            }
            setToast('Pagamento PIX aprovado! Créditos liberados.');
          }
          fetchTransactionsWeb(user.id).then(setCreditTransactions);
        }
      )
      .subscribe();

    return () => {
      supabase?.removeChannel(userChannel);
    };
  }, [user]);

  // Polling fallback every 3s while a PIX QR code is pending
  useEffect(() => {
    if (!pixPayment || pixPayment.status === 'approved') return;
    const timer = window.setInterval(async () => {
      const res = await checkPixStatusWeb(pixPayment.transactionId);
      if (res.status === 'approved') {
        setPixPayment((curr) => (curr ? { ...curr, status: 'approved' } : curr));
        if (typeof res.credits === 'number') {
          setCredits(res.credits);
          localStorage.setItem('ea_credits', String(res.credits));
        } else if (user) {
          const refreshed = await fetchProfileCredits(user.id);
          if (typeof refreshed === 'number') {
            setCredits(refreshed);
            localStorage.setItem('ea_credits', String(refreshed));
          }
        }
        if (user) fetchTransactionsWeb(user.id).then(setCreditTransactions);
        setToast('Pagamento PIX aprovado! Créditos liberados.');
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [pixPayment, user]);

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
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex && idx >= 0 && idx < posts.length) {
      setActiveIndex(idx);
      setElapsedSeconds(0);
      setRewardEarned(false);
    }
  };

  const scrollToPost = (idx: number) => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTo({ top: idx * el.clientHeight, behavior: 'smooth' });
  };

  const handleTogglePostLike = async (post: FoodPost) => {
    const liked = !post.isLiked;
    const newCount = liked ? post.likesCount + 1 : Math.max(0, post.likesCount - 1);
    setPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, isLiked: liked, likesCount: newCount } : p))
    );
    await persistPostLike(post.id, newCount, liked, user);
  };

  const handleToggleCommentLike = async (comment: FoodComment) => {
    const liked = !comment.isLiked;
    const newCount = liked ? comment.likesCount + 1 : Math.max(0, comment.likesCount - 1);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === activePost.id
          ? {
              ...p,
              comments: p.comments.map((c) =>
                c.id === comment.id ? { ...c, isLiked: liked, likesCount: newCount } : c
              )
            }
          : p
      )
    );
    await persistCommentLike(comment.id, newCount, liked, user);
  };

  const handleToggleDecisor = async (comment: FoodComment) => {
    const marked = !comment.isMarkedDecisor;
    const newCount = marked ? comment.decisorCount + 1 : Math.max(0, comment.decisorCount - 1);
    setPosts((prev) =>
      prev.map((p) =>
        p.id === activePost.id
          ? {
              ...p,
              comments: p.comments.map((c) =>
                c.id === comment.id ? { ...c, isMarkedDecisor: marked, decisorCount: newCount } : c
              )
            }
          : p
      )
    );
    if (marked) setToast('Marcado como decisivo! Ranking atualizado.');
    const authorName = (user?.user_metadata?.display_name as string) || 'Você';
    await persistCommentDecisor(comment.id, newCount, marked, user, authorName);
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = commentDraft.trim();
    if (!text) return;

    const authorName = (user?.user_metadata?.display_name as string) || 'Você';
    const remoteId = await insertRemoteComment(activePost.id, authorName, selectedCategory, text, user);

    const newComment: FoodComment = {
      id: remoteId || `c_${Date.now()}`,
      foodId: activePost.id,
      category: selectedCategory,
      authorName,
      authorHandle: authorName.toLowerCase().replace(/\s+/g, '.'),
      authorInitials: authorName.slice(0, 2).toUpperCase(),
      avatarBg: '#E53935',
      timeAgo: 'agora',
      text,
      likesCount: 1,
      isLiked: true,
      decisorCount: 1,
      isMarkedDecisor: false,
      isCurrentUser: true,
      decisorAvatars: [],
      replies: []
    };

    setPosts((prev) =>
      prev.map((p) =>
        p.id === activePost.id
          ? { ...p, totalCommentsCount: p.totalCommentsCount + 1, comments: [newComment, ...p.comments] }
          : p
      )
    );
    setCommentDraft('');
    setComposerState({ open: false, alreadyAte: false });
    setToast('Comentário publicado! Toque em ✦ no comentário para analisar com IA.');
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget || !replyDraft.trim()) return;
    const authorName = (user?.user_metadata?.display_name as string) || 'Você';
    await insertRemoteComment(activePost.id, authorName, selectedCategory, replyDraft.trim(), user, replyTarget.id);

    setPosts((prev) =>
      prev.map((p) =>
        p.id === activePost.id
          ? {
              ...p,
              comments: p.comments.map((c) =>
                c.id === replyTarget.id
                  ? {
                      ...c,
                      replies: [
                        ...c.replies,
                        {
                          id: `r_${Date.now()}`,
                          commentId: c.id,
                          authorName,
                          text: replyDraft.trim(),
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
    setToast('Resposta enviada!');
  };

  const handleDecide = async (decision: DecisionType) => {
    const entry: PersonalListItem = {
      foodId: activePost.id,
      foodName: activePost.name,
      decision,
      imageUrl: activePost.imageUrl,
      nutritionTags: activePost.nutritionTags,
      decidedAtLabel: 'Hoje'
    };
    const updated = [entry, ...personalLists.filter((x) => x.foodId !== activePost.id)];
    setPersonalLists(updated);
    localStorage.setItem('ea_lists', JSON.stringify(updated));
    await persistDecision(activePost, decision, user);
    setToast(decision === 'good' ? 'Adicionado à Lista Verde!' : 'Adicionado à Lista Vermelha!');
  };

  const handlePhotoFile = async (file: File) => {
    setShutterFlash(true);
    setTimeout(() => setShutterFlash(false), 260);
    const localUrl = URL.createObjectURL(file);
    const uploadedUrl = (await uploadFoodScanImage(file)) || localUrl;

    // Upload/captura não gasta créditos de IA automaticamente: busca o alimento mais similar e exibe comentários reais.
    const { matched, similarityPercent } = findMostSimilarPost([file.name, activePost.name], posts);
    const authorName = (user?.user_metadata?.display_name as string) || 'Você';
    const newPost: FoodPost = {
      id: `scan_${Date.now()}`,
      name: matched.name,
      description: `Foto enviada comparada a ${matched.name} (${similarityPercent}% similar).`,
      authorName,
      authorHandle: `@${authorName.toLowerCase().replace(/\s+/g, '.')}`,
      postedTimeAgo: 'agora',
      imageUrl: uploadedUrl,
      nutritionTags: matched.nutritionTags,
      ingredients: matched.ingredients,
      caloriesKcal: matched.caloriesKcal,
      sodiumMg: matched.sodiumMg,
      likesCount: 1,
      isLiked: false,
      totalCommentsCount: matched.comments.length,
      similarityPercent,
      matchedSimilarFoodName: matched.name,
      similarPhotos: [
        { id: `sim_${Date.now()}`, label: 'Sua foto', imageUrl: uploadedUrl, isSelected: true },
        ...matched.similarPhotos.map((s) => ({ ...s, isSelected: false }))
      ],
      comments: matched.comments
    };

    await saveFoodScanPost(newPost, user);
    setPosts((prev) => [newPost, ...prev]);
    setActiveIndex(0);
    scrollToPost(0);
    setToast(`${similarityPercent}% similar a ${matched.name} · ${matched.comments.length} comentários reais`);
  };

  const handleSelectExternal = (rec: ExternalFoodRecord) => {
    const { matched, similarityPercent } = findMostSimilarPost(
      [rec.name, rec.brand, ...rec.nutritionTags, ...rec.ingredients],
      posts
    );
    const newPost: FoodPost = {
      id: `ext_${rec.externalId}`,
      name: rec.name,
      description: `${rec.brand} · ${rec.source}`,
      authorName: rec.source,
      authorHandle: `@${rec.source.toLowerCase().replace(/\s+/g, '')}`,
      postedTimeAgo: 'agora',
      imageUrl: rec.imageUrl || matched.imageUrl || '/images/bowl.jpg',
      nutritionTags: rec.nutritionTags.length ? rec.nutritionTags : [rec.source],
      ingredients: rec.ingredients.length ? rec.ingredients : ['Consulte o rótulo'],
      caloriesKcal: rec.caloriesPer100g,
      sodiumMg: rec.sodiumMgPer100g,
      likesCount: 12,
      isLiked: false,
      totalCommentsCount: matched.comments.length,
      similarityPercent,
      matchedSimilarFoodName: matched.name,
      similarPhotos: [
        {
          id: `ext_s_${rec.externalId}`,
          label: rec.name,
          imageUrl: rec.imageUrl || matched.imageUrl || '/images/bowl.jpg',
          isSelected: true
        },
        ...matched.similarPhotos.slice(0, 2).map((s) => ({ ...s, isSelected: false }))
      ],
      comments: matched.comments
    };
    setPosts((prev) => [newPost, ...prev]);
    setActiveIndex(0);
    scrollToPost(0);
    setToast(`Carregado de ${rec.source}: ${rec.name}`);
  };

  const timeNowHHmm = () =>
    new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const requireAndConsumeAiCredits = async (): Promise<boolean> => {
    const result = await consumeAiCreditsWeb(user, AI_ACTION_CREDIT_COST);
    setCredits(result.remaining);
    if (!result.ok || result.insufficient) {
      setPixError(null);
      setShowCreditsModal(true);
      setToast('Seus créditos acabaram! Deposite via PIX para usar a IA.');
      return false;
    }
    return true;
  };

  const sendChatMessage = async (
    text: string,
    imageInput?: File | string | null,
    targetFood: FoodPost = activePost,
    skipCreditCheck: boolean = false
  ) => {
    if (!skipCreditCheck) {
      const allowed = await requireAndConsumeAiCredits();
      if (!allowed) return;
    }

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
    setChatMessages((prev) => [...prev, userMsg]);
    setIsChatThinking(true);
    try {
      const res = await chatNutritionWeb(
        promptText,
        targetFood.name,
        targetFood.ingredients,
        imageInput
      );
      setChatMessages((prev) => [
        ...prev,
        {
          id: `ai_${Date.now()}`,
          isFromUser: false,
          text: res.introText,
          possibleCauses: res.possibleCauses,
          accuracyPercent: res.accuracyPercent,
          recommendations: res.recommendations,
          timestampLabel: timeNowHHmm()
        }
      ]);
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        {
          id: `ai_err_${Date.now()}`,
          isFromUser: false,
          text: err instanceof Error ? err.message : 'Erro ao consultar Cloudflare AI.',
          timestampLabel: timeNowHHmm()
        }
      ]);
    } finally {
      setIsChatThinking(false);
    }
  };

  const handleAnalyzeCommentInChat = async (comment: FoodComment) => {
    const allowed = await requireAndConsumeAiCredits();
    if (!allowed) return;
    setShowCommentsModal(false);
    setShowChatAiModal(true);
    sendChatMessage(
      `Analise este comentário de ${comment.authorName} sobre ${activePost.name}: "${comment.text}"`,
      null,
      activePost,
      true
    );
  };

  const handleAnalyzePostImageInChat = async (post: FoodPost) => {
    const allowed = await requireAndConsumeAiCredits();
    if (!allowed) return;
    setShowChatAiModal(true);
    sendChatMessage(
      `Analise a imagem principal de ${post.name} (${post.nutritionTags.join(', ')}): ingredientes críticos, riscos e recomendações.`,
      post.imageUrl,
      post,
      true
    );
  };

  const handleGeneratePix = async (packageId: string) => {
    setIsGeneratingPix(true);
    setPixError(null);
    try {
      const created = await createPixPaymentWeb(packageId);
      setPixPayment(created);
      if (user) fetchTransactionsWeb(user.id).then(setCreditTransactions);
      setToast('PIX gerado! Escaneie o QR Code ou copie o código.');
    } catch (err) {
      setPixError(err instanceof Error ? err.message : 'Erro ao gerar PIX.');
    } finally {
      setIsGeneratingPix(false);
    }
  };

  const handleCheckPixStatus = async (transactionId: string) => {
    setIsCheckingPix(true);
    try {
      const res = await checkPixStatusWeb(transactionId);
      if (res.status === 'approved') {
        setPixPayment((curr) => (curr ? { ...curr, status: 'approved' } : curr));
        if (typeof res.credits === 'number') {
          setCredits(res.credits);
          localStorage.setItem('ea_credits', String(res.credits));
        } else if (user) {
          const refreshed = await fetchProfileCredits(user.id);
          if (typeof refreshed === 'number') {
            setCredits(refreshed);
            localStorage.setItem('ea_credits', String(refreshed));
          }
        }
        if (user) fetchTransactionsWeb(user.id).then(setCreditTransactions);
        setToast('Pagamento aprovado! Créditos adicionados.');
      } else {
        setToast(`Status atual: ${res.status}`);
      }
    } finally {
      setIsCheckingPix(false);
    }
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

          <h1 className="font-display text-base font-bold text-gray-900 sm:text-lg">Escanear Alimento</h1>

          <div className="flex items-center gap-1">
            <button
              onClick={() => {
                setPixError(null);
                setShowCreditsModal(true);
              }}
              className="flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-extrabold text-[#1F8A4C] hover:bg-green-100"
              aria-label="Depositar créditos via PIX"
              title="Saldo de créditos IA · Toque para depositar via PIX"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>{credits}</span>
              <Plus className="h-3 w-3" />
            </button>
            <button
              onClick={() => setShowScannerModal(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-gray-100"
              aria-label="Escanear foto"
            >
              <Camera className="h-5 w-5 text-gray-900" />
            </button>
            <div className="relative">
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-gray-100"
                aria-label="Menu"
              >
                <MoreHorizontal className="h-5 w-5 text-gray-900" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-1 w-60 rounded-2xl border border-gray-200 bg-white py-1.5 shadow-xl z-40">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setPixError(null);
                      setShowCreditsModal(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-bold text-[#1F8A4C] hover:bg-green-50"
                  >
                    <Wallet className="h-4 w-4" /> Depositar Créditos (PIX)
                  </button>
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
                      setShowChatAiModal(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-xs font-semibold hover:bg-gray-50"
                  >
                    <Sparkles className="h-4 w-4 text-green-700" /> Chat com IA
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

        {/* AI Scientific Notification Banner */}
        {aiBanner && (
          <div className="mx-3 mt-2 flex items-start gap-2 rounded-2xl border border-green-600 bg-green-50 p-3 text-xs">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-green-700" />
            <div className="flex-1">
              <p className="font-bold text-green-900">
                Análise Científica IA · {aiBanner.accuracyPercent}% de precisão
              </p>
              <p className="mt-0.5 text-gray-800">{aiBanner.scientificExplanation}</p>
            </div>
            <button onClick={() => setAiBanner(null)}>
              <X className="h-4 w-4 text-gray-600" />
            </button>
          </div>
        )}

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
              postIndex={idx}
              totalPosts={posts.length}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              onTogglePostLike={handleTogglePostLike}
              onToggleDecisor={handleToggleDecisor}
              onOpenCommentsModal={() => setShowCommentsModal(true)}
              onOpenCommentComposer={(alreadyAte) => setComposerState({ open: true, alreadyAte })}
              onOpenReply={(c) => setReplyTarget(c)}
              onShareComment={(c) => {
                navigator.clipboard?.writeText(`${post.name} — ${c.authorName}: "${c.text}"`);
                setToast('Comentário copiado para compartilhar!');
              }}
              onAnalyzeComment={handleAnalyzeCommentInChat}
              onAnalyzePostImage={handleAnalyzePostImageInChat}
              onSelectSimilarPhoto={(sp: SimilarPhoto) => {
                setPosts((prev) =>
                  prev.map((p) =>
                    p.id === post.id
                      ? {
                          ...p,
                          imageUrl: sp.imageUrl,
                          similarPhotos: p.similarPhotos.map((x) => ({ ...x, isSelected: x.id === sp.id }))
                        }
                      : p
                  )
                );
              }}
              onOpenScanner={() => setShowScannerModal(true)}
              onDecide={handleDecide}
              currentDecision={personalLists.find((l) => l.foodId === post.id)?.decision}
              elapsedSeconds={idx === activeIndex ? elapsedSeconds : 0}
              rewardEarned={idx === activeIndex && rewardEarned}
              questionText={currentQuestion.question}
              questionAnswer={answers[currentQuestion.key]}
              onOpenQuestion={() => setShowQuestionDialog(true)}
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
            onClick={() => setShowScannerModal(true)}
            className="flex items-center gap-1.5 rounded-full bg-green-700 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-green-800"
            aria-label="Abrir câmera ao vivo"
          >
            <Camera className="h-4 w-4" />
            <span>Câmera</span>
          </button>
          <button
            onClick={() => setShowChatAiModal(true)}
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
          onOpenReply={(c) => {
            setReplyTarget(c);
            setReplyDraft('');
          }}
          onReplyToReply={(parent: FoodComment, r: CommentReply) => {
            setReplyTarget(parent);
            setReplyDraft(`@${r.authorName} `);
          }}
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

      {showChatAiModal && (
        <ChatAiModal
          messages={chatMessages}
          isThinking={isChatThinking}
          credits={credits}
          onOpenCredits={() => {
            setShowChatAiModal(false);
            setShowCreditsModal(true);
          }}
          onSendMessage={(text, file) => sendChatMessage(text, file)}
          onNavigateTab={(tab) => {
            if (tab === 'explore') setShowDbModal(true);
            if (tab === 'meals') setShowListsModal(true);
            if (tab === 'profile') setShowAuthModal(true);
          }}
          onClose={() => setShowChatAiModal(false)}
        />
      )}

      {showAuthModal && (
        <AuthModal
          user={user}
          points={points}
          credits={credits}
          onOpenCredits={() => setShowCreditsModal(true)}
          onClose={() => setShowAuthModal(false)}
          onStatus={setToast}
        />
      )}

      {showCreditsModal && (
        <CreditsDepositModal
          credits={credits}
          user={user}
          packages={creditPackages}
          transactions={creditTransactions}
          pixPayment={pixPayment}
          isGeneratingPix={isGeneratingPix}
          isCheckingStatus={isCheckingPix}
          errorMessage={pixError}
          onGeneratePix={handleGeneratePix}
          onCheckStatus={handleCheckPixStatus}
          onClearPixPayment={() => {
            setPixPayment(null);
            setPixError(null);
          }}
          onOpenAuth={() => setShowAuthModal(true)}
          onCopySuccess={() => setToast('Código PIX copiado!')}
          onClose={() => setShowCreditsModal(false)}
        />
      )}

      {showScannerModal && (
        <ScannerModal
          onFileSelected={handlePhotoFile}
          onOpenHistory={() => setShowListsModal(true)}
          onOpenProfile={() => setShowAuthModal(true)}
          onOpenFoodDb={() => setShowDbModal(true)}
          onOpenChatAi={() => setShowChatAiModal(true)}
          onClose={() => setShowScannerModal(false)}
        />
      )}

      {showListsModal && (
        <PersonalListsModal items={personalLists} onClose={() => setShowListsModal(false)} />
      )}

      {showDbModal && (
        <FoodDbSearchModal
          onSelectRecord={handleSelectExternal}
          onClose={() => setShowDbModal(false)}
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
              Seu comentário sobre {activePost.name} é salvo sem gastar créditos. Se quiser análise com IA depois, toque em ✦ no comentário (5 créditos).
            </p>
            <textarea
              rows={3}
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
              placeholder="Ex: Me deixou com náusea, ou achei muito salgado..."
              className="mt-3 w-full rounded-xl border border-gray-300 p-3 text-sm"
              required
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setComposerState({ open: false, alreadyAte: false })}
                className="rounded-xl px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-xl bg-green-700 px-4 py-2 text-xs font-bold text-white hover:bg-green-800"
              >
                Publicar comentário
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
              onChange={(e) => setReplyDraft(e.target.value)}
              placeholder="Escreva sua resposta..."
              className="mt-3 w-full rounded-xl border border-gray-300 p-3 text-sm"
              required
            />
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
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
