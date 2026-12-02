import { useTranslation } from 'react-i18next';
import type { Giveaway } from '../../api/giveaways.api';
import { formatParticipantCount } from '../../utils/participantCountUi';
import { btnLaunch } from './dashboardUi';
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
    <article className="stv-card relative flex min-h-[18rem] flex-wrap overflow-hidden rounded-lg border border-line/80 bg-plum">
      {/* Левый блок — счётчик участников */}
      <div className="relative flex min-w-0 flex-[1_1_16rem] flex-col justify-between gap-6 overflow-hidden border-line/80 bg-canvas p-6 max-[40rem]:border-b min-[40rem]:border-r">
        <span
          className="pointer-events-none absolute -bottom-24 -right-24 h-56 w-56 rounded-full border-[28px] border-kick/[0.08]"
          aria-hidden
        />
        <span className="relative inline-flex w-fit items-center gap-1.5 rounded-full bg-kick px-3 py-1 font-num text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--stv-on-accent)]">
          <span className="vl-pulse h-1.5 w-1.5 rounded-full bg-[var(--stv-on-accent)]" aria-hidden />
          Live
        </span>
        <div className="relative">
          <span className="vl-display block font-bold leading-[0.85] text-peach tabular-nums text-[clamp(4rem,7vw,6.5rem)]">
            {joinedLabel}
          </span>
          <span className="mt-3 block font-num text-xs font-semibold uppercase tracking-[0.2em] text-shade">
            {t('chat.participantsLabel')}
          </span>
        </div>
      </div>

      {/* Правый блок — условие, таймер и управление */}
      <div className="flex min-w-0 flex-[1_1_18rem] flex-col gap-2.5 p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="m-0 min-w-0 truncate text-sm font-semibold text-mist">
            {formatEntryMode(giveaway.settings)}
            {hasDuration ? ` · ${t('activeGiveawayCard.durationSuffix', { n: giveaway.duration })}` : ''}
          </p>
          {hasDuration && (
            <span className="inline-flex shrink-0 items-center gap-1.5 font-num text-xl font-bold tabular-nums text-peach">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
                <circle cx="12" cy="12" r="8.5" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 7.5V12l3 2" />
              </svg>
              {timerRemaining || '0:00'}
            </span>
          )}
        </div>
        <WinnerStatsPrompt winners={wonWinners} hiddenWinnerId={hiddenStatsWinnerId} />
        {hasTimerNotExpired && (
          <div className="grid grid-cols-4 gap-1.5">
            {[5, 10, 15, 30].map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={isExtending || actionDisabled}
                onClick={() => onExtend(mins)}
                className="rounded-md border border-line bg-veil/60 py-2 text-[12px] font-medium text-haze hover:border-kick/50 hover:text-peach disabled:opacity-30"
              >
                {t('activeGiveawayCard.extendMin', { n: mins })}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-veil p-1" role="radiogroup" aria-label={t('activeGiveawayCard.pickWinner')}>
          {(['instant', 'grid'] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={pickStyle === id}
              onClick={() => onPickStyle(id)}
              className={`min-w-0 rounded-md px-3 py-2 text-[13px] font-semibold transition-colors ${
                pickStyle === id ? 'bg-kick text-dusk' : 'text-mist hover:bg-mist/[0.04]'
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
        <button
          type="button"
          onClick={onEnd}
          disabled={actionDisabled || isExtending}
          className="inline-flex w-full items-center justify-center rounded-md border border-rose/40 bg-rose/10 px-3 py-2.5 text-sm font-semibold text-rose hover:bg-rose/20 disabled:pointer-events-none disabled:opacity-50"
        >
          {isEnding ? t('winnerModal.ending') : t('winnerModal.finish')}
        </button>
      </div>
    </article>
  );
}
