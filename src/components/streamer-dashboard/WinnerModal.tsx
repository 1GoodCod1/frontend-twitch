import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import WinnerModalTimer from '../WinnerModalTimer';
import WinnerModalStats from './WinnerModalStats';
import WinnerModalResponse from './WinnerModalResponse';
import WinnerModalNotes from './WinnerModalNotes';
import type { Winner } from '../../api/winners.api';
import type { TwitchUserStats } from '../../api/public.api';
import type { StreamerNote } from '../../api/notes.api';
import { glassNested, glassPanel } from './dashboardUi';
import { getGiveawayAccent } from './giveawayAccent';

interface WinnerModalProps {
  winner: Winner;
  showModal: boolean;
  onClose: () => void;
  winnerStats: TwitchUserStats | null;
  statsForWinnerId: string | null;
  analyzingBot: boolean;
  winnerNotes: StreamerNote[];
  newNoteText: string;
  setNewNoteText: (v: string) => void;
  notesLoading: boolean;
  /** Сколько активных победителей (WON) уже выбрано в этом розыгрыше — для прогресса в шапке. */
  wonCount: number;
  /** Общее количество запланированных победителей (1..3). */
  winnersCount: number;
  onCheckBot: () => void;
  onReroll: (id: string) => void;
  onBlock: (id: string) => void;
  onAddNote: () => void;
  /** Серверное завершение розыгрыша и закрытие цикла (когда карточка активного розыгрыша уже скрыта — таймер и т.п.). */
  onEndGiveaway: () => void;
  isEnding: boolean;
}

export default function WinnerModal({
  winner,
  showModal,
  onClose,
  winnerStats,
  statsForWinnerId,
  analyzingBot,
  winnerNotes,
  newNoteText,
  setNewNoteText,
  notesLoading,
  wonCount,
  winnersCount,
  onCheckBot,
  onReroll,
  onBlock,
  onAddNote,
  onEndGiveaway,
  isEnding,
}: WinnerModalProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const userId = winner?.userId ?? winner?.user?.id;
  const accent = getGiveawayAccent(winner.giveawayId);
  const giveawayTitle = winner.giveaway?.title || t('winnerModal.defaultTitle');

  const handleRerollClick = () => {
    if (window.confirm(t('winnerModal.confirmReroll'))) {
      onReroll(winner.id);
    }
  };

  const handleBlockClick = () => {
    if (
      window.confirm(t('winnerModal.confirmBlock', { user: winner.twitchUsername }))
    ) {
      onBlock(winner.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        className={`${glassPanel} relative max-h-[90vh] w-full max-w-3xl overflow-hidden overflow-y-auto border-l-4 ${accent.border}`}
      >
        <div className={`pointer-events-none absolute inset-x-0 top-0 h-1 ${accent.progressFill} opacity-80`} />
        <div className={`pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full ${accent.bgSoft} blur-3xl`} />
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-cyan-500/10 blur-3xl" />

        {/* Шапка-идентификатор розыгрыша — чтобы при 2-х одновременных розыгрышах не путать модалки */}
        <div
          className={`relative flex flex-wrap items-center justify-between gap-3 border-b ${accent.border} ${accent.bgSoft} px-6 py-3 sm:px-8`}
        >
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">{t('winnerModal.giveawayHeading')}</p>
            <p className={`truncate text-base font-semibold ${accent.text}`}>{giveawayTitle}</p>
          </div>
          <div
            className={`shrink-0 rounded-xl border ${accent.border} bg-black/30 px-3 py-1.5 text-center`}
            aria-label={t('winnerModal.winnersProgressAria', { won: wonCount, total: winnersCount })}
          >
            <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">{t('winnerModal.winnersHeading')}</p>
            <p className={`text-sm font-semibold tabular-nums ${accent.text}`}>
              {wonCount} / {winnersCount}
            </p>
          </div>
        </div>

        <div className="relative p-6 sm:p-8">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 z-10 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm font-medium text-zinc-300 transition-colors hover:border-white/15 hover:bg-white/[0.08] hover:text-white"
            aria-label={t('winnerModal.closeAria')}
          >
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span>{t('winnerModal.close')}</span>
          </button>

          <div
            className={`${glassNested} relative mb-6 overflow-hidden px-6 pb-6 pt-8 text-center pl-24 pr-24 sm:pl-28 sm:pr-28`}
          >
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(139,92,246,0.12),transparent_60%)]" />
            <h2 className="relative mb-5 text-xs font-semibold uppercase tracking-wider text-zinc-400">{t('winnerModal.winnerHeading')}</h2>
            <div className="relative flex flex-col items-center justify-center gap-3">
              {getTwitchAvatarUrl(winner.user?.twitchAvatar, 150) ? (
                <img
                  src={getTwitchAvatarUrl(winner.user?.twitchAvatar, 150)}
                  alt={winner.twitchUsername}
                  className="h-20 w-20 rounded-full object-cover ring-2 ring-violet-500/30 ring-offset-2 ring-offset-zinc-900/80"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white/10 text-2xl text-zinc-500 ring-2 ring-white/10">
                  ?
                </div>
              )}
              <div className="flex items-center justify-center gap-2">
                <p className="text-xl font-semibold tracking-tight text-white">{winner.twitchUsername}</p>
                {winnerStats?.badges && winnerStats.badges.length > 0 && (
                  <div className="flex items-center gap-1">
                    {winnerStats.badges.map((badge, idx) => (
                      <div key={`${badge.setID}-${badge.version}-${idx}`} className="group relative">
                        <img 
                          src={badge.imageURL} 
                          alt={badge.title}
                          className="h-5 w-5 transition-transform hover:scale-110"
                        />
                        <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-zinc-800 px-2 py-1 text-[11px] font-medium text-zinc-100 opacity-0 shadow-xl ring-1 ring-white/10 transition-opacity group-hover:opacity-100">
                          {badge.title}
                          <div className="absolute top-full left-1/2 -ml-1 border-4 border-transparent border-t-zinc-800" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {winner.wonAt && (
                <p className="text-sm text-zinc-500">
                  {format(new Date(winner.wonAt), 'dd MMM yyyy HH:mm', { locale: dfLocale })}
                </p>
              )}
              <WinnerModalTimer
                wonAt={winner.wonAt}
                responseMessage={winner.responseMessage}
                respondedAt={winner.respondedAt}
                active={!!showModal && !winner.responseMessage && !winner.respondedAt}
              />
            </div>
          </div>

          <div className="mb-6">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">{t('winnerModal.statsHeading')}</h3>
            <WinnerModalStats
              winner={winner}
              winnerStats={winnerStats}
              statsForWinnerId={statsForWinnerId}
              analyzingBot={analyzingBot}
            />
          </div>

          <div className={`${glassNested} relative mb-4 overflow-hidden p-4`}>
            <div className="pointer-events-none absolute right-0 top-0 h-24 w-24 rounded-full bg-violet-500/10 blur-2xl" />
            <div className="relative flex flex-wrap justify-center gap-2 sm:gap-3">
              <a
                href={`https://www.twitch.tv/${winner.twitchUsername}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-twitch-purple/40 hover:bg-twitch-purple/15 hover:text-white"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                </svg>
                {t('winnerModal.profile')}
              </a>
              <button
                type="button"
                onClick={() => navigate(`/user/${winner.twitchUsername}/follows`)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-100"
              >
                <svg className="h-4 w-4 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                </svg>
                {t('winnerModal.subscriptions')}
              </button>
              <button
                type="button"
                onClick={onCheckBot}
                disabled={analyzingBot || !userId}
                className="inline-flex items-center rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-amber-500/35 hover:bg-amber-500/10 hover:text-amber-100 disabled:pointer-events-none disabled:opacity-50"
              >
                {analyzingBot ? t('winnerModal.botCheckLoading') : t('winnerModal.botCheck')}
              </button>
              <button
                type="button"
                onClick={handleRerollClick}
                title={t('winnerModal.rerollTitle')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/30 px-4 py-2.5 text-sm font-medium text-zinc-200 transition-colors hover:border-emerald-500/35 hover:bg-emerald-500/10 hover:text-emerald-100"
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
                onClick={handleBlockClick}
                title={t('winnerModal.blockTitle')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/[0.06] px-4 py-2.5 text-sm font-medium text-rose-200 transition-colors hover:border-rose-500/45 hover:bg-rose-500/15 hover:text-rose-100"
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
          </div>

          <div className="relative mb-4 overflow-hidden rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] p-4 backdrop-blur-sm">
            <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-amber-400/15 blur-2xl" />
            <h3 className="relative mb-3 text-xs font-semibold uppercase tracking-wider text-amber-300/95">{t('winnerModal.responseHeading')}</h3>
            <WinnerModalResponse winner={winner} />
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-violet-500/20 bg-violet-500/[0.06] p-4 backdrop-blur-sm">
            <div className="pointer-events-none absolute -bottom-6 -right-6 h-32 w-32 rounded-full bg-violet-500/15 blur-2xl" />
            <h3 className="relative mb-3 text-xs font-semibold uppercase tracking-wider text-violet-300/95">{t('winnerModal.notesHeading')}</h3>
            <WinnerModalNotes
              notesLoading={notesLoading}
              winnerNotes={winnerNotes}
              newNoteText={newNoteText}
              onNewNoteChange={setNewNoteText}
              onAddNote={onAddNote}
            />
          </div>

          <div
            className={`relative mt-6 flex flex-wrap items-center justify-end gap-3 border-t ${accent.border} bg-black/20 px-6 py-4 sm:px-8`}
          >
            <p className="mr-auto max-w-md text-xs text-zinc-500">
              {t('winnerModal.endHint')}
            </p>
            <button
              type="button"
              onClick={onEndGiveaway}
              disabled={isEnding}
              className="inline-flex min-w-[10rem] items-center justify-center rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-500 disabled:pointer-events-none disabled:opacity-50"
            >
              {isEnding ? t('winnerModal.ending') : t('winnerModal.finish')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
