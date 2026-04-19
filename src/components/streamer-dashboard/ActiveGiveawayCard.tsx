import type { Giveaway } from '../../api/giveaways.api';

interface ActiveGiveawayCardProps {
  giveaway: Giveaway;
  participantCount: number;
  timerRemaining: string;
  hasWinner: boolean;
  isExtending: boolean;
  isEnding: boolean;
  onSelectWinner: () => void;
  onExtend: (minutes: number) => void;
  onEnd: () => void;
}

function formatEntryMode(settings?: Record<string, unknown>): string {
  const mode = (settings?.entryMode as string) || 'keyword';
  if (mode === 'any_message') return 'Любое сообщение';
  const kw = (settings?.keyword as string) ?? '+';
  return `Ключевое слово: ${kw}`;
}

export default function ActiveGiveawayCard({
  giveaway,
  participantCount,
  timerRemaining,
  hasWinner,
  isExtending,
  isEnding,
  onSelectWinner,
  onExtend,
  onEnd,
}: ActiveGiveawayCardProps) {
  const hasDuration = (giveaway.duration ?? 0) > 0;
  const endedAt = giveaway.endedAt ? new Date(giveaway.endedAt).getTime() : 0;
  const hasTimerNotExpired = hasDuration && endedAt > Date.now();

  return (
    <article className="rounded-xl border border-emerald-800/50 bg-gradient-to-br from-emerald-500/5 via-panel-elevated to-panel-elevated p-4 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-white truncate">{giveaway.title || 'Розыгрыш'}</h3>
          {giveaway.description && (
            <p className="text-xs text-zinc-500 mt-0.5 line-clamp-2">{giveaway.description}</p>
          )}
        </div>
        <span className="shrink-0 px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs font-medium">
          Участников: {participantCount}
        </span>
      </div>

      <div className="text-xs text-zinc-400 space-y-1">
        <p>{formatEntryMode(giveaway.settings)}</p>
        {hasDuration && (
          <p>
            Длительность: {giveaway.duration} мин · Победителей:{' '}
            {typeof giveaway.settings?.winnerCount === 'number' ? giveaway.settings.winnerCount : 1}
          </p>
        )}
        {giveaway.rules && (giveaway.rules.subOnly || giveaway.rules.excludeVip || giveaway.rules.excludeMod) && (
          <p className="flex flex-wrap gap-1.5">
            {giveaway.rules.subOnly && <span>Только сабы</span>}
            {giveaway.rules.excludeVip && <span>Искл. VIP</span>}
            {giveaway.rules.excludeMod && <span>Искл. модеров</span>}
          </p>
        )}
      </div>

      {timerRemaining && (
        <div className="flex items-center gap-2 py-1.5 px-3 rounded-lg border border-violet-500/30 bg-violet-500/10">
          <span className="text-xs text-zinc-400">Таймер:</span>
          <span className="font-mono text-sm font-semibold text-violet-300 tabular-nums">{timerRemaining}</span>
          <span className="text-xs text-zinc-500">осталось</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        {!hasWinner && (participantCount > 0 || hasTimerNotExpired) && (
          <button
            type="button"
            onClick={onSelectWinner}
            className="px-3 py-2 rounded-xl text-sm font-medium bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
          >
            Выбрать победителя
          </button>
        )}
      </div>

      {hasTimerNotExpired && !hasWinner && (
        <div className="pt-1 border-t border-emerald-800/50">
          <p className="text-xs text-zinc-400 mb-2">Продлить на:</p>
          <div className="flex flex-wrap gap-1.5">
            {[5, 10, 15, 30].map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={isExtending}
                onClick={() => onExtend(mins)}
                className="px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-500/30 text-violet-200 text-xs font-medium hover:bg-violet-500/30 disabled:opacity-50 transition-colors"
              >
                +{mins} мин
              </button>
            ))}
          </div>
        </div>
      )}

      {hasWinner && (
        <div className="pt-1 border-t border-emerald-800/50 flex items-center justify-between gap-2">
          <p className="text-xs text-amber-400/90">Победитель выбран</p>
          <button
            type="button"
            onClick={onEnd}
            disabled={isEnding}
            className="px-3 py-2 rounded-xl text-sm font-medium bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white transition-colors"
          >
            {isEnding ? 'Завершение…' : 'Завершить'}
          </button>
        </div>
      )}
    </article>
  );
}
