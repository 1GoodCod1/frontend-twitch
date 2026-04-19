import { useEffect, useState } from 'react';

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
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!active || responseMessage || respondedAt) return;
    const interval = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(interval);
  }, [active, responseMessage, respondedAt]);

  const responded = !!responseMessage || !!respondedAt;
  if (responded) {
    return (
      <div className="rounded-xl border px-4 py-2 font-mono text-sm font-semibold bg-emerald-500/15 border-emerald-500/40 text-emerald-400">
        <span className="inline-block w-2.5 h-2.5 rounded-full mr-2 align-middle bg-emerald-400" />
        <span className="align-middle">Ответ получен</span>
      </div>
    );
  }

  const start = wonAt ? new Date(wonAt).getTime() : Date.now();
  const elapsed = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const m = Math.floor(elapsed / 60);
  const s = elapsed % 60;
  const label = `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

  return (
    <div className="rounded-xl border px-4 py-2 font-mono text-sm font-semibold bg-red-500/15 border-red-500/40 text-red-400">
      <span className="inline-block w-2.5 h-2.5 rounded-full mr-2 align-middle bg-red-400 animate-pulse" />
      <span className="align-middle">{label}</span>
    </div>
  );
}
