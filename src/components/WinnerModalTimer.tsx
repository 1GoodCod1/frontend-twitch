import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface WinnerModalTimerProps {
  wonAt: string | null | undefined;
  responseMessage: string | null | undefined;
  respondedAt: string | null | undefined;
  /** Показывать таймер только когда модалка открыта и ответ ещё не получен */
  active: boolean;
}

/**
 * Отдельный компонент для таймера в модалке победителя.
 * Обновляется раз в секунду только сам — не тянет за собой ре-рендер всей модалки и чата.
 */
export default function WinnerModalTimer({ wonAt, responseMessage, respondedAt, active }: WinnerModalTimerProps) {
  const { t } = useTranslation();
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!active || responseMessage || respondedAt) return;
    const interval = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(interval);
  }, [active, responseMessage, respondedAt]);

  const responded = !!responseMessage || !!respondedAt;
  if (responded) {
    return (
      <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-4 py-2 font-mono text-sm font-semibold text-emerald-300 shadow-[0_0_20px_-4px_rgba(16,185,129,0.35)]">
        <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-emerald-400 align-middle" />
        <span className="align-middle">{t('winnerModalTimer.responseReceived')}</span>
      </div>
    );
  }

  const start = wonAt ? new Date(wonAt).getTime() : Date.now();
  const elapsed = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const m = Math.floor(elapsed / 60);
  const s = elapsed % 60;
  const label = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

  return (
    <div className="rounded-xl border border-red-500/35 bg-red-500/15 px-4 py-2 font-mono text-sm font-semibold text-red-300 shadow-[0_0_24px_-4px_rgba(239,68,68,0.4)]">
      <span className="mr-2 inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-red-400 align-middle" />
      <span className="align-middle">{label}</span>
    </div>
  );
}
