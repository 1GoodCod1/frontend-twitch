import { useState } from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';
import { getDurationSegments } from '../../utils/duration';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import WinnerModalTimer from '../WinnerModalTimer';
import WinnerModalStats from './WinnerModalStats';
import WinnerModalResponse from './WinnerModalResponse';
import WinnerModalNotes from './WinnerModalNotes';
import { WinnerPayoutHistory } from './WinnerPayoutHistory';
import { WinnerChatDrawer } from './WinnerChatDrawer';
import type { Winner } from '../../api/winners.api';
import type { TwitchUserStats } from '../../api/public.api';
import type { StreamerNote } from '../../api/notes.api';
import { ConfirmDialog } from './ConfirmDialog';
import { getGiveawayAccent } from './giveawayAccent';
import { giveawayOutcomeLabel } from '../../utils/giveawayOutcome';

interface WinnerModalProps {
  winner: Winner;
  showModal: boolean;
  onClose: () => void;
  winnerStats: TwitchUserStats | null;
  statsForWinnerId: string | null;
  winnerNotes: StreamerNote[];
  newNoteText: string;
  setNewNoteText: (v: string) => void;
  notesLoading: boolean;
  /** Сколько активных победителей (WON) уже выбрано в этом розыгрыше — для прогресса в шапке. */
  wonCount: number;
  /** Общее количество запланированных победителей (1..3). */
  winnersCount: number;
  onReroll: (id: string, reason: NonNullable<Winner['rerollReason']>) => void;
  onBlock: (id: string) => void;
  onAddNote: () => void;
  priorWin: Pick<Winner, 'wonAt' | 'status' | 'rerollReason'> | null;
}


export default function WinnerModal({
  winner,
  showModal,
  onClose,
  winnerStats,
  statsForWinnerId,
  winnerNotes,
  newNoteText,
  setNewNoteText,
  notesLoading,
  wonCount,
  winnersCount,
  onReroll,
  onBlock,
  onAddNote,
  priorWin,
}: WinnerModalProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const accent = getGiveawayAccent(winner.giveawayId);
  const entrySettings = winner.giveaway?.settings;
  const entryMode = entrySettings?.entryMode;
  const entryLabel =
    entryMode === 'channel_points'
      ? t('activeGiveawayCard.channelPoints')
      : entryMode === 'any_message'
        ? t('activeGiveawayCard.anyMessage')
        : entryMode === 'keyword'
          ? `${t('activeGiveawayCard.keywordPrefix')} ${entrySettings?.keyword || '+'}`
          : '';

  const [pending, setPending] = useState<null | 'reroll' | 'block'>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const lastEvent = priorWin;
  const lastIsReroll = lastEvent?.status === 'REROLLED';
  const lastOutcome = lastEvent ? giveawayOutcomeLabel(lastEvent, t) : '';
  const lastAgo = lastEvent
    ? getDurationSegments(lastEvent.wonAt, {
        y: t('duration.y'),
        mo: t('duration.mo'),
        d: t('duration.d'),
        h: t('duration.h'),
        min: t('duration.min'),
      })
        .slice(0, 2)
        .map((seg) => `${seg.value} ${seg.label}`)
        .join(' ')
    : '';
  const avatar = getTwitchAvatarUrl(winner.user?.twitchAvatar, 150);

  const actionBtn = 'hud-btn hud-btn-ghost h-10 px-3 text-[13px]';

  return createPortal(
    <>
      <div className="hud-backdrop z-50 p-3 sm:p-4">
        <div className="hud-panel hud-modal flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden">
          {/* Шапка */}
          <header className="hud-head shrink-0">
            <span className="h-3 w-3 shrink-0" style={{ background: accent.hex }} aria-hidden />
            <p className="hud-title min-w-0 flex-1 truncate text-[16px]">{entryLabel || t('winnerModal.giveawayHeading')}</p>
            <span
              className="hud-num shrink-0 text-[18px] text-mist"
              aria-label={t('winnerModal.winnersProgressAria', { won: wonCount, total: winnersCount })}
            >
              {wonCount}
              <span className="text-shade">/{winnersCount}</span>
            </span>
            <button
              type="button"
              onClick={() => navigate(`/fairness/${winner.giveawayId}`)}
              className="hud-btn hud-btn-ghost h-8 px-3 text-[12px]"
            >
              {t('hud.fairness')}
            </button>
            <button type="button" onClick={onClose} className="hud-close" aria-label={t('winnerModal.closeAria')}>
              {t('winnerModal.close')} ✕
            </button>
          </header>

          <div className="vl-scroll min-h-0 flex-1 overflow-y-auto">
            {/* Герой: победитель */}
            <div key={winner.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-[var(--hud-line)] px-5 py-5">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-[var(--hud-bg-3)]">
                {avatar ? (
                  <img src={avatar} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="grid h-full w-full place-items-center text-2xl font-extrabold text-shade">
                    {winner.twitchUsername.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <p className="truncate text-[24px] font-extrabold leading-tight text-mist">{winner.twitchUsername}</p>
                  {winnerStats?.badges?.map((badge, idx) => (
                    <img
                      key={`${badge.setID}-${badge.version}-${idx}`}
                      src={badge.imageURL}
                      alt={badge.title}
                      title={badge.title}
                      className="h-5 w-5 shrink-0"
                    />
                  ))}
                </div>
                {winner.wonAt && (
                  <p className="mt-1 font-num text-[12px] text-shade">
                    {format(new Date(winner.wonAt), 'dd MMM yyyy · HH:mm', { locale: dfLocale })}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <WinnerModalTimer
                  wonAt={winner.wonAt}
                  responseMessage={winner.responseMessage}
                  respondedAt={winner.respondedAt}
                  active={!!showModal && !winner.responseMessage && !winner.respondedAt}
                  tone="soft"
                />
                <WinnerModalNotes
                  notesLoading={notesLoading}
                  winnerNotes={winnerNotes}
                  newNoteText={newNoteText}
                  onNewNoteChange={setNewNoteText}
                  onAddNote={onAddNote}
                />
              </div>
            </div>

            {/* Действия */}
            <div className="grid grid-cols-2 gap-2 border-b border-[var(--hud-line)] px-5 py-4 sm:grid-cols-5">
              <a
                href={`https://www.twitch.tv/${winner.twitchUsername}`}
                target="_blank"
                rel="noopener noreferrer"
                className={actionBtn}
              >
                <svg className="h-4 w-4 shrink-0 text-[#a970ff]" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                </svg>
                {t('winnerModal.profile')}
              </a>
              <button
                type="button"
                onClick={() => navigate(`/user/${winner.twitchUsername}#channels`)}
                className={actionBtn}
              >
                <svg className="h-4 w-4 shrink-0 text-peach" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
                {t('winnerModal.subscriptions')}
              </button>
              <button type="button" onClick={() => setChatOpen(true)} className={actionBtn}>
                <svg className="h-4 w-4 shrink-0 text-mint" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h8M8 14h5M21 12a9 9 0 01-13.4 7.86L3 21l1.2-4.2A9 9 0 1121 12z" />
                </svg>
                Сообщения
              </button>
              <button
                type="button"
                onClick={() => setPending('reroll')}
                title={t('winnerModal.rerollTitle')}
                className={`${actionBtn} !text-amber-300`}
              >
                <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path
                    strokeLinecap="square"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                {t('winnerModal.rerollThis')}
              </button>
              <button
                type="button"
                onClick={() => setPending('block')}
                title={t('winnerModal.blockTitle')}
                className="hud-btn hud-btn-danger h-10 px-3 text-[13px]"
              >
                <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                  <path
                    strokeLinecap="square"
                    strokeWidth={2}
                    d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728A9 9 0 015.636 5.636"
                  />
                </svg>
                {t('winnerModal.block')}
              </button>
            </div>

            <div className="flex flex-col gap-5 px-5 py-5">
              <section>
                <h3 className="hud-label mb-2.5">{t('hud.statsHeading')}</h3>
                <WinnerModalStats winner={winner} winnerStats={winnerStats} statsForWinnerId={statsForWinnerId} />
              </section>

              <section>
                <div className="mb-2.5 flex items-center justify-between gap-3">
                  <h3 className="hud-label">{t('winnerModal.responseHeading')}</h3>
                  <button type="button" onClick={() => setChatOpen(true)} className="text-[12px] font-semibold text-haze transition-colors hover:text-mist">
                    Вся история →
                  </button>
                </div>
                <div className="hud-cell px-4 py-3">
                  <WinnerModalResponse winner={winner} />
                </div>
              </section>

              <section className="flex flex-col gap-2">
                {lastEvent && (
                  <div className="hud-cell px-4 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="hud-label">{t('winnerModal.lastWin')}</p>
                      <p className="shrink-0 font-num text-[12px] text-shade">
                        {format(new Date(lastEvent.wonAt), 'dd MMM yyyy HH:mm', { locale: dfLocale })}
                      </p>
                    </div>
                    <div className="mt-2 flex items-baseline justify-between gap-3">
                      <p className={`text-[15px] font-bold ${lastIsReroll ? 'text-amber-300' : 'text-[var(--hud-win)]'}`}>
                        {lastOutcome}
                      </p>
                      <p className="hud-num shrink-0 text-[16px] text-mist">{t('winnerModal.lastWinAgo', { time: lastAgo })}</p>
                    </div>
                  </div>
                )}
              </section>

              <WinnerPayoutHistory twitchUserId={winner.twitchUserId} nick={winner.twitchUsername} />
            </div>
          </div>
        </div>
      </div>
      {pending === 'reroll' && (
        <div className="hud-backdrop z-[120]" onClick={() => setPending(null)}>
          <div className="hud-panel hud-modal w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="h-1.5 bg-amber-400 rounded-full" aria-hidden />
            <div className="p-6">
              <p className="hud-title text-[22px]">{t('winnerModal.rerollWhy')}</p>
              <div className="mt-5 grid grid-cols-1 gap-1.5">
                {(
                  [
                    ['COOLDOWN', 'winnerModal.reasonCooldown', 'bg-amber-400'],
                    ['NO_RESPONSE', 'winnerModal.reasonNoResponse', 'bg-orange-400'],
                    ['SUSPICIOUS', 'winnerModal.reasonSuspicious', 'bg-purple-400'],
                    ['TWINK', 'winnerModal.reasonTwink', 'bg-rose-400'],
                  ] as const
                ).map(([reason, key, bar]) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => {
                      onReroll(winner.id, reason);
                      setPending(null);
                    }}
                    className="hud-tile group items-center gap-3 px-4 py-3 text-[14px] font-semibold text-mist"
                  >
                    <span className={`h-5 w-1 shrink-0 ${bar}`} aria-hidden />
                    <span className="flex-1">{t(key)}</span>
                    <span className="text-shade transition-colors group-hover:text-mist" aria-hidden>
                      →
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPending(null)}
                className="hud-btn hud-btn-ghost mt-5 h-10 w-full text-[14px]"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
      {chatOpen && <WinnerChatDrawer winner={winner} onClose={() => setChatOpen(false)} />}
      {pending === 'block' && (
        <ConfirmDialog
          message={t('winnerModal.confirmBlock', { user: winner.twitchUsername })}
          confirmLabel={t('common.confirm')}
          cancelLabel={t('common.cancel')}
          tone="danger"
          onConfirm={() => {
            onBlock(winner.id);
            setPending(null);
          }}
          onCancel={() => setPending(null)}
        />
      )}
    </>,
    document.body,
  );
}
