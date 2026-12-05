import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Home,
  Info,
  MessageCircle,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  User,
  Utensils,
  X
} from 'lucide-react';
import type { ChatMessage } from '../types';

interface ChatAiModalProps {
  messages: ChatMessage[];
  isThinking: boolean;
  credits?: number;
  onOpenCredits?: () => void;
  onSendMessage: (text: string, imageFile?: File | null) => void;
  onNavigateTab: (tab: 'feed' | 'explore' | 'meals' | 'profile') => void;
  onClose: () => void;
}

export const ChatAiModal: React.FC<ChatAiModalProps> = ({
  messages,
  isThinking,
  credits = 50,
  onOpenCredits,
  onSendMessage,
  onNavigateTab,
  onClose
}) => {
  const [draft, setDraft] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreview, setPendingPreview] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isThinking]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setPendingFile(f);
    setPendingPreview(URL.createObjectURL(f));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() && !pendingFile) return;
    onSendMessage(draft.trim(), pendingFile);
    setDraft('');
    setPendingFile(null);
    setPendingPreview(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 sm:p-4">
      <div className="flex h-full w-full max-w-[440px] flex-col bg-[#F9FAFB] shadow-2xl sm:h-[92vh] sm:overflow-hidden sm:rounded-3xl">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-gray-200 bg-white px-4 py-3">
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-gray-100"
            aria-label="Voltar"
          >
            <ArrowLeft className="h-5 w-5 text-gray-900" />
          </button>
          <h2 className="font-display text-lg font-bold text-gray-900">Chat com IA</h2>
          <button
            onClick={onOpenCredits}
            className="flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2.5 py-1 text-xs font-extrabold text-[#1F8A4C] hover:bg-green-100"
            title="Adicionar créditos via PIX"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>{credits}</span>
          </button>
        </header>

        {/* Messages */}
        <div className="flex-1 space-y-4 overflow-y-auto px-3.5 py-3">
          <div className="flex justify-center">
            <span className="rounded-full bg-gray-200/75 px-3.5 py-1 text-xs font-medium text-gray-600">
              Hoje
            </span>
          </div>

          {messages.map((m) =>
            m.isFromUser ? (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[82%] rounded-2xl rounded-br-md bg-[#1F8A4C] px-3.5 py-2.5 text-white shadow-sm">
                  {m.imageUrl && (
                    <img
                      src={m.imageUrl}
                      alt="Foto enviada"
                      className="mb-2 h-32 w-full rounded-xl object-cover"
                    />
                  )}
                  <p className="text-sm leading-snug">{m.text}</p>
                  <div className="mt-1 flex items-center justify-end gap-1 text-[11px] text-white/85">
                    <span>{m.timestampLabel}</span>
                    <CheckCheck className="h-3.5 w-3.5" />
                  </div>
                </div>
              </div>
            ) : (
              <div key={m.id} className="relative pt-2.5 pr-2">
                <div className="ml-2.5 rounded-2xl border border-gray-200 bg-white p-4 pl-5 shadow-xs">
                  <div className="flex items-center gap-1.5 pl-6">
                    <h3 className="font-display text-base font-bold text-gray-900">Resposta da IA</h3>
                    <ShieldCheck className="h-4 w-4 text-[#1F8A4C]" />
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-gray-800">{m.text}</p>

                  {m.possibleCauses && m.possibleCauses.length > 0 && (
                    <div className="mt-3.5">
                      <p className="text-sm font-bold text-gray-900">Possíveis causas</p>
                      <ul className="mt-1.5 space-y-1.5 text-[13px] text-gray-800">
                        {m.possibleCauses.map((c, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="font-bold">•</span>
                            <span>{c}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {typeof m.accuracyPercent === 'number' && (
                    <div className="mt-3.5 border-t border-gray-100 pt-3">
                      <p className="text-sm font-bold text-gray-900">
                        Nível de precisão da análise:{' '}
                        <span className="text-[#1F8A4C]">{m.accuracyPercent}%</span>
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        Essa é uma estimativa baseada em dados científicos e no perfil do alimento.
                      </p>
                    </div>
                  )}

                  {m.recommendations && m.recommendations.length > 0 && (
                    <div className="mt-3.5 border-t border-gray-100 pt-3">
                      <p className="text-sm font-bold text-gray-900">Recomendações</p>
                      <ul className="mt-1.5 space-y-1.5 text-[13px] text-gray-800">
                        {m.recommendations.map((r, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#1F8A4C] text-white">
                              <Check className="h-2.5 w-2.5" />
                            </span>
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <p className="mt-2 text-right text-[11px] text-gray-400">{m.timestampLabel}</p>
                  <div className="mt-2 flex items-center gap-1.5 border-t border-gray-100 pt-2 text-[11px] text-gray-500">
                    <Info className="h-3.5 w-3.5 shrink-0" />
                    <span>Essa resposta não substitui orientação médica ou nutricional profissional.</span>
                  </div>
                </div>

                {/* Top-left green sparkle badge */}
                <span className="absolute top-0 left-0 flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-[#1F8A4C] text-white shadow">
                  <Sparkles className="h-5 w-5" />
                </span>
              </div>
            )
          )}
          <div ref={listEndRef} />
        </div>

        {/* Thinking + Input + Bottom Nav */}
        <div className="bg-[#F9FAFB] pt-1">
          {isThinking && (
            <div className="flex items-center justify-end gap-1.5 px-5 pb-1 text-xs font-medium text-gray-600">
              <Sparkles className="h-3.5 w-3.5 text-[#1F8A4C]" />
              <span>IA está pensando...</span>
            </div>
          )}

          {pendingPreview && (
            <div className="mx-3.5 mb-1.5 flex items-center gap-2 rounded-xl border border-gray-200 bg-white p-1.5">
              <img src={pendingPreview} alt="Prévia" className="h-10 w-10 rounded-lg object-cover" />
              <span className="flex-1 text-xs font-medium text-gray-700">Foto pronta para envio</span>
              <button
                onClick={() => {
                  setPendingFile(null);
                  setPendingPreview(null);
                }}
                className="rounded-full p-1 hover:bg-gray-100"
              >
                <X className="h-4 w-4 text-gray-600" />
              </button>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="mx-3.5 mb-2 flex items-center gap-2 rounded-full border border-gray-200 bg-white px-2.5 py-1.5 shadow-sm"
          >
            <label
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#1F8A4C] hover:bg-green-50"
              title="Enviar foto do alimento"
            >
              <Plus className="h-6 w-6" />
              <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
            </label>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Digite sua pergunta..."
              className="flex-1 bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
            />
            <button
              type="submit"
              disabled={isThinking || (!draft.trim() && !pendingFile)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1F8A4C] text-white hover:bg-green-800 disabled:opacity-50"
              aria-label="Enviar"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>

          <nav className="grid grid-cols-5 border-t border-gray-200 bg-white py-2">
            <button
              onClick={() => {
                onClose();
                onNavigateTab('feed');
              }}
              className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-500 hover:text-gray-900"
            >
              <Home className="h-5 w-5" />
              <span>Início</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onNavigateTab('explore');
              }}
              className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-500 hover:text-gray-900"
            >
              <Search className="h-5 w-5" />
              <span>Explorar</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onNavigateTab('meals');
              }}
              className="flex flex-col items-center gap-0.5 text-[11px] font-medium text-gray-500 hover:text-gray-900"
            >
              <Utensils className="h-5 w-5" />
              <span>Refeições</span>
            </button>
            <button className="flex flex-col items-center gap-0.5 text-[11px] font-bold text-[#1F8A4C]">
              <MessageCircle className="h-5 w-5 fill-[#1F8A4C] text-[#1F8A4C]" />
              <span>Chat com IA</span>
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
    </div>
  );
};
