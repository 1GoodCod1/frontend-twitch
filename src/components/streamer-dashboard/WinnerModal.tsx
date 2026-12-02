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
import type { Winner } from '../../api/winners.api';
import type { TwitchUserStats } from '../../api/public.api';
import type { StreamerNote } from '../../api/notes.api';
import { ConfirmDialog } from './ConfirmDialog';
import { btnCancel, glassPanel } from './dashboardUi';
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
  const avatar = getTwitchAvatarUrl(winner.user?.twitchAvatar, 70);

  return createPortal(
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4">
        <div className={`${glassPanel} relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden`}>
          <header className="flex items-center gap-3 px-5 pt-4">
            <p className={`min-w-0 flex-1 truncate text-sm font-semibold ${accent.text}`}>
              {entryLabel || t('winnerModal.giveawayHeading')}
            </p>
            <span
              className="shrink-0 font-num text-xs tabular-nums text-haze"
              aria-label={t('winnerModal.winnersProgressAria', { won: wonCount, total: winnersCount })}
            >
              {wonCount}/{winnersCount}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-xs text-haze transition-colors hover:bg-mist/[0.06] hover:text-mist"
              aria-label={t('winnerModal.closeAria')}
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
              {t('winnerModal.close')}
            </button>
          </header>

          <div className="vl-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-4 pt-5">
            <div className="flex items-start gap-3">
              {avatar ? (
                <img src={avatar} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-mist/10 text-sm text-shade">?</div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-1.5">
                  <p className="truncate text-2xl font-semibold leading-none tracking-tight text-mist">{winner.twitchUsername}</p>
                  {winnerStats?.badges?.map((badge, idx) => (
                    <img
                      key={`${badge.setID}-${badge.version}-${idx}`}
                      src={badge.imageURL}
                      alt={badge.title}
                      title={badge.title}
                      className="h-4 w-4 shrink-0"
                    />
                  ))}
                </div>
                {winner.wonAt && (
                  <p className="mt-1 text-xs text-shade">{format(new Date(winner.wonAt), 'dd MMM yyyy HH:mm', { locale: dfLocale })}</p>
                )}
              </div>
              <WinnerModalTimer
                wonAt={winner.wonAt}
                responseMessage={winner.responseMessage}
                respondedAt={winner.respondedAt}
                active={!!showModal && !winner.responseMessage && !winner.respondedAt}
                tone="soft"
              />
            </div>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <a
                href={`https://www.twitch.tv/${winner.twitchUsername}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-peach/30 bg-peach/10 px-3.5 py-2 text-sm font-medium text-peach transition-colors hover:bg-peach/20"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                </svg>
                {t('winnerModal.profile')}
              </a>
              <button
                type="button"
                onClick={() => navigate(`/user/${winner.twitchUsername}#channels`)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose/35 bg-rose/10 px-3.5 py-2 text-sm font-medium text-rose transition-colors hover:bg-rose/20"
              >
                <svg className="h-4 w-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
                {t('winnerModal.subscriptions')}
              </button>
              <button
                type="button"
                onClick={() => setPending('reroll')}
                title={t('winnerModal.rerollTitle')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3.5 py-2 text-sm font-medium text-amber-300 transition-colors hover:bg-amber-400/20"
              >
                <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose/40 bg-rose/10 px-3.5 py-2 text-sm font-medium text-rose transition-colors hover:bg-rose/20"
              >
                <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636m12.728 12.728A9 9 0 015.636 5.636"
                  />
                </svg>
                {t('winnerModal.block')}
              </button>
            </div>

            <div className="mt-5 border-t border-mist/10 pt-4">
              <WinnerModalStats winner={winner} winnerStats={winnerStats} statsForWinnerId={statsForWinnerId} />
            </div>

            <section className="mt-5 border-t border-mist/10 pt-4">
              <h3 className="mb-1 text-xs text-shade">{t('winnerModal.responseHeading')}</h3>
              <WinnerModalResponse winner={winner} />
            </section>

            <section className="mt-4">
              <WinnerModalNotes
                notesLoading={notesLoading}
                winnerNotes={winnerNotes}
                newNoteText={newNoteText}
                onNewNoteChange={setNewNoteText}
                onAddNote={onAddNote}
              />
              {lastEvent && (
                <div
                  className={`mt-2 rounded-lg border px-4 py-3 ${
                    lastIsReroll ? 'border-amber-400/30 bg-amber-400/[0.06]' : 'border-emerald-500/30 bg-emerald-500/[0.06]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-shade">{t('winnerModal.lastWin')}</p>
                    <p className="shrink-0 font-num text-xs tabular-nums text-haze">
                      {format(new Date(lastEvent.wonAt), 'dd MMM yyyy HH:mm', { locale: dfLocale })}
                    </p>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between gap-3">
                    <p className={`text-sm font-semibold ${lastIsReroll ? 'text-amber-300' : 'text-emerald-400'}`}>{lastOutcome}</p>
                    <p className="shrink-0 font-num text-sm font-semibold tabular-nums text-mist">
                      {t('winnerModal.lastWinAgo', { time: lastAgo })}
                    </p>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
      {pending === 'reroll' && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/45 p-4" onClick={() => setPending(null)}>
          <div
            className="w-full max-w-md rounded-lg border border-mist/[0.08] bg-plum p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-lg font-semibold text-mist">{t('winnerModal.rerollWhy')}</p>
            <div className="mt-5 grid grid-cols-1 gap-2">
              {(
                [
                  ['COOLDOWN', 'winnerModal.reasonCooldown', 'border-amber-500/20 hover:border-amber-500/50 hover:bg-amber-500/10 text-amber-300', 'bg-amber-400'],
                  ['NO_RESPONSE', 'winnerModal.reasonNoResponse', 'border-orange-500/20 hover:border-orange-500/50 hover:bg-orange-500/10 text-orange-300', 'bg-orange-400'],
                  ['SUSPICIOUS', 'winnerModal.reasonSuspicious', 'border-purple-500/20 hover:border-purple-500/50 hover:bg-purple-500/10 text-purple-300', 'bg-purple-400'],
                  ['TWINK', 'winnerModal.reasonTwink', 'border-rose-500/20 hover:border-rose-500/50 hover:bg-rose-500/10 text-rose-300', 'bg-rose-400'],
                ] as const
              ).map(([reason, key, colorClasses, dotColor]) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => {
                    onReroll(winner.id, reason);
                    setPending(null);
                  }}
                  className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors ${colorClasses}`}
                >
                  <span className={`h-2 w-2 rounded-full ${dotColor}`} />
                  <span>{t(key)}</span>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setPending(null)} className={`${btnCancel} mt-5 px-4 py-2 text-xs`}>
              {t('common.cancel')}
            </button>
          </div>
        </div>
      )}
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
