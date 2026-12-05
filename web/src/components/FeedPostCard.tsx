import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Heart,
  HelpCircle,
  Info,
  MessageCircle,
  Pencil,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  ThumbsUp
} from 'lucide-react';
import type { CommentCategory, DecisionType, FoodComment, FoodPost, SimilarPhoto } from '../types';

interface FeedPostCardProps {
  post: FoodPost;
  postIndex: number;
  totalPosts: number;
  selectedCategory: CommentCategory;
  onSelectCategory: (cat: CommentCategory) => void;
  onTogglePostLike: (post: FoodPost) => void;
  onToggleDecisor: (comment: FoodComment) => void;
  onOpenCommentsModal: () => void;
  onOpenCommentComposer: (alreadyAte: boolean) => void;
  onOpenReply: (comment: FoodComment) => void;
  onShareComment: (comment: FoodComment) => void;
  onAnalyzeComment: (comment: FoodComment) => void;
  onAnalyzePostImage: (post: FoodPost) => void;
  onSelectSimilarPhoto: (photo: SimilarPhoto) => void;
  onOpenScanner: () => void;
  onDecide: (decision: DecisionType) => void;
  currentDecision?: DecisionType;
  elapsedSeconds: number;
  rewardEarned: boolean;
  questionText: string;
  questionAnswer?: string;
  onOpenQuestion: () => void;
  onNextPost: () => void;
}

export const FeedPostCard: React.FC<FeedPostCardProps> = ({
  post,
  postIndex,
  totalPosts,
  selectedCategory,
  onSelectCategory,
  onTogglePostLike,
  onToggleDecisor,
  onOpenCommentsModal,
  onOpenCommentComposer,
  onOpenReply,
  onShareComment,
  onAnalyzeComment,
  onAnalyzePostImage,
  onSelectSimilarPhoto,
  onOpenScanner,
  onDecide,
  currentDecision,
  elapsedSeconds,
  rewardEarned,
  questionText,
  questionAnswer,
  onOpenQuestion,
  onNextPost
}) => {
  const accentBorder =
    selectedCategory === 'critical'
      ? 'border-red-300'
      : selectedCategory === 'alert'
      ? 'border-amber-300'
      : 'border-green-300';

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
    .sort((a, b) => Number(b.isMarkedDecisor) - Number(a.isMarkedDecisor) || b.decisorCount - a.decisorCount)
    .slice(0, 3);

  const mm = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const ss = String(elapsedSeconds % 60).padStart(2, '0');

  return (
    <section className="tiktok-snap-item flex h-full min-h-[600px] w-full shrink-0 flex-col justify-between bg-white px-3.5 pb-3 pt-2">
      <div>
        {/* Author + Post Like + TikTok page chip */}
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-semibold text-gray-800">
              {post.authorHandle} · {post.postedTimeAgo}
            </span>
            <button
              onClick={() => onTogglePostLike(post)}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors ${
                post.isLiked ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${post.isLiked ? 'fill-red-600 text-red-600' : ''}`} />
              <span>{post.likesCount}</span>
            </button>
          </div>
          <button
            onClick={onNextPost}
            className="flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-medium text-gray-600 hover:bg-gray-200"
          >
            <span>Deslize ↑</span>
            <span className="font-bold text-gray-900">
              {postIndex + 1}/{totalPosts}
            </span>
          </button>
        </div>

        {/* 3 Horizontal Tabs */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            onClick={() => onSelectCategory('critical')}
            className={`flex h-11 items-center justify-center gap-1.5 rounded-t-xl rounded-b-md border text-[13px] font-bold transition-all ${
              selectedCategory === 'critical'
                ? 'border-red-600 bg-red-600 text-white'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            <span>Críticos</span>
          </button>
          <button
            onClick={() => onSelectCategory('alert')}
            className={`flex h-11 items-center justify-center gap-1.5 rounded-t-xl rounded-b-md border text-[13px] font-bold transition-all ${
              selectedCategory === 'alert'
                ? 'border-amber-500 bg-amber-500 text-white'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <AlertCircle className="h-4 w-4" />
            <span>Alertas</span>
          </button>
          <button
            onClick={() => onSelectCategory('positive')}
            className={`flex h-11 items-center justify-center gap-1.5 rounded-t-xl rounded-b-md border text-[13px] font-bold transition-all ${
              selectedCategory === 'positive'
                ? 'border-green-700 bg-green-700 text-white'
                : 'border-green-200 bg-green-50 text-green-800'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Positivos</span>
          </button>
        </div>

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

        {/* Aligned Side-by-Side Food Photo + Integrated Comment Card */}
        <div className="mt-2 flex h-[272px] items-stretch gap-2">
          {/* Left Food Photo */}
          <div className="relative h-full w-[47%] overflow-hidden rounded-2xl border border-gray-200 bg-gray-100">
            <img src={post.imageUrl} alt={post.name} className="h-full w-full object-cover" />
            <button
              onClick={() => onAnalyzePostImage(post)}
              className="absolute top-2 left-2 flex items-center gap-1 rounded-full border border-white/40 bg-black/65 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-xs hover:bg-black/80"
              aria-label="Analisar imagem com IA"
            >
              <Sparkles className="h-3 w-3 text-green-400" />
              <span>Analisar IA</span>
            </button>
            <div className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-black/30 p-2 backdrop-blur-[2px]">
              <button
                onClick={() => onOpenCommentComposer(true)}
                className="shrink-0 rounded-lg bg-white/95 px-2 py-1.5 text-[10px] font-extrabold text-gray-900 shadow-sm hover:bg-white"
              >
                JÁ COMI
              </button>
              <button
                onClick={() => onOpenCommentComposer(false)}
                className="min-w-0 flex-1 truncate rounded-lg bg-white/95 px-2 py-1.5 text-left text-[10px] text-gray-500 shadow-sm hover:bg-white"
              >
                Deixe seu comentário...
              </button>
            </div>
          </div>

          {/* Right Integrated Comment Card matching exact photo height */}
          <div className={`flex h-full w-[53%] flex-col overflow-hidden rounded-2xl border bg-white ${accentBorder}`}>
            <div className={`h-[3px] w-full shrink-0 ${accentDot}`} />
            <button
              onClick={onOpenCommentsModal}
              className={`flex w-full shrink-0 items-center gap-1.5 border-b border-gray-100 px-3 py-1.5 text-xs font-bold ${accentText}`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Análise IA</span>
            </button>

            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-2.5 py-2">
              {visibleComments.length === 0 && (
                <p className="py-6 text-center text-[11px] text-gray-400">Sem comentários reais nesta aba.</p>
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
                        onClick={() => onAnalyzeComment(c)}
                        className={`ml-auto rounded-full p-1 hover:bg-gray-100 ${accentText}`}
                        title="Analisar comentário com IA"
                        aria-label="Analisar comentário com IA"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-[11.5px] leading-snug text-gray-800">{c.text}</p>

                    <button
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
                      <button
                        onClick={() => onOpenReply(c)}
                        className="flex items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 text-[10px] text-gray-500 hover:bg-gray-200"
                      >
                        <span>Responder...</span>
                        <Pencil className="h-2.5 w-2.5" />
                      </button>
                      <div className="flex items-center gap-1">
                        <ThumbsUp className="h-3 w-3 text-gray-600" />
                        <span className="text-[10.5px] font-bold text-gray-800">{c.decisorCount}</span>
                        <div className="flex -space-x-1">
                          {c.decisorAvatars.slice(0, 2).map((av, idx) => (
                            <span
                              key={idx}
                              className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white text-[7px] font-bold text-white"
                              style={{ backgroundColor: av.bg }}
                            >
                              {av.initials}
                            </span>
                          ))}
                        </div>
                        <button
                          onClick={() => onShareComment(c)}
                          className="p-0.5 text-gray-600 hover:text-gray-900"
                          aria-label="Compartilhar"
                        >
                          <Share2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={onOpenCommentsModal}
                className={`flex w-full shrink-0 items-center justify-center gap-1 border-t border-gray-100 py-1.5 text-xs font-bold ${accentText} hover:bg-gray-50`}
              >
                <span>ver mais</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
          </div>
        </div>

        {/* Similar Photos Gallery */}
        <div className="mt-2.5">
          {typeof post.similarityPercent === 'number' && post.matchedSimilarFoodName && (
            <div className="mb-1.5 flex items-center gap-1.5 rounded-lg bg-green-50 px-2.5 py-1 text-[11px] font-semibold text-green-800">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-green-700" />
              <span className="truncate">
                {post.similarityPercent}% similar · Comentários reais de {post.matchedSimilarFoodName}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-sm font-bold text-gray-900">Fotos similares</span>
              <Info className="h-4 w-4 text-gray-500" />
            </div>
            <span className="max-w-[175px] truncate text-[11px] font-medium text-gray-500">{post.name}</span>
          </div>

          <div className="mt-1.5 flex gap-2.5 overflow-x-auto pb-1">
            {post.similarPhotos.map((sp) => (
              <button
                key={sp.id}
                onClick={() => onSelectSimilarPhoto(sp)}
                className={`relative h-[74px] w-[74px] shrink-0 overflow-hidden rounded-xl border-2 ${
                  sp.isSelected ? 'border-red-600' : 'border-gray-200'
                }`}
              >
                <img src={sp.imageUrl} alt={sp.label} className="h-full w-full object-cover" />
                {sp.isSelected && (
                  <span className="absolute right-1 bottom-1 flex h-5 w-5 items-center justify-center rounded-full border border-white bg-red-600 text-white">
                    <Check className="h-3 w-3" />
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

      {/* Bottom Decision & Footer Section */}
      <div className="mt-2.5 space-y-2.5">
        <div className="flex items-center justify-between text-xs text-gray-700">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1 font-bold text-gray-900">
              <Clock className="h-4 w-4 text-gray-600" />
              {mm}:{ss}
            </span>
            <span className="text-gray-400">·</span>
            <button
              onClick={onOpenCommentsModal}
              className="flex items-center gap-1 font-bold text-gray-900 hover:text-red-600"
            >
              <MessageCircle className="h-4 w-4 text-gray-600" />
              <span>Ver {post.totalCommentsCount} comentários</span>
            </button>
          </div>
          {rewardEarned && (
            <span className="rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-bold text-green-800">
              +15 pts 30s+
            </span>
          )}
        </div>

        <h3 className="font-display text-xl font-extrabold leading-tight text-gray-900">
          Você consumiria este alimento? Decida agora!
        </h3>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => onDecide('good')}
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
            onClick={() => onDecide('bad')}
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
    </section>
  );
};
