import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { channelBotApi, type ChannelViewerFacts } from '../../api/channelBot.api';
import { HiddenTelegramBadge } from '../common/HiddenTelegramBadge';

export function formatWatch(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h <= 0) return `${m} мин`;
  if (m === 0) return `${h} ч`;
  return `${h} ч ${m} мин`;
}

/** Серия: одно число; рекорд дописываем, только если он больше текущей. */
export function streakText(current: number, best: number, recordLabel: string): string {
  return best > current ? `${current} · ${recordLabel} ${best}` : String(current);
}

/** Watchtime, серия, сообщения и Telegram зрителя на этом канале (null — пока не загружено или нет данных). */
export function useChannelViewerFacts(twitchUserId?: string | null): ChannelViewerFacts | null {
  const [facts, setFacts] = useState<ChannelViewerFacts | null>(null);

  useEffect(() => {
    if (!twitchUserId) return;
    let cancel = false;
    void channelBotApi
      .viewer(twitchUserId)
      .then((row) => {
        if (!cancel) setFacts(row);
      })
      .catch(() => {
        if (!cancel) setFacts(null);
      });
    return () => {
      cancel = true;
    };
  }, [twitchUserId]);

  return twitchUserId ? facts : null;
}

/** Плитка статистики: подпись сверху, значение крупно. */
export function FactTile({
  label,
  value,
  hint,
  tone = 'text-mist',
  className = '',
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: string;
  className?: string;
}) {
  return (
    <div className={`min-w-0 rounded-xl bg-[var(--hud-bg-3)] px-3 py-2.5 ${className}`} title={hint}>
      <div className="truncate text-[11px] font-semibold text-shade">{label}</div>
      <div className={`mt-0.5 truncate font-num text-[15px] font-bold tabular-nums ${tone}`}>{value}</div>
    </div>
  );
}

/** Строка Telegram из «!тг»: скрыт, раскрыть или скопировать может только стример. */
export function TelegramFactRow({ facts }: { facts: ChannelViewerFacts | null }) {
  const { t } = useTranslation();
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl bg-[var(--hud-bg-3)] px-3 py-2">
      <span className="shrink-0 text-[11px] font-semibold text-shade">Telegram</span>
      {facts?.telegram ? (
        <div className="flex min-w-0 flex-1 items-center gap-2 text-[13px]">
          <HiddenTelegramBadge
            parsed={{ command: '!тг', handle: facts.telegram, full: `!тг ${facts.telegram}` }}
            canReveal
            bare
          />
        </div>
      ) : (
        <span className="min-w-0 truncate text-[12px] text-shade">{t('winnerInfoModal.tgNone')}</span>
      )}
      {facts?.telegram && facts.telegramAt && (
        <span className="hidden shrink-0 font-num text-[11px] text-shade sm:inline">
          {new Date(facts.telegramAt).toLocaleDateString()}
        </span>
      )}
    </div>
  );
}

/** Watchtime, серия и сообщения зрителя на этом канале + Telegram. */
export function WinnerChannelFacts({
  twitchUserId,
  hideTelegram = false,
}: {
  twitchUserId?: string | null;
  /** Telegram уже показан рядом (в ответе победителя) — не дублировать. */
  hideTelegram?: boolean;
}) {
  const { t } = useTranslation();
  const facts = useChannelViewerFacts(twitchUserId);

  if (!twitchUserId) return null;

  return (
    <div className="mt-4 flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2">
        <FactTile label={t('winnerInfoModal.watchtime')} value={facts ? formatWatch(facts.watchtimeMinutes) : '—'} />
        <FactTile
          label={t('winnerInfoModal.streak')}
          value={facts ? streakText(facts.currentStreak, facts.bestStreak, t('winnerInfoModal.streakRecord')) : '—'}
        />
        <FactTile label={t('winnerInfoModal.messages')} value={facts ? String(facts.messagesCount) : '—'} />
      </div>
      {!hideTelegram && <TelegramFactRow facts={facts} />}
    </div>
  );
}
