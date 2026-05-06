import { useTranslation } from 'react-i18next';
import type { Giveaway } from '../../api/giveaways.api';
import { formatParticipantCount } from '../../utils/participantCountUi';
import { glassNested } from './dashboardUi';

interface ActiveGiveawayCardProps {
  giveaway: Giveaway;
  /** Все, кто зашёл в розыгрыш (Redis SET / БД) */
  participantJoined: number;
  /** Пул для жеребьёвки после правил */
  participantEligible: number;
  timerRemaining: string;
  wonCount: number;
  isExtending: boolean;
  isEnding: boolean;
  isDeleting: boolean;
  canDeleteGiveaway: boolean;
  onSelectWinner: () => void;
  onExtend: (minutes: number) => void;
  onEnd: () => void;
  onDelete: () => void;
}

function resolveWinnersCount(g: Giveaway): number {
  if (typeof g.winnersCount === 'number' && g.winnersCount > 0) return g.winnersCount;
  const fromSettings = g.settings?.winnerCount;
  if (typeof fromSettings === 'number' && fromSettings > 0) return Math.min(3, fromSettings);
  return 1;
}

export default function ActiveGiveawayCard({
  giveaway,
  participantJoined,
  participantEligible,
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
  const { t, i18n } = useTranslation();
  const countLocale = i18n.language.startsWith('ru') ? 'ru' : 'en';

  const formatEntryMode = (settings?: Record<string, unknown>): string => {
    const mode = (settings?.entryMode as string) || 'keyword';
    if (mode === 'channel_points') return t('activeGiveawayCard.channelPoints');
    if (mode === 'any_message') return t('activeGiveawayCard.anyMessage');
    const kw = (settings?.keyword as string) ?? '+';
    return `${t('activeGiveawayCard.keywordPrefix')} ${kw}`;
  };

  const winnersCount = resolveWinnersCount(giveaway);
  const allWinnersSelected = wonCount >= winnersCount;
  const hasDuration = (giveaway.duration ?? 0) > 0;
  const endedAt = giveaway.endedAt ? new Date(giveaway.endedAt).getTime() : 0;
  const hasTimerNotExpired = hasDuration && endedAt > Date.now();
  const canSelectMore = !allWinnersSelected && (participantEligible > 0 || hasTimerNotExpired);

  const buttonLabel =
    winnersCount === 1
      ? t('activeGiveawayCard.pickWinner')
      : t('activeGiveawayCard.pickWinnerProgress', { current: wonCount + 1, total: winnersCount });

  const actionDisabled = isEnding || isDeleting;

  return (
    <article
      className={`${glassNested} relative flex flex-col gap-3 border-l-2 border-twitch-purple/50 p-4 transition-all hover:bg-white/[0.01]`}
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-white truncate">
            {giveaway.title || t('giveawayHistory.defaultTitle')}
          </h3>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              {formatEntryMode(giveaway.settings)}
            </span>
            {hasDuration && (
              <span className="text-[9px] font-medium text-zinc-600">
                {t('activeGiveawayCard.durationSuffix', { n: giveaway.duration })}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex flex-col items-end gap-0.5 shrink-0">
            <div
              className="flex flex-col items-end"
              title={t('activeGiveawayCard.participantCountsTitle', {
                joined: formatParticipantCount(participantJoined, countLocale),
                eligible: formatParticipantCount(participantEligible, countLocale),
              })}
            >
              <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500 leading-none">
                {t('activeGiveawayCard.joinedHeading')}
              </span>
              <span className="text-lg font-black tabular-nums text-twitch-purple leading-tight mt-1">
                {formatParticipantCount(participantJoined, countLocale)}
              </span>
            </div>
            <span className="text-[9px] font-medium text-zinc-600 tabular-nums text-right max-w-[9.5rem] leading-tight">
              {t('activeGiveawayCard.poolCaption', {
                eligible: formatParticipantCount(participantEligible, countLocale),
              })}
            </span>
          </div>

          {canDeleteGiveaway && (
            <button
              type="button"
              onClick={onDelete}
              disabled={actionDisabled || isExtending}
              className="h-8 w-8 flex items-center justify-center rounded-lg border border-white/5 bg-white/[0.03] text-zinc-500 hover:text-rose-400 transition-colors disabled:opacity-20"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <div className="relative h-6 overflow-hidden rounded-lg bg-black/40 border border-white/[0.05]">
          <div className="absolute inset-0 flex items-center justify-between px-2 text-[9px] font-bold uppercase tracking-widest z-10">
            <span className="text-zinc-600">{t('activeGiveawayCard.winsShort')}</span>
            <span className="text-twitch-purple">
              {wonCount} / {winnersCount}
            </span>
          </div>
          <div
            className="absolute inset-y-0 left-0 bg-twitch-purple opacity-10 transition-all duration-500"
            style={{ width: `${(wonCount / winnersCount) * 100}%` }}
          />
        </div>

        {timerRemaining && (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.02] border border-white/[0.05]">
            <div className="flex items-center gap-2">
              <svg className="h-3 w-3 text-zinc-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span className="text-[9px] font-black uppercase text-zinc-600 tracking-[0.1em]">
                {t('activeGiveawayCard.remaining')}
              </span>
            </div>
            <span className="font-mono text-sm font-black text-white tabular-nums tracking-wider">
              {timerRemaining}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3">
        {hasTimerNotExpired && !allWinnersSelected && (
          <div className="grid grid-cols-4 gap-1.5 pt-1">
            {[5, 10, 15, 30].map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={isExtending || actionDisabled}
                onClick={() => onExtend(mins)}
                className="rounded-lg border border-white/5 bg-white/[0.02] py-1.5 text-[10px] font-black text-zinc-300 hover:text-white hover:border-twitch-purple/40 hover:bg-twitch-purple/10 transition-all"
              >
                {t('activeGiveawayCard.extendMin', { n: mins })}
              </button>
            ))}
          </div>
        )}

        {canSelectMore && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={onSelectWinner}
              disabled={actionDisabled}
              className="w-fit min-w-[160px] rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-6 py-2 text-[10px] font-black uppercase tracking-widest text-emerald-400 transition-all hover:bg-emerald-500/10 active:scale-95 disabled:opacity-20"
            >
              {buttonLabel}
            </button>
          </div>
        )}

        {allWinnersSelected && (
          <button
            type="button"
            onClick={onEnd}
            disabled={actionDisabled}
            className="w-full rounded-xl bg-zinc-900/50 border border-white/5 py-2 text-[10px] font-black uppercase tracking-widest text-zinc-600 hover:text-white hover:border-white/10 transition-all disabled:opacity-20"
          >
            {isEnding ? '...' : t('activeGiveawayCard.toArchive')}
          </button>
        )}
      </div>
    </article>
  );
}
