import type { Giveaway } from '../../api/giveaways.api';
import { formatParticipantCount, participantCountNumberClass } from '../../utils/participantCountUi';
import { glassNested } from './dashboardUi';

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
  if (mode === 'channel_points') {
    const rid = (settings?.channelPointsRewardId as string) || '';
    return rid ? `Баллы канала (награда ${rid})` : 'Баллы канала';
  }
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
    <article className={`${glassNested} flex min-w-0 flex-col gap-3 p-4`}>
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2 overflow-visible sm:flex-nowrap">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-white truncate">{giveaway.title || 'Розыгрыш'}</h3>
          {giveaway.description && (
            <p className="text-xs text-zinc-500 mt-0.5 line-clamp-2">{giveaway.description}</p>
          )}
        </div>
        <div
          className="shrink-0 rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-2 text-center sm:px-3"
          role="status"
          aria-label={`Участников: ${participantCount}`}
        >
          <span className="block whitespace-nowrap text-[0.6875rem] font-medium leading-none text-emerald-400/95 sm:text-xs">
            Участников
          </span>
          <span className={`mt-1 whitespace-nowrap ${participantCountNumberClass(participantCount)}`}>
            {formatParticipantCount(participantCount)}
          </span>
        </div>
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
        <div className="flex items-center gap-2 rounded-xl border border-violet-500/25 bg-violet-500/10 px-3 py-1.5">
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
            className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-500"
          >
            Выбрать победителя
          </button>
        )}
      </div>

      {hasTimerNotExpired && !hasWinner && (
        <div className="border-t border-white/[0.06] pt-3">
          <p className="text-xs text-zinc-400 mb-2">Продлить на:</p>
          <div className="flex flex-wrap gap-1.5">
            {[5, 10, 15, 30].map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={isExtending}
                onClick={() => onExtend(mins)}
                className="rounded-lg border border-violet-500/30 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-500/25 disabled:opacity-50"
              >
                +{mins} мин
              </button>
            ))}
          </div>
        </div>
      )}

      {hasWinner && (
        <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
          <p className="text-xs text-amber-400/90">Победитель выбран</p>
          <button
            type="button"
            onClick={onEnd}
            disabled={isEnding}
            className="rounded-xl bg-amber-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-500 disabled:opacity-50"
          >
            {isEnding ? 'Завершение…' : 'Завершить'}
          </button>
        </div>
      )}
    </article>
  );
}
