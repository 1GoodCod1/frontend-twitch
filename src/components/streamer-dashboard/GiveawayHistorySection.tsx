import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import type { Giveaway } from '../../api/giveaways.api';
import { glassPanel, sectionTitleEmerald } from './dashboardUi';

interface GiveawayHistorySectionProps {
  endedGiveaways: Giveaway[];
}

export default function GiveawayHistorySection({ endedGiveaways }: GiveawayHistorySectionProps) {
  return (
    <section className={`${glassPanel} flex min-h-0 flex-col p-3`}>
      <h2 className={`${sectionTitleEmerald} mb-2 shrink-0 opacity-90`}>История розыгрышей</h2>
      {endedGiveaways.length === 0 ? (
        <p className="py-4 text-xs text-zinc-500">Нет завершённых розыгрышей</p>
      ) : (
        <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
          {endedGiveaways.map((g) => (
            <li
              key={g.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/25 px-2 py-1.5 text-xs leading-tight backdrop-blur-sm"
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
