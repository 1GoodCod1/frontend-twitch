import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface WinnerModalTimerProps {
  wonAt: string | null | undefined;
  responseMessage: string | null | undefined;
  respondedAt: string | null | undefined;
  /** Показывать таймер только когда модалка открыта и ответ ещё не получен */
  active: boolean;
  /** legacy — панель стримера, soft — публичная тема «мягкий вечер». */
  tone?: 'legacy' | 'soft';
}

/**
 * Отдельный компонент для таймера в модалке победителя.
 * Обновляется раз в секунду только сам — не тянет за собой ре-рендер всей модалки и чата.
 */
export default function WinnerModalTimer({ wonAt, responseMessage, respondedAt, active, tone = 'legacy' }: WinnerModalTimerProps) {
  const { t } = useTranslation();
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!active || responseMessage || respondedAt) return;
    const interval = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(interval);
  }, [active, responseMessage, respondedAt]);

  const soft = tone === 'soft';
  const responded = !!responseMessage || !!respondedAt;
  if (responded) {
    return (
      <div
        className={
          soft
            ? 'inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/12 px-3.5 py-1.5 font-num text-sm font-bold text-emerald-400'
            : 'rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-4 py-2 font-mono text-sm font-semibold text-emerald-300 shadow-[0_0_20px_-4px_rgba(16,185,129,0.35)]'
        }
      >
        <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
        <span>{t('winnerModalTimer.responseReceived')}</span>
      </div>
    );
  }

  const start = wonAt ? new Date(wonAt).getTime() : Date.now();
  const elapsed = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const m = Math.floor(elapsed / 60);
  const s = elapsed % 60;
  const label = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

  return (
    <div
      className={
        soft
          ? 'inline-flex items-center gap-2 rounded-lg border border-rose/30 bg-rose/12 px-3.5 py-1.5 font-num text-sm font-bold tabular-nums text-rose'
          : 'rounded-xl border border-red-500/35 bg-red-500/15 px-4 py-2 font-mono text-sm font-semibold text-red-300 shadow-[0_0_24px_-4px_rgba(239,68,68,0.4)]'
      }
    >
      <span
        className={`inline-block h-2 w-2 shrink-0 animate-pulse rounded-full ${soft ? 'bg-rose' : 'bg-red-400'}`}
      />
      <span>{label}</span>
    </div>
  );
}
