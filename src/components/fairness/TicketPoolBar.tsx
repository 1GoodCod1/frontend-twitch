import React from 'react';

export interface TicketMarker {
  ticket: number;
  username: string;
  kind: 'won' | 'rerolled';
}

export interface TicketPoolBarProps {
  totalTickets: number;
  myTicketFrom?: number | null;
  myTicketTo?: number | null;
  markers?: TicketMarker[];
  scanning?: boolean;
  compact?: boolean;
}

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 50;
  return Math.max(1.5, Math.min(98.5, value));
}

export const TicketPoolBar: React.FC<TicketPoolBarProps> = ({
  totalTickets,
  myTicketFrom,
  myTicketTo,
  markers = [],
  scanning = false,
  compact = false,
}) => {
  if (totalTickets <= 0) return null;

  const denom = Math.max(1, totalTickets);
  const toPos = (ticket: number) =>
    denom === 1 ? 50 : clampPct(((ticket - 0.5) / denom) * 100);

  const hasMyTicket =
    typeof myTicketFrom === 'number' &&
    myTicketFrom >= 1 &&
    myTicketFrom <= totalTickets;
  const effectiveMyTo =
    hasMyTicket && typeof myTicketTo === 'number' && myTicketTo >= myTicketFrom!
      ? Math.min(totalTickets, myTicketTo)
      : myTicketFrom ?? null;

  const myCenterPct =
    hasMyTicket && effectiveMyTo
      ? toPos((myTicketFrom! + effectiveMyTo) / 2)
      : null;
  const myWidthPct =
    hasMyTicket && effectiveMyTo
      ? Math.max(1.2, ((effectiveMyTo - myTicketFrom! + 1) / denom) * 100)
      : 0;
  const myLeftPct =
    hasMyTicket && denom > 1
      ? Math.max(0, Math.min(98.8, ((myTicketFrom! - 1) / denom) * 100))
      : 0;

  const wonMarkers = markers.filter((m) => m.kind === 'won' && m.ticket >= 1 && m.ticket <= totalTickets);
  const rerollMarkers = markers.filter((m) => m.kind === 'rerolled' && m.ticket >= 1 && m.ticket <= totalTickets);

  return (
    <div className="select-none">
      {/* Верхние подписи шкалы */}
      <div className="mb-1.5 flex items-center justify-between font-num text-[10px] text-shade">
        <span>Билет #1</span>
        <span className="text-haze">
          Пул: {totalTickets.toLocaleString('ru-RU')} {totalTickets === 1 ? 'билет' : totalTickets < 5 ? 'билета' : 'билетов'}
        </span>
        <span>Билет #{totalTickets.toLocaleString('ru-RU')}</span>
      </div>

      {/* Полоса спектра билетов */}
      <div
        className={`relative w-full overflow-hidden rounded-full border border-line-soft bg-dusk/90 ${
          compact ? 'h-2.5' : 'h-3.5'
        }`}
      >
        {/* Тонкая сетка делений */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, transparent 0, transparent 19px, rgba(255,255,255,0.08) 19px, rgba(255,255,255,0.08) 20px)',
          }}
        />

        {/* Луч сканера при крипто-проверке */}
        {scanning && (
          <div className="pf-scanline pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-kick/40 to-transparent" />
        )}

        {/* Диапазон билетов текущего зрителя */}
        {hasMyTicket && myCenterPct !== null && (
          <div
            className="absolute inset-y-0 rounded-full bg-kick shadow-[0_0_8px_rgba(115,180,238,0.5)] transition-all duration-300"
            style={{
              left: `${myLeftPct}%`,
              width: `${myWidthPct}%`,
              minWidth: '5px',
            }}
            title={
              myTicketFrom === effectiveMyTo
                ? `Ваш билет #${myTicketFrom}`
                : `Ваши билеты #${myTicketFrom}–#${effectiveMyTo}`
            }
          />
        )}

        {/* Отметки рероллов */}
        {rerollMarkers.map((m, idx) => (
          <div
            key={`reroll-${m.ticket}-${idx}`}
            className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-amber-400/80 rounded-full"
            style={{ left: `${toPos(m.ticket)}%` }}
            title={`Реролл / отклонён: билет #${m.ticket} (@${m.username})`}
          />
        ))}

        {/* Отметки выигрышных билетов */}
        {wonMarkers.map((m, idx) => (
          <div
            key={`won-${m.ticket}-${idx}`}
            className="absolute inset-y-0 w-[4px] -translate-x-1/2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]"
            style={{ left: `${toPos(m.ticket)}%` }}
            title={`Победил билет #${m.ticket} (@${m.username})`}
          />
        ))}
      </div>

      {/* Легенда под полосой */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px]">
        {hasMyTicket && (
          <span className="inline-flex items-center gap-1.5 font-num font-semibold text-peach">
            <span className="h-2 w-2 rounded-full bg-kick shadow-[0_0_6px_rgba(115,180,238,0.8)]" />
            {myTicketFrom === effectiveMyTo
              ? `Вы: #${myTicketFrom}`
              : `Вы: #${myTicketFrom}–#${effectiveMyTo}`}
          </span>
        )}

        {wonMarkers.map((m, idx) => (
          <span
            key={`leg-won-${m.ticket}-${idx}`}
            className="inline-flex items-center gap-1.5 font-num font-semibold text-emerald-400"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
            Победа: #{m.ticket} (@{m.username})
          </span>
        ))}

        {rerollMarkers.length > 0 && (
          <span className="inline-flex items-center gap-1.5 font-num text-amber-300/90">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Реролл:{' '}
            {rerollMarkers
              .slice(0, 3)
              .map((m) => `#${m.ticket}`)
              .join(', ')}
            {rerollMarkers.length > 3 ? ` +${rerollMarkers.length - 3}` : ''}
          </span>
        )}
      </div>
    </div>
  );
};
