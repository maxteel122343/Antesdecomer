import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Flag,
  Heart,
  Home,
  MessageCircle,
  Pencil,
  Share2,
  Sparkles,
  Star,
  ThumbsUp,
  User
} from 'lucide-react';
import type { CommentCategory, CommentReply, FoodComment, FoodPost } from '../types';

interface CommentsModalProps {
  post: FoodPost;
  selectedCategory: CommentCategory;
  onSelectCategory: (cat: CommentCategory) => void;
  onToggleLike: (comment: FoodComment) => void;
  onToggleDecisor: (comment: FoodComment) => void;
  onOpenReply: (comment: FoodComment) => void;
  onReplyToReply: (parentComment: FoodComment, reply: CommentReply) => void;
  onShareComment: (comment: FoodComment) => void;
  onAnalyzeComment: (comment: FoodComment) => void;
  onNavigateTab: (tab: 'feed' | 'lists' | 'profile') => void;
  onReport: () => void;
  onClose: () => void;
}

export const CommentsModal: React.FC<CommentsModalProps> = ({
  post,
  selectedCategory,
  onSelectCategory,
  onToggleLike,
  onToggleDecisor,
  onOpenReply,
  onReplyToReply,
  onShareComment,
  onAnalyzeComment,
  onNavigateTab,
  onReport,
  onClose
}) => {
  const filteredComments = [...post.comments]
    .filter((comment) => comment.category === selectedCategory);

  const tabs: { key: CommentCategory; label: string; colorClass: string; barClass: string }[] = [
    { key: 'critical', label: 'Críticos', colorClass: 'text-red-600', barClass: 'bg-red-600' },
    { key: 'alert', label: 'Alertas', colorClass: 'text-amber-500', barClass: 'bg-amber-500' },
    { key: 'positive', label: 'Positivos', colorClass: 'text-green-700', barClass: 'bg-green-700' }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 sm:p-4">
      <div className="flex h-full w-full max-w-[440px] flex-col overflow-hidden bg-white shadow-2xl sm:h-[90vh] sm:rounded-3xl">
        <header className="flex shrink-0 items-center justify-between border-b border-gray-100 px-4 py-3">
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-gray-100"
            aria-label="Voltar"
          >
            <ArrowLeft className="h-5 w-5 text-gray-900" />
          </button>
          <h2 className="font-display text-lg font-bold text-gray-900">Comentários</h2>
          <button
            onClick={onReport}
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-gray-100"
            aria-label="Reportar"
          >
            <Flag className="h-5 w-5 text-gray-800" />
          </button>
        </header>

        <div className="grid shrink-0 grid-cols-3 border-b border-gray-200 px-3">
          {tabs.map((tab) => {
            const active = tab.key === selectedCategory;
            return (
              <button
                key={tab.key}
                onClick={() => onSelectCategory(tab.key)}
                className="flex flex-col items-center pt-2.5"
              >
                <span className={`text-sm font-bold ${tab.colorClass}`}>{tab.label}</span>
                <span
                  className={`mt-2 h-[3px] w-full rounded-full transition-all ${
                    active ? tab.barClass : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
          {filteredComments.length === 0 && (
            <p className="py-12 text-center text-sm text-gray-500">
              Nenhum comentário nesta categoria ainda.
            </p>
          )}
          {filteredComments.map((comment) => {
            const dotColor =
              comment.category === 'critical'
                ? 'bg-red-600'
                : comment.category === 'alert'
                  ? 'bg-amber-500'
                  : 'bg-green-600';

            return (
              <div key={comment.id} className="border-b border-gray-100 pb-3.5 last:border-0">
                <div
                  className={`rounded-2xl transition-colors ${
                    comment.isMarkedDecisor ? 'border border-green-500/70 bg-green-50/75 p-2.5' : 'p-0.5'
                  }`}
                >
                  {comment.isMarkedDecisor && (
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-green-700">
                      <CheckCircle2 className="h-4 w-4 fill-green-600 text-white" />
                      <span>Marcado como decisivo</span>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    <img
                      src={post.imageUrl}
                      alt={post.name}
                      className="h-[72px] w-[72px] shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                          style={{ backgroundColor: comment.avatarBg }}
                        >
                          {comment.authorInitials}
                        </span>
                        <span className="truncate text-xs font-bold text-gray-900">{comment.authorHandle}</span>
                        <span className="text-xs text-gray-400">· {comment.timeAgo}</span>
                        <button
                          onClick={() => onAnalyzeComment(comment)}
                          className="ml-auto rounded-full p-1 text-green-700 hover:bg-green-50"
                          title="Analisar comentário com IA"
                          aria-label="Analisar comentário com IA"
                        >
                          <Sparkles className="h-4 w-4" />
                        </button>
                      </div>
                      <p className="mt-1 text-[13px] leading-snug text-gray-800">{comment.text}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <button
                            onClick={() => onToggleLike(comment)}
                            aria-pressed={comment.isLiked}
                            aria-label={
                              comment.isLiked
                                ? 'Remover marcação útil do comentário'
                                : 'Marcar comentário como útil'
                            }
                            title={comment.isLiked ? 'Remover marcação útil' : 'Marcar comentário como útil'}
                            className="flex items-center gap-1 text-xs font-semibold text-gray-700 hover:text-red-600"
                          >
                            <Heart
                              className={`h-4 w-4 ${
                                comment.isLiked ? 'fill-red-600 text-red-600' : 'text-gray-600'
                              }`}
                            />
                            <span>{comment.likesCount}</span>
                          </button>
                          <button
                            onClick={() => onOpenReply(comment)}
                            className="flex items-center gap-1 text-xs font-semibold text-gray-700 hover:text-gray-900"
                          >
                            <MessageCircle className="h-4 w-4 text-gray-600" />
                            <span>{comment.replies.length}</span>
                          </button>
                        </div>
                        <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <button
                    onClick={() => onToggleDecisor(comment)}
                    className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      comment.isMarkedDecisor
                        ? 'border-green-600 bg-green-50 text-green-800'
                        : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-50'
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span>é um decisor?</span>
                    <ThumbsUp className="h-3.5 w-3.5" />
                  </button>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-gray-800">Decisor</span>
                    <div className="flex -space-x-1.5">
                      {(comment.decisorAvatars.length > 0
                        ? comment.decisorAvatars
                        : [
                            { initials: 'A', bg: '#5C6BC0' },
                            { initials: 'B', bg: '#00897B' },
                            { initials: 'C', bg: '#E53935' }
                          ]
                      )
                        .slice(0, 5)
                        .map((avatar, index) => (
                          <span
                            key={index}
                            className="flex h-5 w-5 items-center justify-center rounded-full border border-white text-[8px] font-bold text-white"
                            style={{ backgroundColor: avatar.bg }}
                          >
                            {avatar.initials}
                          </span>
                        ))}
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <button
                    onClick={() => onOpenReply(comment)}
                    className="flex flex-1 items-center justify-between rounded-full border border-gray-200 bg-gray-100 px-3 py-1.5 text-xs text-gray-500 hover:bg-gray-200/70"
                  >
                    <span>Responder...</span>
                    <Pencil className="h-3.5 w-3.5 text-gray-600" />
                  </button>
                  <button
                    onClick={() => onAnalyzeComment(comment)}
                    className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-gray-900 hover:bg-gray-100"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-green-700" />
                    <span>Análise IA</span>
                  </button>
                  <button
                    onClick={() => onShareComment(comment)}
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-gray-100"
                    aria-label="Compartilhar"
                  >
                    <Share2 className="h-4 w-4 text-gray-700" />
                  </button>
                </div>

                {comment.replies.length > 0 && (
                  <div className="mt-2 ml-3 space-y-2 rounded-xl border border-gray-200 bg-gray-50 p-2.5">
                    {comment.replies.map((reply) => (
                      <div key={reply.id} className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1 text-xs text-gray-700">
                          <p className="font-semibold text-gray-900">
                            {reply.authorName} <span className="font-normal text-gray-400">· {reply.timeAgo}</span>
                          </p>
                          <p>{reply.text}</p>
                        </div>
                        <button
                          onClick={() => onReplyToReply(comment, reply)}
                          className="shrink-0 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-green-800 hover:bg-green-50"
                        >
                          Responder
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <nav className="grid shrink-0 grid-cols-4 border-t border-gray-200 bg-white py-2">
          <button
            onClick={() => {
              onClose();
              onNavigateTab('feed');
            }}
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-500 hover:text-gray-900"
          >
            <Home className="h-5 w-5" />
            <span>Feed</span>
          </button>
          <button className="flex flex-col items-center gap-0.5 text-[11px] font-bold text-red-600">
            <MessageCircle className="h-5 w-5 fill-red-600 text-red-600" />
            <span>Comentários</span>
          </button>
          <button
            onClick={() => {
              onClose();
              onNavigateTab('lists');
            }}
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-500 hover:text-gray-900"
          >
            <Star className="h-5 w-5" />
            <span>Avaliações</span>
          </button>
          <button
            onClick={() => {
              onClose();
              onNavigateTab('profile');
            }}
            className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-500 hover:text-gray-900"
          >
            <User className="h-5 w-5" />
            <span>Perfil</span>
          </button>
        </nav>
      </div>
    </div>
  );
};
