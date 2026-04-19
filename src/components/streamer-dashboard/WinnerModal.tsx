import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { getTwitchAvatarUrl } from '../../utils/avatar';
import WinnerModalTimer from '../WinnerModalTimer';
import WinnerModalStats from './WinnerModalStats';
import WinnerModalResponse from './WinnerModalResponse';
import WinnerModalNotes from './WinnerModalNotes';
import type { Winner } from '../../api/winners.api';
import type { TwitchUserStats } from '../../api/public.api';
import type { StreamerNote } from '../../api/notes.api';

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
  onCheckBot: () => void;
  onReroll: (id: string) => void;
  onAddNote: () => void;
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
  onCheckBot,
  onReroll,
  onAddNote,
}: WinnerModalProps) {
  const userId = winner?.userId ?? winner?.user?.id;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="relative overflow-hidden w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border-2 border-violet-500/50 bg-panel-elevated/95 shadow-[0_0_0_1px_rgba(139,92,246,0.35),0_25px_50px_-12px_rgba(0,0,0,0.6)] ring-1 ring-inset ring-violet-400/30">
        <div className="absolute top-0 right-0 w-64 h-64 bg-accent/5 rounded-full -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-violet-500/5 rounded-full translate-y-1/2 -translate-x-1/2" />
        <div className="relative p-8">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 flex items-center gap-2 px-3 py-2 rounded-xl border border-violet-500/40 bg-violet-500/10 text-zinc-300 hover:bg-violet-500/25 hover:border-violet-400/60 hover:text-white transition-colors z-10 text-sm font-medium"
            aria-label="Закрыть"
          >
            <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span>Закрыть</span>
          </button>

          {/* Header: avatar, name, date, timer — симметричные отступы под кнопку «Закрыть» для выравнивания по центру */}
          <div className="relative overflow-hidden text-center mb-8 pl-24 pr-24 rounded-xl border border-emerald-800/50 bg-gradient-to-br from-white/5 via-transparent to-transparent p-6">
            <div className="absolute top-0 right-0 w-24 h-24 bg-accent/10 rounded-full -translate-y-1/2 translate-x-1/2" />
            <h2 className="text-xs font-semibold text-zinc-400 mb-5 uppercase tracking-wider">Победитель</h2>
            <div className="relative flex flex-col items-center justify-center gap-3">
              {getTwitchAvatarUrl(winner.user?.twitchAvatar, 150) ? (
                <img
                  src={getTwitchAvatarUrl(winner.user?.twitchAvatar, 150)}
                  alt={winner.twitchUsername}
                  className="h-20 w-20 rounded-full ring-2 ring-violet-400/30 object-cover"
                />
              ) : (
                <div className="h-20 w-20 rounded-full bg-white/10 flex items-center justify-center text-zinc-500 text-2xl ring-2 ring-violet-400/30">
                  ?
                </div>
              )}
              <p className="text-xl font-semibold text-white">{winner.twitchUsername}</p>
              {winner.wonAt && (
                <p className="text-sm text-zinc-400">
                  {format(new Date(winner.wonAt), 'dd MMM yyyy HH:mm', { locale: ru })}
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

          {/* Stats */}
          <div className="mb-6">
            <h3 className="text-xs font-semibold text-zinc-400 mb-3 uppercase tracking-wider">Статистика</h3>
            <WinnerModalStats winner={winner} winnerStats={winnerStats} statsForWinnerId={statsForWinnerId} />
          </div>

          {/* Action buttons */}
          <div className="relative overflow-hidden rounded-xl border border-emerald-800/50 bg-gradient-to-br from-white/5 to-transparent p-4 mb-4">
            <div className="absolute top-0 right-0 w-16 h-16 bg-accent/10 rounded-full -translate-y-1/2 translate-x-1/2" />
            <div className="relative flex flex-wrap justify-center gap-3">
              <a
                href={`https://www.twitch.tv/${winner.twitchUsername}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border border-violet-500/40 bg-violet-500/10 text-zinc-300 hover:bg-violet-500/25 hover:border-violet-400/60 hover:text-white"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                </svg>
                Профиль
              </a>
              <a
                href={`https://www.twitch.tv/${winner.twitchUsername}/following`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border border-violet-500/40 bg-violet-500/10 text-zinc-300 hover:bg-violet-500/25 hover:border-violet-400/60 hover:text-white"
              >
                Подписчики
              </a>
              <button
                type="button"
                onClick={onCheckBot}
                disabled={analyzingBot || !userId}
                className="inline-flex items-center px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border border-violet-500/40 bg-violet-500/10 text-zinc-300 hover:bg-violet-500/25 hover:border-violet-400/60 hover:text-white disabled:opacity-50 disabled:pointer-events-none"
              >
                {analyzingBot ? 'Проверка...' : 'Проверка на бота'}
              </button>
              <button
                type="button"
                onClick={() => onReroll(winner.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors border border-violet-500/40 bg-violet-500/10 text-zinc-300 hover:bg-violet-500/25 hover:border-violet-400/60 hover:text-white"
              >
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Реролл
              </button>
            </div>
          </div>

          {/* Response */}
          <div className="relative overflow-hidden rounded-xl border border-amber-500/20 bg-gradient-to-br from-amber-500/5 via-panel to-panel p-4 mb-4">
            <div className="absolute top-0 right-0 w-16 h-16 bg-amber-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
            <h3 className="text-xs font-semibold text-amber-400/90 mb-3 uppercase tracking-wider">Ответ победителя</h3>
            <WinnerModalResponse winner={winner} />
          </div>

          {/* Notes */}
          <div className="relative overflow-hidden rounded-xl border border-violet-500/20 bg-gradient-to-br from-violet-500/5 via-panel to-panel p-4">
            <div className="absolute top-0 right-0 w-16 h-16 bg-violet-400/5 rounded-full -translate-y-1/2 translate-x-1/2" />
            <h3 className="text-xs font-semibold text-violet-400/90 mb-3 uppercase tracking-wider">Заметки</h3>
            <WinnerModalNotes
              notesLoading={notesLoading}
              winnerNotes={winnerNotes}
              newNoteText={newNoteText}
              onNewNoteChange={setNewNoteText}
              onAddNote={onAddNote}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
