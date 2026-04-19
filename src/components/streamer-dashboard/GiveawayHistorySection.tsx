import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import type { Giveaway } from '../../api/giveaways.api';

interface GiveawayHistorySectionProps {
  endedGiveaways: Giveaway[];
}

export default function GiveawayHistorySection({ endedGiveaways }: GiveawayHistorySectionProps) {
  return (
    <section className="rounded-xl border border-emerald-800/50 bg-panel-elevated/50 p-3 flex flex-col min-h-0">
      <h2 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider shrink-0 mb-2">История розыгрышей</h2>
      {endedGiveaways.length === 0 ? (
        <p className="text-zinc-500 text-xs py-3">Нет завершённых розыгрышей</p>
      ) : (
        <ul className="space-y-0.5 flex-1 min-h-0 overflow-y-auto pr-1">
          {endedGiveaways.map((g) => (
            <li
              key={g.id}
              className="flex items-center justify-between gap-2 py-1 px-2 rounded-md bg-white/5 border border-emerald-900/40 text-xs leading-tight"
            >
              <span className="text-white font-medium truncate min-w-0">{g.title || 'Розыгрыш'}</span>
              <span className="text-zinc-500 text-[11px] shrink-0 tabular-nums">
                {g.endedAt ? format(new Date(g.endedAt), 'dd.MM.yy HH:mm', { locale: ru }) : '—'}
              </span>
              {(g._count?.winners ?? 0) > 0 && (
                <span className="text-amber-400/90 text-[11px] shrink-0">Побед: {g._count!.winners}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
