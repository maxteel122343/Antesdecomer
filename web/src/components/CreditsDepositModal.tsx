import React, { useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Copy,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wallet,
  X
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import type { CreditPackage, PixPaymentState, PixTransaction } from '../types';

interface CreditsDepositModalProps {
  credits: number;
  user: User | null;
  packages: CreditPackage[];
  transactions: PixTransaction[];
  pixPayment: PixPaymentState | null;
  isGeneratingPix: boolean;
  isCheckingStatus: boolean;
  errorMessage: string | null;
  onGeneratePix: (packageId: string) => void;
  onCheckStatus: (transactionId: string) => void;
  onClearPixPayment: () => void;
  onOpenAuth: () => void;
  onCopySuccess: () => void;
  onClose: () => void;
}

export const CreditsDepositModal: React.FC<CreditsDepositModalProps> = ({
  credits,
  user,
  packages,
  transactions,
  pixPayment,
  isGeneratingPix,
  isCheckingStatus,
  errorMessage,
  onGeneratePix,
  onCheckStatus,
  onClearPixPayment,
  onOpenAuth,
  onCopySuccess,
  onClose
}) => {
  const [selectedPkgId, setSelectedPkgId] = useState<string>(packages[1]?.id || packages[0]?.id || 'pkg_20');
  const [copied, setCopied] = useState(false);

  const selectedPkg = packages.find((p) => p.id === selectedPkgId) || packages[0];
  const estimatedAnalyses = Math.floor(credits / 5);

  const handleCopyCode = () => {
    if (!pixPayment?.qrCode) return;
    navigator.clipboard?.writeText(pixPayment.qrCode);
    setCopied(true);
    onCopySuccess();
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 className="font-display text-lg font-extrabold text-gray-900">Adicionar Créditos</h2>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Wallet Summary Banner */}
          <div className="flex items-center justify-between rounded-2xl border border-green-200 bg-green-50/90 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1F8A4C] text-white shadow-xs">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium text-green-900/75">Saldo atual</p>
                <p className="font-display text-xl font-extrabold text-gray-900">{credits} créditos</p>
              </div>
            </div>
            <div className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#1F8A4C] shadow-2xs">
              <Sparkles className="h-3.5 w-3.5" />
              <span>≈ {estimatedAnalyses} análises</span>
            </div>
          </div>

          {credits < 5 && !pixPayment && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
              Seus créditos gratuitos de IA acabaram (5 créditos por uso). Recarregue via PIX para continuar analisando fotos e comentários com IA.
            </div>
          )}

          {errorMessage && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {errorMessage}
            </div>
          )}

          {/* Visitor Auth Gate Notice */}
          {!user && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-3.5">
              <div className="text-xs text-gray-700">
                <p className="font-bold text-gray-900">Conta necessária para PIX</p>
                <p className="mt-0.5 text-gray-500">Entre para vincular os créditos à sua conta no Supabase.</p>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#1F8A4C] px-3 py-2 text-xs font-bold text-white hover:bg-green-800"
              >
                <UserCheck className="h-4 w-4" />
                Entrar
              </button>
            </div>
          )}

          {/* Active PIX QR Payment View */}
          {pixPayment ? (
            <div className="space-y-3 rounded-2xl border border-green-200 bg-green-50/40 p-4">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-gray-900">
                  PIX · R$ {pixPayment.amount.toFixed(2).replace('.', ',')} ({pixPayment.credits} créditos)
                </span>
                {pixPayment.status === 'approved' ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-green-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Aprovado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                    <Loader2 className="h-3 w-3 animate-spin" /> Pendente
                  </span>
                )}
              </div>

              {pixPayment.status === 'approved' ? (
                <div className="rounded-xl bg-green-100 p-3 text-center text-xs font-bold text-green-900">
                  Pagamento confirmado! +{pixPayment.credits} créditos já foram adicionados ao seu saldo.
                </div>
              ) : (
                <>
                  {pixPayment.qrCodeBase64 ? (
                    <div className="flex justify-center rounded-xl border border-gray-200 bg-white p-3">
                      <img
                        src={`data:image/png;base64,${pixPayment.qrCodeBase64}`}
                        alt="QR Code PIX Mercado Pago"
                        className="h-44 w-44 object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white text-gray-400">
                      <QrCode className="h-12 w-12" />
                    </div>
                  )}

                  {pixPayment.qrCode && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-semibold text-gray-600">Código PIX Copia e Cola</p>
                      <div className="truncate rounded-xl border border-gray-200 bg-white px-3 py-2 font-mono text-[11px] text-gray-700">
                        {pixPayment.qrCode}
                      </div>
                      <button
                        onClick={handleCopyCode}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1F8A4C] py-2.5 text-xs font-bold text-white hover:bg-green-800"
                      >
                        <Copy className="h-4 w-4" />
                        <span>{copied ? 'Código PIX copiado!' : 'Copiar código PIX'}</span>
                      </button>
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => onCheckStatus(pixPayment.transactionId)}
                      disabled={isCheckingStatus}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white py-2 text-xs font-bold text-gray-800 hover:bg-gray-50 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                      <span>Verificar status</span>
                    </button>
                    <button
                      onClick={onClearPixPayment}
                      className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                    >
                      Trocar pacote
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              {/* Package Selector */}
              <div className="space-y-2.5">
                <p className="text-sm font-bold text-gray-900">Escolha um pacote de créditos</p>
                {packages.map((pkg) => {
                  const isSelected = pkg.id === selectedPkg?.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPkgId(pkg.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                        isSelected
                          ? 'border-[#1F8A4C] bg-green-50/70 ring-1 ring-[#1F8A4C]'
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          isSelected ? 'border-[#1F8A4C]' : 'border-gray-300'
                        }`}
                      >
                        {isSelected && <span className="h-2.5 w-2.5 rounded-full bg-[#1F8A4C]" />}
                      </span>
                      <Sparkles className="h-5 w-5 shrink-0 text-[#1F8A4C]" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-gray-900">{pkg.name}</span>
                          {pkg.bonusLabel && (
                            <span className="rounded-full bg-[#1F8A4C] px-2 py-0.5 text-[10px] font-bold text-white">
                              {pkg.bonusLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500">
                          {pkg.creditsAmount} créditos · {pkg.description}
                        </p>
                      </div>
                      <span className="shrink-0 font-display text-sm font-extrabold text-[#1F8A4C]">
                        R$ {pkg.price.toFixed(2).replace('.', ',')}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Payment Method: PIX Mercado Pago */}
              <div className="space-y-2">
                <p className="text-sm font-bold text-gray-900">Forma de pagamento</p>
                <div className="flex items-center gap-3 rounded-2xl border border-[#1F8A4C] bg-green-50/40 px-3.5 py-3">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-[#1F8A4C]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#1F8A4C]" />
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                    <QrCode className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-gray-900">PIX · Mercado Pago</p>
                    <p className="text-xs text-gray-500">Pagamento instantâneo com QR Code e Copia e Cola</p>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Recent Transactions */}
          {transactions.length > 0 && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Histórico recente PIX</p>
              <div className="space-y-1.5">
                {transactions.slice(0, 4).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-gray-900">+{tx.credits} créditos</span>
                      <span className="ml-2 text-gray-500">R$ {tx.amount.toFixed(2).replace('.', ',')}</span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        tx.status === 'approved'
                          ? 'bg-green-100 text-green-800'
                          : tx.status === 'pending'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-gray-200 text-gray-700'
                      }`}
                    >
                      {tx.status === 'approved' ? 'Aprovado' : tx.status === 'pending' ? 'Pendente' : tx.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Action Footer */}
        <div className="border-t border-gray-100 bg-white px-5 py-3.5">
          {!pixPayment && selectedPkg && (
            <button
              type="button"
              onClick={() => onGeneratePix(selectedPkg.id)}
              disabled={isGeneratingPix}
              className="flex w-full items-center justify-between rounded-2xl bg-[#1F8A4C] px-4 py-3.5 text-sm font-extrabold text-white shadow-md hover:bg-green-800 disabled:opacity-60"
            >
              <span className="flex items-center gap-2">
                {isGeneratingPix && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isGeneratingPix ? 'Gerando PIX...' : 'Confirmar pagamento PIX'}</span>
              </span>
              <span className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-xs">
                <Coins className="h-3.5 w-3.5" />
                {selectedPkg.creditsAmount} créditos
              </span>
            </button>
          )}
          <p className="mt-2 flex items-center justify-center gap-1 text-[11px] text-gray-500">
            <ShieldCheck className="h-3.5 w-3.5 text-[#1F8A4C]" />
            <span>Compra segura via Mercado Pago · Créditos liberados automaticamente.</span>
          </p>
        </div>
      </div>
    </div>
  );
};
