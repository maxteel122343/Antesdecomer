import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Copy,
  Loader2,
  QrCode,
  RefreshCw,
  Sparkles,
  UserRound,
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
  historyError: string | null;
  onGeneratePix: (packageId: string) => void;
  onCheckStatus: (transactionId: string) => void;
  onClearPixPayment: () => void;
  onOpenAuth: () => void;
  onClose: () => void;
}

const formatPrice = (price: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(price);

const statusLabel = (status: string) => {
  if (status === 'approved') return 'Aprovado';
  if (status === 'rejected') return 'Recusado';
  if (status === 'cancelled') return 'Cancelado';
  if (status === 'expired') return 'Expirado';
  return 'Aguardando pagamento';
};

export const CreditsDepositModal: React.FC<CreditsDepositModalProps> = ({
  credits,
  user,
  packages,
  transactions,
  pixPayment,
  isGeneratingPix,
  isCheckingStatus,
  errorMessage,
  historyError,
  onGeneratePix,
  onCheckStatus,
  onClearPixPayment,
  onOpenAuth,
  onClose
}) => {
  const [selectedPackageId, setSelectedPackageId] = useState(packages[1]?.id || packages[0]?.id || '');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  useEffect(() => {
    if (!packages.some((item) => item.id === selectedPackageId)) {
      setSelectedPackageId(packages[1]?.id || packages[0]?.id || '');
    }
  }, [packages, selectedPackageId]);

  const selectedPackage = packages.find((item) => item.id === selectedPackageId);
  const terminalStatus = ['approved', 'rejected', 'cancelled', 'expired'].includes(
    pixPayment?.status || ''
  );
  const canShowQr = Boolean(pixPayment && !terminalStatus);

  const handleCopyCode = async () => {
    if (!pixPayment?.qrCode) return;
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(pixPayment.qrCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError('Não foi possível copiar automaticamente. Selecione e copie o código PIX.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-[440px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-green-700" />
            <h2 id="credits-modal-title" className="font-display text-lg font-extrabold text-gray-900">
              Adicionar créditos
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="flex items-center justify-between rounded-2xl border border-green-200 bg-green-50 px-4 py-3.5">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-green-700 text-white">
                <Coins className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-medium text-green-900/75">Saldo atual</p>
                <p className="font-display text-xl font-extrabold text-gray-900">{credits} créditos</p>
              </div>
            </div>
            <span className="flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-green-800">
              <Sparkles className="h-3.5 w-3.5" />
              ≈ {Math.floor(credits / 5)} análises
            </span>
          </div>

          {credits < 5 && !pixPayment && (
            <p className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900">
              Cada análise com IA usa 5 créditos. Recarregue para continuar.
            </p>
          )}

          {errorMessage && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {errorMessage}
            </p>
          )}

          {!user && (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-3.5">
              <div className="text-xs text-gray-700">
                <p className="font-bold text-gray-900">Entre para comprar créditos</p>
                <p className="mt-0.5 text-gray-500">O saldo e os pagamentos ficam vinculados à sua conta.</p>
              </div>
              <button
                type="button"
                onClick={onOpenAuth}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-green-700 px-3 py-2 text-xs font-bold text-white hover:bg-green-800"
              >
                <UserRound className="h-4 w-4" />
                Entrar
              </button>
            </div>
          )}

          {pixPayment && (
            <section className="space-y-3 rounded-2xl border border-green-200 bg-green-50/40 p-4" aria-live="polite">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-gray-900">
                  PIX · {formatPrice(pixPayment.amount)} · {pixPayment.credits} créditos
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    pixPayment.status === 'approved'
                      ? 'bg-green-700 text-white'
                      : terminalStatus
                        ? 'bg-gray-200 text-gray-700'
                        : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {pixPayment.status === 'approved' && <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />}
                  {statusLabel(pixPayment.status)}
                </span>
              </div>

              {pixPayment.status === 'approved' ? (
                <p className="rounded-xl bg-green-100 p-3 text-center text-xs font-bold text-green-900">
                  Pagamento confirmado. Os créditos foram adicionados ao seu saldo.
                </p>
              ) : canShowQr ? (
                <>
                  {pixPayment.qrCodeBase64 ? (
                    <div className="flex justify-center rounded-xl border border-gray-200 bg-white p-3">
                      <img
                        src={`data:image/png;base64,${pixPayment.qrCodeBase64.replace(/^data:image\/\w+;base64,/, '')}`}
                        alt="QR Code PIX do Mercado Pago"
                        className="h-44 w-44 object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white text-gray-400">
                      <QrCode className="h-12 w-12" aria-hidden="true" />
                    </div>
                  )}

                  <div className="space-y-2">
                    <label htmlFor="pix-copy-code" className="text-[11px] font-semibold text-gray-600">
                      Código PIX Copia e Cola
                    </label>
                    <textarea
                      id="pix-copy-code"
                      readOnly
                      value={pixPayment.qrCode}
                      rows={3}
                      className="w-full resize-none break-all rounded-xl border border-gray-200 bg-white px-3 py-2 font-mono text-[11px] text-gray-700"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-green-700 py-2.5 text-xs font-bold text-white hover:bg-green-800"
                    >
                      <Copy className="h-4 w-4" />
                      {copied ? 'Código PIX copiado!' : 'Copiar código PIX'}
                    </button>
                    {copyError && <p role="alert" className="text-xs text-red-700">{copyError}</p>}
                    {pixPayment.ticketUrl && (
                      <a
                        href={pixPayment.ticketUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block text-center text-xs font-semibold text-green-800 underline"
                      >
                        Abrir no Mercado Pago
                      </a>
                    )}
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onCheckStatus(pixPayment.transactionId)}
                      disabled={isCheckingStatus}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white py-2 text-xs font-bold text-gray-800 hover:bg-gray-50 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                      Verificar pagamento
                    </button>
                    <button
                      type="button"
                      onClick={onClearPixPayment}
                      className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
                    >
                      Outro pacote
                    </button>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <p className="rounded-xl bg-gray-100 p-3 text-center text-xs text-gray-700">
                    Este PIX não está mais ativo. Gere outro para comprar créditos.
                  </p>
                  <button
                    type="button"
                    onClick={onClearPixPayment}
                    className="w-full rounded-xl bg-green-700 py-2.5 text-xs font-bold text-white hover:bg-green-800"
                  >
                    Escolher outro pacote
                  </button>
                </div>
              )}
            </section>
          )}

          {!pixPayment && (
            <>
              <div className="space-y-2.5">
                <p className="text-sm font-bold text-gray-900">Escolha um pacote</p>
                {packages.map((pkg) => {
                  const selected = pkg.id === selectedPackageId;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPackageId(pkg.id)}
                      aria-pressed={selected}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                        selected
                          ? 'border-green-700 bg-green-50/70 ring-1 ring-green-700'
                          : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-green-700' : 'border-gray-300'}`}>
                        {selected && <span className="h-2.5 w-2.5 rounded-full bg-green-700" />}
                      </span>
                      <Sparkles className="h-5 w-5 shrink-0 text-green-700" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-bold text-gray-900">{pkg.name}</span>
                          {pkg.bonusLabel && (
                            <span className="rounded-full bg-green-700 px-2 py-0.5 text-[10px] font-bold text-white">
                              {pkg.bonusLabel}
                            </span>
                          )}
                        </span>
                        <span className="block text-xs text-gray-500">
                          {pkg.creditsAmount} créditos · {pkg.description}
                        </span>
                      </span>
                      <span className="shrink-0 font-display text-sm font-extrabold text-green-800">
                        {formatPrice(pkg.price)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-green-200 bg-green-50/40 px-3.5 py-3">
                <QrCode className="h-5 w-5 text-green-800" />
                <div>
                  <p className="text-sm font-bold text-gray-900">PIX · Mercado Pago</p>
                  <p className="text-xs text-gray-500">Confirmação automática após o pagamento.</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => selectedPackage && onGeneratePix(selectedPackage.id)}
                disabled={!user || !selectedPackage || isGeneratingPix || Boolean(errorMessage)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 py-3 text-sm font-bold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isGeneratingPix ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
                {isGeneratingPix ? 'Gerando PIX...' : `Gerar PIX${selectedPackage ? ` · ${formatPrice(selectedPackage.price)}` : ''}`}
              </button>
            </>
          )}

          {user && (transactions.length > 0 || historyError) && (
            <section className="space-y-2 border-t border-gray-100 pt-3">
              <h3 className="text-xs font-bold text-gray-800">Pagamentos recentes</h3>
              {historyError && (
                <p role="status" className="rounded-lg bg-amber-50 p-2 text-[11px] text-amber-900">
                  Histórico temporariamente indisponível: {historyError}
                </p>
              )}
              {transactions.slice(0, 3).map((transaction) => (
                <div key={transaction.id} className="flex items-center justify-between text-xs text-gray-600">
                  <span>{formatPrice(transaction.amount)} · {transaction.credits} créditos</span>
                  <span className={transaction.status === 'approved' ? 'font-semibold text-green-700' : ''}>
                    {statusLabel(transaction.status)}
                  </span>
                </div>
              ))}
            </section>
          )}

          <p className="text-center text-[10px] leading-relaxed text-gray-500">
            O pagamento é processado pelo Mercado Pago. Os créditos são liberados somente após confirmação do pagamento.
          </p>
        </div>
      </div>
    </div>
  );
};
