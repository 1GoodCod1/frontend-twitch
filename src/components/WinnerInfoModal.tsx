import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import type { Winner } from '../api/winners.api';
import type { StreamerNote } from '../api/notes.api';
import { notesApi } from '../api/notes.api';
import { UserAvatar } from './common/UserAvatar';
import { WinnerStatusBadge } from './common/WinnerStatusBadge';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { WinnerChannelFacts } from './streamer-dashboard/WinnerChannelFacts';
import { containsTelegramCommand } from '../utils/telegramMask';
import WinnerModalResponse from './streamer-dashboard/WinnerModalResponse';

interface WinnerInfoModalProps {
  winner: Winner;
  onClose: () => void;
}

export default function WinnerInfoModal({ winner, onClose }: WinnerInfoModalProps) {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const [notes, setNotes] = useState<StreamerNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(true);
  const [newNote, setNewNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);

  useEffect(() => {
    if (!winner.id) return;
    setNotesLoading(true);
    notesApi
      .getByWinner(winner.id)
      .then(setNotes)
      .catch(() => setNotes([]))
      .finally(() => setNotesLoading(false));
  }, [winner.id]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim() || !winner.id) return;
    setSavingNote(true);
    try {
      const created = await notesApi.create(winner.id, newNote.trim());
      setNotes((prev) => [created, ...prev]);
      setNewNote('');
      toast.success(t('winnerModal.noteSaved') || 'Заметка сохранена');
    } catch {
      toast.error(t('winnerModal.noteError') || 'Не удалось сохранить заметку');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    setDeletingNoteId(noteId);
    try {
      await notesApi.delete(noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      toast.success(t('winnerModal.noteDeleted') || 'Заметка удалена');
    } catch {
      toast.error('Не удалось удалить заметку');
    } finally {
      setDeletingNoteId(null);
    }
  };

  const entryMode = winner.giveaway?.settings?.entryMode;
  const keyword = winner.giveaway?.settings?.keyword;
  const participationText =
    entryMode === 'keyword' && keyword ? t('winnerInfoModal.entryKeyword', { keyword }) : t('winnerInfoModal.entryAny');

  const wonWhen = format(new Date(winner.wonAt), 'd MMMM yyyy, HH:mm', { locale: dfLocale });

  return createPortal(
    <div
      className="hud-backdrop z-50"
      onClick={onClose}
    >
      <div
        className="hud-panel hud-modal flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Шапка модалки */}
        <div className="hud-head shrink-0 justify-between">
          <h3 className="hud-title text-[16px]">{t('winnerInfoModal.title')}</h3>
          <button
            type="button"
            onClick={onClose}
            className="hud-close"
            aria-label={t('winnerInfoModal.closeAria')}
          >
            <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            <span>{t('winnerInfoModal.close')}</span>
          </button>
        </div>

        {/* Прокручиваемое содержимое */}
        <div className="vl-scroll min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <UserAvatar
                url={winner.user?.twitchAvatar}
                username={winner.twitchUsername}
                size="lg"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="hud-title truncate text-[22px]">{winner.twitchUsername}</p>
                  <a
                    href={`https://twitch.tv/${winner.twitchUsername}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-shade transition-colors hover:text-peach"
                    title={t('winnersHistory.twitchProfile', 'Открыть профиль Twitch')}
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                  <WinnerStatusBadge className=""
                    status={winner.status}
                    rerollReason={winner.rerollReason}
                  />
                </div>
                <p className="mt-1 font-mono text-[11px] text-shade">{t('winnerInfoModal.wonOn', { date: wonWhen })}</p>
              </div>
            </div>

            <a
              href={`/user/${winner.twitchUsername}#channels`}
              target="_blank"
              rel="noreferrer"
              className="hud-btn hud-btn-ghost h-9 shrink-0 px-3 text-[12px]"
            >
              <span>{t('winnersHistory.subscriptionsBtn')}</span>
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          </div>

          <WinnerChannelFacts twitchUserId={winner.twitchUserId} hideTelegram={containsTelegramCommand(winner.responseMessage)} />

          <dl className="mt-5 space-y-2 text-sm">
            <div className={`hud-cell px-3.5 py-2.5`}>
              <dt className="hud-label mb-1">{t('winnerInfoModal.streamer')}</dt>
              <dd className="font-medium text-mist">{winner.streamer?.twitchChannelName || winner.streamer?.twitchUsername || '—'}</dd>
            </div>
            <div className={`hud-cell px-3.5 py-2.5`}>
              <dt className="hud-label mb-1">{t('winnerInfoModal.entryMode')}</dt>
              <dd className="leading-relaxed text-mist">{participationText}</dd>
            </div>
            {winner.responseMessage && (
              <div className={`hud-cell px-3.5 py-2.5`}>
                <dt className="hud-label mb-1">{t('winnersHistory.responseMessage')}</dt>
                <dd className="leading-relaxed text-mist">
                  <WinnerModalResponse winner={winner} />
                </dd>
              </div>
            )}
          </dl>

          {/* Заметки */}
          <div className="mt-5 border-t border-[var(--hud-line)] pt-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="hud-label">
                {t('winnerInfoModal.notes')} ({notes.length})
              </p>
            </div>

            {notesLoading ? (
              <p className="py-2 text-xs text-shade">{t('winnerInfoModal.notesLoading')}</p>
            ) : notes.length === 0 ? (
              <p className="hud-cell px-3 py-2.5 text-xs text-shade">
                {t('winnerInfoModal.noNotes')}
              </p>
            ) : (
              <ul className="max-h-40 space-y-2 overflow-y-auto pr-1">
                {notes.map((n) => (
                  <li
                    key={n.id}
                    className={`hud-cell group flex items-start justify-between gap-2 px-3 py-2 text-xs leading-relaxed text-mist`}
                  >
                    <span className="flex-1 break-words">{n.note}</span>
                    <button
                      type="button"
                      disabled={deletingNoteId === n.id}
                      onClick={() => void handleDeleteNote(n.id)}
                      className="shrink-0 text-shade opacity-0 transition-opacity hover:text-rose group-hover:opacity-100 disabled:opacity-50"
                      title="Удалить заметку"
                    >
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {/* Добавление новой заметки */}
            <form onSubmit={handleAddNote} className="mt-3 flex gap-2">
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Добавить заметку о победителе…"
                className="hud-input h-9 text-[13px]"
              />
              <button
                type="submit"
                disabled={savingNote || !newNote.trim()}
                className="hud-btn h-9 shrink-0 px-4 text-[15px]"
              >
                {savingNote ? '…' : '+'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
