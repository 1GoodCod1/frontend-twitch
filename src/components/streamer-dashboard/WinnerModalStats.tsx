import { useTranslation } from 'react-i18next';
import { getDurationSegments } from '../../utils/duration';
import type { Winner } from '../../api/winners.api';
import type { TwitchUserStats } from '../../api/public.api';
import { containsTelegramCommand } from '../../utils/telegramMask';
import { FactTile, TelegramFactRow, formatWatch, streakText, useChannelViewerFacts } from './WinnerChannelFacts';

interface WinnerModalStatsProps {
  winner: Winner;
  winnerStats: TwitchUserStats | null;
  statsForWinnerId: string | null;
}

export default function WinnerModalStats({ winner, winnerStats, statsForWinnerId }: WinnerModalStatsProps) {
  const { t } = useTranslation();
  const facts = useChannelViewerFacts(winner.twitchUserId);
  const name =
    winner?.streamer?.twitchChannelName ?? winner?.streamer?.twitchUsername ?? t('winnerModalStats.channelFallback');

  const durationLabels = {
    y: t('duration.y'),
    mo: t('duration.mo'),
    d: t('duration.d'),
    h: t('duration.h'),
    min: t('duration.min'),
  };
  /** Возраст полностью, до минут («7 г 24 д 3 ч 21 мин»). */
  const age = (from: string | Date) =>
    getDurationSegments(from, durationLabels)
      .map((seg) => `${seg.value} ${seg.label}`)
      .join(' ');

  const isForThisWinner = statsForWinnerId === winner?.id;
  const showStats = winnerStats && isForThisWinner;
  if (!showStats) {
    const isError = isForThisWinner && winnerStats === null;
    return (
      <div className="flex items-center justify-center gap-3 hud-cell p-6 text-sm text-shade">
        {!isError && (
          <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white/10 border-t-peach" aria-hidden />
        )}
        <p>{isError ? t('winnerModalStats.loadError') : t('winnerModalStats.loading')}</p>
      </div>
    );
  }

  const s = winnerStats;
  const wins = s.winCount ?? s.winsHistory?.length;
  const hasFollow = s.followedAt != null || s.followage != null;
  // Одно число сообщений: берём большее из статистики канала и счётчика бота
  const messages = Math.max(s.messageCount ?? 0, facts?.messagesCount ?? 0);

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <FactTile
          label={t('winnerModalStats.accountCreated')}
          value={s.createdAt ? age(s.createdAt) : `${s.accountAgeDays} ${t('common.daysShort')}`}
          hint={t('winnerModalStats.accountCreatedTooltip')}
          className={!hasFollow && wins != null ? 'sm:col-span-2' : ''}
        />
        {hasFollow && (
          <FactTile
            label={t('winnerModalStats.followsChannel', { channel: name })}
            value={s.followedAt != null ? age(s.followedAt) : `${s.followage} ${t('common.daysShort')}`}
            hint={t('winnerModalStats.followsSinceTooltip')}
            tone="text-rose"
          />
        )}
        {wins != null && (
          <FactTile label={t('winnerModalStats.wins')} value={String(wins)} hint={t('winnerModalStats.winsTooltip')} tone="text-peach" />
        )}
        <FactTile
          label={t('winnerInfoModal.messages')}
          value={String(messages)}
          hint={t('winnerModalStats.inChatTooltip')}
          tone="text-mint"
        />
        <FactTile label={t('winnerInfoModal.watchtime')} value={facts ? formatWatch(facts.watchtimeMinutes) : '—'} />
        <FactTile
          label={t('winnerInfoModal.streak')}
          value={facts ? streakText(facts.currentStreak, facts.bestStreak, t('winnerInfoModal.streakRecord')) : '—'}
        />
      </div>

      {/* Telegram уже виден в ответе победителя — второй раз не показываем */}
      {winner.twitchUserId && !containsTelegramCommand(winner.responseMessage) && <TelegramFactRow facts={facts} />}
    </div>
  );
}
