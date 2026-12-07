import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Clock, LogIn, X } from 'lucide-react';
import type { FoodCalendarEntry } from '../types';

interface CalendarModalProps {
  entries: FoodCalendarEntry[];
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenAuth: () => void;
  onClose: () => void;
}

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const CalendarModal: React.FC<CalendarModalProps> = ({
  entries,
  isAuthenticated,
  isLoading,
  error,
  onRetry,
  onOpenAuth,
  onClose
}) => {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => new Date());

  const entryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      const key = dateKey(new Date(entry.createdAt));
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [entries]);

  const days = useMemo(() => {
    const firstWeekday = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth(),
      1
    ).getDay();
    const startOffset = (firstWeekday + 6) % 7;
    const dayCount = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + 1,
      0
    ).getDate();
    return Array.from({ length: startOffset + dayCount }, (_, index) =>
      index < startOffset ? null : index - startOffset + 1
    );
  }, [visibleMonth]);

  const selectedEntries = useMemo(
    () =>
      entries
        .filter((entry) => dateKey(new Date(entry.createdAt)) === dateKey(selectedDate))
        .sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)),
    [entries, selectedDate]
  );

  const changeMonth = (amount: number) => {
    const nextMonth = new Date(
      visibleMonth.getFullYear(),
      visibleMonth.getMonth() + amount,
      1
    );
    setVisibleMonth(nextMonth);
    setSelectedDate(nextMonth);
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-3"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="food-calendar-title"
        className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-green-700" />
            <h2 id="food-calendar-title" className="font-display text-lg font-bold text-gray-900">
              Calendário de posts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-gray-500 hover:bg-gray-100"
            aria-label="Fechar calendário"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="min-h-0 overflow-y-auto p-4">
          {!isAuthenticated ? (
            <div className="rounded-2xl border border-green-100 bg-green-50 p-4 text-center">
              <p className="text-sm font-semibold text-gray-800">
                Entre na sua conta para ver seus posts no calendário.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-green-700 px-4 py-2 text-sm font-bold text-white hover:bg-green-800"
              >
                <LogIn className="h-4 w-4" />
                Entrar
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => changeMonth(-1)}
                  className="rounded-full p-2 hover:bg-gray-100"
                  aria-label="Mês anterior"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <h3 className="font-bold capitalize text-gray-900">
                  {visibleMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
                </h3>
                <button
                  type="button"
                  onClick={() => changeMonth(1)}
                  className="rounded-full p-2 hover:bg-gray-100"
                  aria-label="Próximo mês"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-gray-500">
                {['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((day) => (
                  <span key={day} className="py-1">{day}</span>
                ))}
                {days.map((day, index) => {
                  if (day === null) return <span key={`empty-${index}`} />;
                  const date = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day);
                  const key = dateKey(date);
                  const isSelected = key === dateKey(selectedDate);
                  const hasPosts = Boolean(entryCounts.get(key));
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedDate(date)}
                      aria-pressed={isSelected}
                      aria-label={`${date.toLocaleDateString('pt-BR')}${hasPosts ? `, ${entryCounts.get(key)} posts` : ''}`}
                      className={`relative mx-auto flex h-9 w-9 items-center justify-center rounded-full text-xs ${
                        isSelected
                          ? 'bg-green-700 font-bold text-white'
                          : 'text-gray-800 hover:bg-green-50'
                      }`}
                    >
                      {day}
                      {hasPosts && (
                        <span
                          className={`absolute bottom-1 h-1 w-1 rounded-full ${
                            isSelected ? 'bg-white' : 'bg-green-600'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 border-t border-gray-100 pt-3">
                <h3 className="text-sm font-bold capitalize text-gray-900">
                  {selectedDate.toLocaleDateString('pt-BR', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric'
                  })}
                </h3>

                {isLoading ? (
                  <p className="mt-3 text-xs text-gray-500" role="status">Carregando posts...</p>
                ) : error ? (
                  <div className="mt-3 rounded-xl bg-red-50 p-3 text-xs text-red-700" role="alert">
                    <p>{error}</p>
                    <button type="button" onClick={onRetry} className="mt-2 font-bold underline">
                      Tentar novamente
                    </button>
                  </div>
                ) : selectedEntries.length ? (
                  <div className="mt-2 space-y-2">
                    {selectedEntries.map((entry) => (
                      <article key={entry.id} className="flex gap-3 rounded-xl border border-gray-100 p-2.5">
                        {entry.imageUrl ? (
                          <img
                            src={entry.imageUrl}
                            alt=""
                            className="h-14 w-14 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-green-50">
                            <CalendarDays className="h-5 w-5 text-green-700" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <h4 className="truncate text-sm font-bold text-gray-900">{entry.title}</h4>
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-gray-500">
                            <Clock className="h-3 w-3" />
                            {new Date(entry.createdAt).toLocaleTimeString('pt-BR', {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit'
                            })}
                          </p>
                          <p className="mt-1 text-[10px] text-gray-600">
                            {[entry.caloriesKcal !== undefined ? `${Math.round(entry.caloriesKcal)} kcal` : null,
                              entry.proteinG !== undefined ? `${entry.proteinG.toFixed(1)} g proteína` : null]
                              .filter(Boolean)
                              .join(' · ') || 'Dados nutricionais não registrados'}
                          </p>
                          {(entry.caloriesKcal !== undefined || entry.proteinG !== undefined) && (
                            <p className="text-[9px] text-gray-400">
                              Dados do post; podem ser estimados ou por 100 g.
                            </p>
                          )}
                        </div>
                      </article>
                    ))}
                    <p className="text-[10px] leading-relaxed text-gray-400">
                      O calendário registra publicações; não confirma que o alimento foi consumido.
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 rounded-xl bg-gray-50 p-3 text-xs text-gray-500">
                    Nenhum post registrado neste dia.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
};
