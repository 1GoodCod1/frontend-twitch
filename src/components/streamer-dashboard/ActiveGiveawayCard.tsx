import type { Giveaway } from '../../api/giveaways.api';
import { formatParticipantCount, participantCountNumberClass } from '../../utils/participantCountUi';
import { glassNested } from './dashboardUi';
import { getGiveawayAccent } from './giveawayAccent';

interface ActiveGiveawayCardProps {
  giveaway: Giveaway;
  participantCount: number;
  timerRemaining: string;
  /** Сколько победителей УЖЕ выбрано (статус WON) для этого розыгрыша. */
  wonCount: number;
  isExtending: boolean;
  isEnding: boolean;
  isDeleting: boolean;
  /** Показывать удаление, пока победитель (WON) ещё не выбран — дальше блокирует и бэкенд. */
  canDeleteGiveaway: boolean;
  onSelectWinner: () => void;
  onExtend: (minutes: number) => void;
  onEnd: () => void;
  onDelete: () => void;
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

/** Прежнее поле жило в settings — поддерживаем fallback для старых розыгрышей. */
function resolveWinnersCount(g: Giveaway): number {
  if (typeof g.winnersCount === 'number' && g.winnersCount > 0) return g.winnersCount;
  const fromSettings = g.settings?.winnerCount;
  if (typeof fromSettings === 'number' && fromSettings > 0) return Math.min(3, fromSettings);
  return 1;
}

export default function ActiveGiveawayCard({
  giveaway,
  participantCount,
  timerRemaining,
  wonCount,
  isExtending,
  isEnding,
  isDeleting,
  canDeleteGiveaway,
  onSelectWinner,
  onExtend,
  onEnd,
  onDelete,
}: ActiveGiveawayCardProps) {
  const accent = getGiveawayAccent(giveaway.id);
  const winnersCount = resolveWinnersCount(giveaway);
  const allWinnersSelected = wonCount >= winnersCount;

  const hasDuration = (giveaway.duration ?? 0) > 0;
  const endedAt = giveaway.endedAt ? new Date(giveaway.endedAt).getTime() : 0;
  const hasTimerNotExpired = hasDuration && endedAt > Date.now();
  const canSelectMore = !allWinnersSelected && (participantCount > 0 || hasTimerNotExpired);

  const buttonLabel =
    winnersCount === 1
      ? 'Выбрать победителя'
      : `Выбрать следующего (${Math.min(wonCount + 1, winnersCount)} из ${winnersCount})`;

  const actionDisabled = isEnding || isDeleting;

  return (
    <article
      className={`${glassNested} relative flex min-w-0 flex-col gap-3 border-l-4 ${accent.border} p-4`}
      aria-label={`Розыгрыш «${giveaway.title}», цвет ${accent.name}`}
    >
      {canDeleteGiveaway && (
        <button
          type="button"
          onClick={onDelete}
          disabled={actionDisabled || isExtending}
          title="Удалить розыгрыш"
          aria-label="Удалить розыгрыш"
          className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-200 transition-colors hover:border-rose-500/50 hover:bg-rose-500/20 hover:text-white disabled:pointer-events-none disabled:opacity-45"
        >
          {isDeleting ? (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-rose-300/30 border-t-rose-100" />
          ) : (
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          )}
        </button>
      )}
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-2 overflow-visible pr-9 sm:flex-nowrap">
        <div className="min-w-0 flex-1">
          <h3 className={`text-sm font-semibold ${accent.text} truncate`}>{giveaway.title || 'Розыгрыш'}</h3>
          {giveaway.description && (
            <p className="text-xs text-zinc-500 mt-0.5 line-clamp-2">{giveaway.description}</p>
          )}
        </div>
        <div
          className={`shrink-0 rounded-xl border ${accent.border} ${accent.bgSoft} px-2.5 py-2 text-center sm:px-3`}
          role="status"
          aria-label={`Участников: ${participantCount}`}
        >
          <span className={`block whitespace-nowrap text-[0.6875rem] font-medium leading-none ${accent.text} sm:text-xs`}>
            Участников
          </span>
          <span className={`mt-1 whitespace-nowrap ${participantCountNumberClass(participantCount)}`}>
            {formatParticipantCount(participantCount)}
          </span>
        </div>
      </div>

      <div className="text-xs text-zinc-400 space-y-1">
        <p>{formatEntryMode(giveaway.settings)}</p>
        {hasDuration && <p>Длительность: {giveaway.duration} мин</p>}
        {giveaway.rules && (giveaway.rules.subOnly || giveaway.rules.excludeVip || giveaway.rules.excludeMod) && (
          <p className="flex flex-wrap gap-1.5">
            {giveaway.rules.subOnly && <span>Только сабы</span>}
            {giveaway.rules.excludeVip && <span>Искл. VIP</span>}
            {giveaway.rules.excludeMod && <span>Искл. модеров</span>}
          </p>
        )}
      </div>

      {/* Счётчик победителей */}
      <div className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-400">Победителей</span>
          <span className={`font-semibold tabular-nums ${accent.text}`}>
            {wonCount} / {winnersCount}
          </span>
        </div>
      </div>

      {timerRemaining && (
        <div className="flex items-center gap-2 rounded-xl border border-violet-500/25 bg-violet-500/10 px-3 py-1.5">
          <span className="text-xs text-zinc-400">Таймер:</span>
          <span className="font-mono text-sm font-semibold text-violet-300 tabular-nums">{timerRemaining}</span>
          <span className="text-xs text-zinc-500">осталось</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2 pt-1">
        {canSelectMore && (
          <button
            type="button"
            onClick={onSelectWinner}
            disabled={actionDisabled}
            className={`rounded-xl ${accent.progressFill} px-3 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:pointer-events-none disabled:opacity-45`}
          >
            {buttonLabel}
          </button>
        )}
        {allWinnersSelected && (
          <span className={`inline-flex items-center gap-1.5 rounded-xl border ${accent.border} ${accent.bgSoft} px-3 py-2 text-sm font-semibold ${accent.text}`}>
            ✓ Все победители выбраны
          </span>
        )}
      </div>

      {hasTimerNotExpired && !allWinnersSelected && (
        <div className="border-t border-white/[0.06] pt-3">
          <p className="text-xs text-zinc-400 mb-2">Продлить на:</p>
          <div className="flex flex-wrap gap-1.5">
            {[5, 10, 15, 30].map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={isExtending || actionDisabled}
                onClick={() => onExtend(mins)}
                className="rounded-lg border border-violet-500/30 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-500/25 disabled:opacity-50"
              >
                +{mins} мин
              </button>
            ))}
          </div>
        </div>
      )}

      {allWinnersSelected && (
        <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
          <p className={`text-xs ${accent.text}`}>Все победители выбраны</p>
          <button
            type="button"
            onClick={onEnd}
            disabled={actionDisabled}
            className="rounded-xl bg-amber-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-500 disabled:opacity-50"
          >
            {isEnding ? 'Завершение…' : 'Завершить'}
          </button>
        </div>
      )}
    </article>
  );
}
