import { useTranslation } from 'react-i18next';
import type { Giveaway } from '../../api/giveaways.api';
import { formatParticipantCount } from '../../utils/participantCountUi';
import { btnLaunch, glassNested } from './dashboardUi';
import { WinnerStatsPrompt, type StatsWinner } from './WinnerStatsPrompt';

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
  onSelectWinner: () => void;
  pickStyle: 'instant' | 'grid';
  onPickStyle: (style: 'instant' | 'grid') => void;
  onOpenGrid: () => void;
  onExtend: (minutes: number) => void;
  onEnd: () => void;
  wonWinners: StatsWinner[];
  hiddenStatsWinnerId: string | null;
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
  timerRemaining,
  wonCount,
  isExtending,
  isEnding,
  isDeleting,
  onSelectWinner,
  pickStyle,
  onPickStyle,
  onOpenGrid,
  onExtend,
  onEnd,
  wonWinners,
  hiddenStatsWinnerId,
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
  const hasDuration = (giveaway.duration ?? 0) > 0;
  const endedAt = giveaway.endedAt ? new Date(giveaway.endedAt).getTime() : 0;
  const hasTimerNotExpired = hasDuration && endedAt > Date.now();

  const buttonLabel =
    winnersCount === 1
      ? t('activeGiveawayCard.pickWinner')
      : t('activeGiveawayCard.pickWinnerProgress', { current: wonCount + 1, total: winnersCount });

  const actionDisabled = isEnding || isDeleting;

  const joinedLabel = formatParticipantCount(participantJoined, countLocale);

  return (
    <article className={`${glassNested} @container flex h-full min-h-[18rem] flex-col p-5`}>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 truncate text-sm text-haze">
          {formatEntryMode(giveaway.settings)}
          {hasDuration ? ` · ${t('activeGiveawayCard.durationSuffix', { n: giveaway.duration })}` : ''}
        </p>
        <button
          type="button"
          onClick={onEnd}
          disabled={actionDisabled || isExtending}
          className="inline-flex shrink-0 items-center justify-center rounded-full bg-rose px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-rose/80 disabled:pointer-events-none disabled:opacity-50"
        >
          {isEnding ? t('winnerModal.ending') : t('winnerModal.finish')}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center">
        <span className="vl-display text-center font-semibold leading-none text-mist tabular-nums [font-size:clamp(5.5rem,min(34cqi,46cqh),13rem)]">
          {joinedLabel}
        </span>
      </div>

      {hasDuration && (
        <p className="text-center font-num text-sm tabular-nums text-peach">{timerRemaining || '0:00'}</p>
      )}

      <div className="mt-4 flex flex-col gap-2">
        <WinnerStatsPrompt winners={wonWinners} hiddenWinnerId={hiddenStatsWinnerId} />
        {hasTimerNotExpired && (
          <div className="grid grid-cols-4 gap-1.5">
            {[5, 10, 15, 30].map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={isExtending || actionDisabled}
                onClick={() => onExtend(mins)}
                className="rounded-xl border border-mist/10 bg-black/20 py-2 text-[12px] font-medium text-haze transition-colors hover:border-peach/40 hover:text-peach disabled:opacity-30"
              >
                {t('activeGiveawayCard.extendMin', { n: mins })}
              </button>
            ))}
          </div>
        )}

        <div
              className="grid grid-cols-2 gap-1 rounded-2xl border border-mist/10 bg-black/35 p-1"
              role="radiogroup"
              aria-label={t('activeGiveawayCard.pickWinner')}
            >
              {(['instant', 'grid'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={pickStyle === id}
                  onClick={() => onPickStyle(id)}
                  className={`min-w-0 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors ${
                    pickStyle === id ? 'bg-peach text-dusk' : 'text-haze hover:bg-mist/[0.04] hover:text-mist'
                  }`}
                >
                  {t(id === 'grid' ? 'activeGiveawayCard.pickGrid' : 'activeGiveawayCard.pickNow')}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                if (pickStyle === 'grid') onOpenGrid();
                else onSelectWinner();
              }}
              disabled={actionDisabled || (pickStyle === 'grid' && participantJoined < 1)}
              className={`${btnLaunch} py-3.5`}
            >
              {buttonLabel}
            </button>
      </div>
    </article>
  );
}
