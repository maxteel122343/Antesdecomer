import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart2,
  Camera,
  History,
  Image,
  Info,
  Lightbulb,
  LogOut,
  QrCode,
  Search,
  Shield,
  ShieldCheck,
  Upload,
  User as UserIcon,
  Utensils,
  X,
  Zap
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { ExternalFoodRecord, PersonalListItem } from '../types';
import { signInWeb, signOutWeb, signUpWeb, uploadProfileAvatar } from '../lib/supabase';
import { searchFoodDatabasesWeb } from '../lib/foodDatabases';

export const AuthModal: React.FC<{
  user: User | null;
  points: number;
  onUserUpdated: (user: User) => void;
  onClose: () => void;
  onStatus: (msg: string) => void;
}> = ({ user, points, onUserUpdated, onClose, onStatus }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState('');
  const [err, setErr] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      if (isRegister) {
        await signUpWeb(email, password, name);
        onStatus('Conta criada com sucesso!');
      } else {
        await signInWeb(email, password);
        onStatus('Login realizado no Supabase!');
      }
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Erro na autenticação.');
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !user) return;

    setAvatarBusy(true);
    setAvatarError('');
    try {
      const updatedUser = await uploadProfileAvatar(file, user);
      onUserUpdated(updatedUser);
      onStatus('Foto do perfil atualizada.');
    } catch (error) {
      setAvatarError(error instanceof Error ? error.message : 'Não foi possível salvar a foto do perfil.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const displayName = user
    ? (user.user_metadata?.display_name as string | undefined) || user.email || 'Usuário'
    : '';
  const avatarUrl = user?.user_metadata?.avatar_url as string | undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Conta e perfil</h2>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {user ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-gray-200 p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-100 text-lg font-bold text-green-800">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={`Foto de ${displayName}`} className="h-full w-full object-cover" />
                  ) : (
                    displayName.slice(0, 1).toUpperCase()
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-gray-900">{displayName}</p>
                  <p className="truncate text-xs text-gray-500">{user.email}</p>
                  <label className="mt-1 inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-green-700 hover:text-green-800">
                    <Upload className="h-3.5 w-3.5" />
                    {avatarBusy ? 'Enviando foto...' : 'Alterar foto'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      disabled={avatarBusy}
                      onChange={handleAvatarChange}
                    />
                  </label>
                </div>
              </div>
              {avatarError && <p className="mt-2 text-xs text-red-600">{avatarError}</p>}
              <p className="mt-2 text-xs font-bold text-green-700">{points} pontos de leitura consciente</p>
            </div>
            <button
              onClick={async () => {
                await signOutWeb();
                onStatus('Sessão encerrada.');
                onClose();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 py-2.5 text-sm font-bold text-gray-800 hover:bg-gray-50"
            >
              <LogOut className="h-4 w-4" />
              Sair da conta
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3">
            {isRegister && (
              <input
                type="text"
                placeholder="Nome de exibição"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
                required
              />
            )}
            <input
              type="email"
              placeholder="E-mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
              required
            />
            <input
              type="password"
              placeholder="Senha (mínimo 6 caracteres)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm"
              minLength={6}
              required
            />
            {err && <p className="text-xs text-red-600">{err}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-green-700 py-2.5 text-sm font-bold text-white hover:bg-green-800 disabled:opacity-50"
            >
              {busy ? 'Processando...' : isRegister ? 'Criar Conta' : 'Entrar'}
            </button>
            <button
              type="button"
              onClick={() => setIsRegister(!isRegister)}
              className="w-full text-center text-xs font-semibold text-green-700 hover:underline"
            >
              {isRegister ? 'Já tenho conta — Entrar' : 'Não tem conta? Criar agora'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export const ScannerModal: React.FC<{
  onFileSelected: (file: File) => void;
  onOpenHistory: () => void;
  onOpenProfile: () => void;
  onOpenFoodDb: () => void;
  onOpenNutritionChat: () => void;
  onOpenChatAi: () => void;
  onClose: () => void;
}> = ({
  onFileSelected,
  onOpenHistory,
  onOpenProfile,
  onOpenFoodDb,
  onOpenNutritionChat,
  onOpenChatAi,
  onClose
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraErr, setCameraErr] = useState<string | null>(null);
  const [flashOn, setFlashOn] = useState(false);
  const [tipOpen, setTipOpen] = useState(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: 'environment' } })
        .then((s) => {
          stream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            setCameraReady(true);
          }
        })
        .catch(() => {
          setCameraErr('Câmera do navegador indisponível. Use Galeria abaixo ou envie uma imagem.');
        });
    } else {
      setCameraErr('Câmera indisponível neste navegador. Selecione da Galeria abaixo.');
    }

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const captureFromVideo = () => {
    const video = videoRef.current;
    if (!video || !cameraReady) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          onFileSelected(new File([blob], `scan_${Date.now()}.jpg`, { type: 'image/jpeg' }));
          onClose();
        }
      },
      'image/jpeg',
      0.88
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-0 sm:p-4">
      <div className="relative flex h-full w-full max-w-[440px] flex-col justify-between overflow-hidden bg-[#121614] text-white shadow-2xl sm:h-[92vh] sm:rounded-3xl">
        {/* Live Camera Feed */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`absolute inset-0 h-full w-full object-cover ${flashOn ? 'brightness-125' : ''}`}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/80" />

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between px-4 pt-4">
          <button
            onClick={() => setFlashOn(!flashOn)}
            className={`flex h-10 w-10 items-center justify-center rounded-full bg-white/15 backdrop-blur-xs ${
              flashOn ? 'text-green-400' : 'text-white'
            }`}
            aria-label="Flash"
          >
            <Zap className="h-5 w-5" />
          </button>
          <div className="text-center">
            <p className="font-display text-base font-bold">Escanear Alimento</p>
            <p className="text-xs text-white/75">Posicione o alimento no centro</p>
          </div>
          <button
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Center Green Recognition Frame */}
        <div className="relative z-10 mx-6 my-4 flex flex-1 items-center justify-center">
          <div className="relative flex h-72 w-full flex-col justify-between overflow-hidden rounded-2xl border-2 border-green-500/90 bg-black/15 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <span className="h-2 w-2 rounded-full bg-green-400" />
                <span>{cameraReady ? 'Câmera pronta ao vivo' : 'Modo foto/galeria'}</span>
              </div>
              <span className="rounded-full bg-green-700 px-2.5 py-0.5 text-[11px] font-bold">
                Nutrita · 5 créditos
              </span>
            </div>

            {/* Laser bar */}
            <div className="h-0.5 w-full animate-pulse bg-gradient-to-r from-transparent via-green-400 to-transparent shadow-[0_0_10px_#4ADE80]" />

            {cameraErr ? (
              <p className="rounded-xl bg-black/65 px-3 py-2 text-center text-xs text-white/90">
                {cameraErr}
              </p>
            ) : (
              <p className="self-center rounded-full bg-black/55 px-3 py-1 text-[11px] text-white/85">
                Identificação automática de ingredientes
              </p>
            )}
          </div>
        </div>

        {/* Bottom Controls */}
        <div className="relative z-10 space-y-3 pb-2">
          {tipOpen && (
            <p className="mx-5 rounded-xl bg-black/75 px-3 py-2 text-center text-xs text-white/90">
              Dica: centralize o prato com boa iluminação para identificação precisa dos ingredientes.
            </p>
          )}

          {/* 4 Quick Circle Actions */}
          <div className="grid grid-cols-4 px-6 text-center text-[11px]">
            <label className="flex cursor-pointer flex-col items-center gap-1">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
                <Image className="h-5 w-5" />
              </span>
              <span>Galeria</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    onFileSelected(f);
                    onClose();
                  }
                }}
              />
            </label>
            <button onClick={() => setTipOpen(!tipOpen)} className="flex flex-col items-center gap-1">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
                <Lightbulb className="h-5 w-5" />
              </span>
              <span>Dicas</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onOpenNutritionChat();
              }}
              className="flex flex-col items-center gap-1"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
                <Info className="h-5 w-5" />
              </span>
              <span>Informações</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onOpenHistory();
              }}
              className="flex flex-col items-center gap-1"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
                <History className="h-5 w-5" />
              </span>
              <span>Histórico</span>
            </button>
          </div>

          {/* Shutter Row */}
          <div className="flex items-center justify-evenly px-4">
            <button
              onClick={() => {
                onClose();
                onOpenFoodDb();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-xs font-semibold"
            >
              <Utensils className="h-4 w-4 text-green-400" />
              <span>Nutrição</span>
              <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
            </button>

            {cameraReady ? (
              <button
                onClick={captureFromVideo}
                className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-green-500 bg-white text-green-700 shadow-lg hover:scale-105"
                aria-label="Tirar foto"
              >
                <Camera className="h-7 w-7" />
              </button>
            ) : (
              <label className="flex h-16 w-16 cursor-pointer items-center justify-center rounded-full border-4 border-green-500 bg-white text-green-700 shadow-lg hover:scale-105">
                <Upload className="h-7 w-7" />
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      onFileSelected(f);
                      onClose();
                    }
                  }}
                />
              </label>
            )}

            <button
              onClick={() => {
                onClose();
                onOpenChatAi();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3 py-2 text-xs font-semibold"
            >
              <BarChart2 className="h-4 w-4 text-white" />
              <span>Análise</span>
              <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
            </button>
          </div>

          {/* Bottom Nav */}
          <nav className="grid grid-cols-3 bg-black/70 py-2 text-[11px]">
            <button className="flex flex-col items-center gap-0.5 font-bold text-green-400">
              <QrCode className="h-5 w-5" />
              <span>Escanear</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onOpenHistory();
              }}
              className="flex flex-col items-center gap-0.5 text-white/80 hover:text-white"
            >
              <History className="h-5 w-5" />
              <span>Histórico</span>
            </button>
            <button
              onClick={() => {
                onClose();
                onOpenProfile();
              }}
              className="flex flex-col items-center gap-0.5 text-white/80 hover:text-white"
            >
              <UserIcon className="h-5 w-5" />
              <span>Perfil</span>
            </button>
          </nav>
        </div>
      </div>
    </div>
  );
};

export const PersonalListsModal: React.FC<{
  items: PersonalListItem[];
  onClose: () => void;
}> = ({ items, onClose }) => {
  const [tab, setTab] = useState<'good' | 'bad'>('good');
  const filtered = items.filter((i) => i.decision === tab);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 p-4">
          <h2 className="font-display text-lg font-bold">Minhas Listas Pessoais</h2>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-gray-200">
          <button
            onClick={() => setTab('good')}
            className={`flex items-center justify-center gap-1.5 py-3 text-xs font-bold ${
              tab === 'good' ? 'border-b-2 border-green-700 text-green-800' : 'text-gray-500'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Lista Verde ({items.filter((i) => i.decision === 'good').length})
          </button>
          <button
            onClick={() => setTab('bad')}
            className={`flex items-center justify-center gap-1.5 py-3 text-xs font-bold ${
              tab === 'bad' ? 'border-b-2 border-red-600 text-red-700' : 'text-gray-500'
            }`}
          >
            <Shield className="h-4 w-4" />
            Lista Vermelha ({items.filter((i) => i.decision === 'bad').length})
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {filtered.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-500">
              Nenhum alimento nesta lista ainda.
            </p>
          ) : (
            filtered.map((item) => (
              <div
                key={item.foodId}
                className={`flex items-center gap-3 rounded-xl border p-2.5 ${
                  item.decision === 'good' ? 'border-green-500 bg-green-50/50' : 'border-red-500 bg-red-50/50'
                }`}
              >
                <img src={item.imageUrl} alt={item.foodName} className="h-14 w-14 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-gray-900">{item.foodName}</p>
                  <p className="truncate text-xs text-gray-500">{item.nutritionTags.join(' · ')}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const FoodDbSearchModal: React.FC<{
  onSelectRecord: (rec: ExternalFoodRecord, imageFile?: File) => void | Promise<void>;
  onClose: () => void;
}> = ({ onSelectRecord, onClose }) => {
  const [query, setQuery] = useState('cheeseburger');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ExternalFoodRecord[]>([]);
  const [sourceFilter, setSourceFilter] = useState<'all' | ExternalFoodRecord['source']>('all');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [postImage, setPostImage] = useState<File | null>(null);
  const [postImagePreview, setPostImagePreview] = useState<string | null>(null);
  const postImagePreviewRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (postImagePreviewRef.current) URL.revokeObjectURL(postImagePreviewRef.current);
  }, []);

  const handlePostImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    event.target.value = '';
    if (postImagePreviewRef.current) URL.revokeObjectURL(postImagePreviewRef.current);
    postImagePreviewRef.current = file ? URL.createObjectURL(file) : null;
    setPostImage(file);
    setPostImagePreview(postImagePreviewRef.current);
  };

  const runSearch = async (q: string, source = sourceFilter) => {
    setLoading(true);
    setSearchError(null);
    try {
      const data = await searchFoodDatabasesWeb(q, source);
      setResults(data);
    } catch (error) {
      setResults([]);
      setSearchError(
        error instanceof Error ? error.message : 'Não foi possível consultar as bases de alimentos.'
      );
    } finally {
      setLoading(false);
    }
  };
  const filteredResults = results.filter(
    (result) => sourceFilter === 'all' || result.source === sourceFilter
  );

  useEffect(() => {
    runSearch('cheeseburger');
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(query);
  };

  const handleSourceChange = (source: 'all' | ExternalFoodRecord['source']) => {
    setSourceFilter(source);
    if (query.trim()) void runSearch(query, source);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-gray-100 p-4">
          <h2 className="font-display text-lg font-bold">Open Food Facts & USDA</h2>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSearch} className="space-y-2 p-4 pb-2">
          <div className="flex gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar alimento..."
              className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              className="flex items-center justify-center rounded-xl bg-green-700 px-4 text-white hover:bg-green-800"
              aria-label="Pesquisar alimentos"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
          <label className="flex items-center justify-between gap-2 text-xs text-gray-600">
            Mostrar resultados de
            <select
              value={sourceFilter}
              onChange={(event) =>
                handleSourceChange(event.target.value as 'all' | ExternalFoodRecord['source'])
              }
              className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs text-gray-800"
            >
              <option value="all">Todas as APIs</option>
              <option value="Open Food Facts">Open Food Facts</option>
              <option value="USDA FoodData">USDA FoodData</option>
            </select>
          </label>
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-gray-300 p-2.5">
            {postImagePreview && (
              <img src={postImagePreview} alt="Prévia da foto do post" className="h-12 w-12 rounded-lg object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <label htmlFor="food-api-post-image" className="cursor-pointer text-xs font-bold text-green-800">
                {postImage ? 'Trocar foto do post' : 'Adicionar foto ao post (opcional)'}
              </label>
              <p className="mt-0.5 text-[10px] text-gray-500">
                A foto escolhida substitui a imagem da API; sem foto, mostramos apenas o nome do alimento.
              </p>
            </div>
            <input
              id="food-api-post-image"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={handlePostImageChange}
            />
          </div>
        </form>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {loading && <p className="py-8 text-center text-sm text-gray-500">Consultando bases...</p>}
          {searchError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{searchError}</p>}
          {!loading && !searchError && filteredResults.length === 0 && (
            <p className="py-6 text-center text-sm text-gray-500">Nenhum resultado para esta fonte.</p>
          )}
          {!loading &&
            filteredResults.map((r) => (
              <button
                key={`${r.source}_${r.externalId}`}
                onClick={() => {
                  void onSelectRecord(r, postImage || undefined);
                  onClose();
                }}
                className="w-full rounded-xl border border-gray-200 p-3 text-left hover:bg-gray-50"
              >
                <div className="flex items-center gap-3">
                  {r.imageUrl && (
                    <img src={r.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-800">
                        {r.source}
                      </span>
                      {r.nutriScore && <span className="text-[11px] font-bold text-green-700">Nutri-Score {r.nutriScore}</span>}
                    </div>
                    <p className="mt-1 text-sm font-bold text-gray-900">{r.name}</p>
                    <p className="text-xs text-gray-500">
                      {r.brand} · {r.caloriesPer100g ?? '-'} kcal/100g · Sódio {r.sodiumMgPer100g ?? '-'} mg
                    </p>
                  </div>
                </div>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
};
