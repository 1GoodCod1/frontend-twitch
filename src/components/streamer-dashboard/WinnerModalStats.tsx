import { useTranslation } from 'react-i18next';
import { getDurationSegments } from '../../utils/duration';
import type { Winner } from '../../api/winners.api';
import type { TwitchUserStats } from '../../api/public.api';

interface WinnerModalStatsProps {
  winner: Winner;
  winnerStats: TwitchUserStats | null;
  statsForWinnerId: string | null;
}

const iconBox = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1';

function InfoTooltip({ text }: { text: string }) {
  return (
    <div className="group relative ml-1 inline-block">
      <svg className="h-3 w-3 cursor-help text-shade transition-colors hover:text-mist" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 w-64 -translate-x-1/2 rounded-xl bg-veil p-3 text-[11px] font-normal normal-case leading-relaxed text-mist opacity-0 shadow-2xl ring-1 ring-mist/10 transition-opacity group-hover:opacity-100">
        {text}
        <div className="absolute top-full left-1/2 -ml-1 border-4 border-transparent border-t-veil" />
      </div>
    </div>
  );
}

function DurationChips({ from, labels }: { from: string | Date; labels: { y: string; mo: string; d: string; h: string; min: string } }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {getDurationSegments(from, labels).map((seg, i) => (
        <span
          key={`${seg.label}-${i}`}
          className="inline-flex items-baseline gap-0.5 rounded-md bg-mist/10 px-2 py-0.5 font-num text-sm text-mist"
        >
          <span className="font-semibold">{seg.value}</span>
          <span className="text-[11px] font-bold uppercase tracking-wide text-haze">{seg.label}</span>
        </span>
      ))}
    </div>
  );
}

export default function WinnerModalStats({ winner, winnerStats, statsForWinnerId }: WinnerModalStatsProps) {
  const { t } = useTranslation();
  const name =
    winner?.streamer?.twitchChannelName ?? winner?.streamer?.twitchUsername ?? t('winnerModalStats.channelFallback');

  const durationLabels = {
    y: t('duration.y'),
    mo: t('duration.mo'),
    d: t('duration.d'),
    h: t('duration.h'),
    min: t('duration.min'),
  };

  const isForThisWinner = statsForWinnerId === winner?.id;
  const showStats = winnerStats && isForThisWinner;
  if (!showStats) {
    const isError = isForThisWinner && winnerStats === null;
    return (
      <div className="flex items-center justify-center rounded-2xl border border-mist/[0.08] bg-veil/60 p-6">
        <p className="text-sm text-shade">{isError ? t('winnerModalStats.loadError') : t('winnerModalStats.loading')}</p>
      </div>
    );
  }

  const s = winnerStats;

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {(s.followedAt != null || s.followage != null) && (
        <div className="flex items-start gap-3 rounded-xl border border-mist/10 bg-veil/60 p-4">
          <div className={`${iconBox} bg-rose/15 ring-rose/25`}>
            <svg className="h-6 w-6 text-rose" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-rose/95">
                {t('winnerModalStats.followsChannel', { channel: name })}
              </p>
              <InfoTooltip text={t('winnerModalStats.followsSinceTooltip')} />
            </div>
            {s.followedAt != null ? (
              <DurationChips from={s.followedAt} labels={durationLabels} />
            ) : (
              <p className="mt-1.5 inline-flex rounded-lg bg-mist/10 px-2.5 py-1 font-num text-sm font-semibold text-mist">
                {s.followage} {t('common.daysShort')}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="flex items-start gap-3 rounded-xl border border-mist/10 bg-veil/60 p-4">
        <div className={`${iconBox} bg-peach/15 ring-peach/25`}>
          <svg className="h-6 w-6 text-peach" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-peach/95">{t('winnerModalStats.accountCreated')}</p>
            <InfoTooltip text={t('winnerModalStats.accountCreatedTooltip')} />
          </div>
          {s.createdAt ? (
            <DurationChips from={s.createdAt} labels={durationLabels} />
          ) : (
            <p className="mt-1 text-sm font-semibold text-mist">
              {s.accountAgeDays} {t('common.daysShort')}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-mist/10 bg-veil/60 p-4">
        <div className={`${iconBox} bg-mint/15 ring-mint/25`}>
          <svg className="h-6 w-6 text-mint" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-mint/95">
              {t('winnerModalStats.inChatChannel', { channel: name })}
            </p>
            <InfoTooltip text={t('winnerModalStats.inChatTooltip')} />
          </div>
          <p className="mt-1.5 inline-flex rounded-lg bg-mint/15 px-2.5 py-1 font-num text-sm font-semibold text-mint">
            {s.messageCount ?? 0} {t('winnerModalStats.messagesSuffix')}
          </p>
        </div>
      </div>

      {(s.winCount ?? s.winsHistory?.length) != null && (
        <div className="flex items-start gap-3 rounded-xl border border-mist/10 bg-veil/60 p-4">
          <div className={`${iconBox} bg-peach/15 ring-peach/25`}>
            <svg className="h-6 w-6 text-peach" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-peach/95">{t('winnerModalStats.wins')}</p>
              <InfoTooltip text={t('winnerModalStats.winsTooltip')} />
            </div>
            <p className="mt-1.5 inline-flex rounded-lg bg-peach/15 px-2.5 py-1 font-num text-sm font-semibold text-peach">
              {s.winCount ?? s.winsHistory?.length ?? 0}
            </p>
          </div>
        </div>
      )}

      {s.badges && s.badges.length > 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-mist/10 bg-veil/60 p-4 sm:col-span-2">
          <div className={`${iconBox} bg-peach/15 ring-peach/25`}>
            <svg className="h-6 w-6 text-peach" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 12.75L11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z"
              />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-haze">{t('winnerModalStats.channelRoles')}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {s.badges.map((badge, idx) => (
                <span key={`${badge.setID}-${badge.version}-${idx}`} className="inline-flex items-center gap-2 rounded-lg bg-mist/10 px-2.5 py-1.5 text-sm text-mist">
                  <img src={badge.imageURL} alt="" className="h-5 w-5" />
                  {badge.title}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
