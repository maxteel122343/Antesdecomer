import React, { useState } from 'react';
import {
  Camera,
  CloudCheck,
  CloudOff,
  LogOut,
  Search,
  Shield,
  ShieldCheck,
  Upload,
  X
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { ExternalFoodRecord, PersonalListItem } from '../types';
import { isSupabaseConfigured, signInWeb, signOutWeb, signUpWeb } from '../lib/supabase';
import { searchFoodDatabasesWeb } from '../lib/foodDatabases';

export const AuthModal: React.FC<{
  user: User | null;
  points: number;
  onClose: () => void;
  onStatus: (msg: string) => void;
}> = ({ user, points, onClose, onStatus }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Conta & Sincronização Supabase</h2>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          className={`mt-3 flex items-center gap-2.5 rounded-xl border p-3 text-xs ${
            isSupabaseConfigured
              ? 'border-green-600 bg-green-50 text-green-900'
              : 'border-red-500 bg-red-50 text-red-900'
          }`}
        >
          {isSupabaseConfigured ? <CloudCheck className="h-5 w-5 shrink-0" /> : <CloudOff className="h-5 w-5 shrink-0" />}
          <span>
            {isSupabaseConfigured
              ? 'Conectado ao Supabase (Auth, Postgres, Storage, Realtime)'
              : 'Configure VITE_SUPABASE_ANON_KEY no .env para persistência na nuvem.'}
          </span>
        </div>

        {user ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-gray-200 p-4">
              <p className="font-bold text-gray-900">
                {(user.user_metadata?.display_name as string) || user.email}
              </p>
              <p className="text-xs text-gray-500">{user.email}</p>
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
  onClose: () => void;
}> = ({ onFileSelected, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Escanear Alimento</h2>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-1 text-xs text-gray-500">
          Envie uma foto ou capture pela câmera. O app envia ao Supabase Storage + Cloudflare Workers AI (@cf/microsoft/resnet-50 e @cf/meta/llama-3.2-11b-vision-instruct).
        </p>

        <div className="mt-4 grid gap-3">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-green-700 px-4 py-3 text-sm font-bold text-white hover:bg-green-800">
            <Camera className="h-5 w-5" />
            <span>Tirar foto (Câmera)</span>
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

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-gray-300 bg-gray-50 px-4 py-3 text-sm font-bold text-gray-800 hover:bg-gray-100">
            <Upload className="h-5 w-5" />
            <span>Enviar imagem do PC / Galeria</span>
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
  onSelectRecord: (rec: ExternalFoodRecord) => void;
  onClose: () => void;
}> = ({ onSelectRecord, onClose }) => {
  const [query, setQuery] = useState('cheeseburger');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ExternalFoodRecord[]>([]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await searchFoodDatabasesWeb(query);
      setResults(data);
    } finally {
      setLoading(false);
    }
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

        <form onSubmit={handleSearch} className="flex gap-2 p-4 pb-2">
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
          >
            <Search className="h-4 w-4" />
          </button>
        </form>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {loading && <p className="py-8 text-center text-sm text-gray-500">Consultando bases...</p>}
          {!loading &&
            results.map((r) => (
              <button
                key={`${r.source}_${r.externalId}`}
                onClick={() => {
                  onSelectRecord(r);
                  onClose();
                }}
                className="w-full rounded-xl border border-gray-200 p-3 text-left hover:bg-gray-50"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-green-50 px-2 py-0.5 text-[10px] font-bold text-green-800">
                    {r.source}
                  </span>
                  {r.nutriScore && <span className="text-[11px] font-bold text-green-700">Nutri-Score {r.nutriScore}</span>}
                </div>
                <p className="mt-1 text-sm font-bold text-gray-900">{r.name}</p>
                <p className="text-xs text-gray-500">
                  {r.brand} · {r.caloriesPer100g ?? '-'} kcal/100g · Sódio {r.sodiumMgPer100g ?? '-'} mg
                </p>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
};
