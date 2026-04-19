import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import type { Winner } from '../api/winners.api';
import type { StreamerNote } from '../api/notes.api';
import { notesApi } from '../api/notes.api';
import { getTwitchAvatarUrl } from '../utils/avatar';

interface WinnerInfoModalProps {
  winner: Winner;
  onClose: () => void;
}

export default function WinnerInfoModal({ winner, onClose }: WinnerInfoModalProps) {
  const [notes, setNotes] = useState<StreamerNote[]>([]);
  const [notesLoading, setNotesLoading] = useState(true);

  useEffect(() => {
    if (!winner.id) return;
    setNotesLoading(true);
    notesApi
      .getByWinner(winner.id)
      .then(setNotes)
      .catch(() => setNotes([]))
      .finally(() => setNotesLoading(false));
  }, [winner.id]);

  const entryMode = winner.giveaway?.settings?.entryMode;
  const keyword = winner.giveaway?.settings?.keyword;
  const participationText =
    entryMode === 'keyword' && keyword ? `Участие по слову: «${keyword}»` : 'Любое сообщение';

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-panel-elevated rounded-xl border border-panel-border p-6 w-full max-w-md shadow-2xl relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-violet-500/40 bg-violet-500/10 text-zinc-300 hover:bg-violet-500/25 hover:border-violet-400/60 hover:text-white transition-colors text-sm font-medium"
          aria-label="Закрыть"
        >
          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
          <span>Закрыть</span>
        </button>

        <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-4 pr-24">
          Информация о победителе
        </h3>

        <div className="flex items-center gap-3 mb-5">
          {getTwitchAvatarUrl(winner.user?.twitchAvatar, 150) ? (
            <img
              src={getTwitchAvatarUrl(winner.user?.twitchAvatar, 150)}
              alt={winner.twitchUsername}
              className="h-12 w-12 rounded-full object-cover shrink-0 ring-1 ring-violet-400/30"
            />
          ) : (
            <div className="h-12 w-12 rounded-full bg-panel-muted flex items-center justify-center shrink-0 text-zinc-500 text-lg">
              ?
            </div>
          )}
          <div className="min-w-0">
            <p className="text-base font-medium text-white">{winner.twitchUsername}</p>
            <p className="text-xs text-zinc-500">
              Выиграл {format(new Date(winner.wonAt), 'd MMMM yyyy, HH:mm', { locale: ru })}
            </p>
          </div>
        </div>

        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-zinc-500 text-xs uppercase tracking-wider mb-0.5">Стример</dt>
            <dd className="text-white font-medium">
              {winner.streamer?.twitchChannelName || winner.streamer?.twitchUsername || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500 text-xs uppercase tracking-wider mb-0.5">Розыгрыш</dt>
            <dd className="text-white">{winner.giveaway?.title || '—'}</dd>
          </div>
          <div>
            <dt className="text-zinc-500 text-xs uppercase tracking-wider mb-0.5">Режим участия</dt>
            <dd className="text-white">{participationText}</dd>
          </div>
        </dl>

        <div className="mt-5 pt-4 border-t border-panel-border">
          <dt className="text-zinc-500 text-xs uppercase tracking-wider mb-2">Заметки</dt>
          {notesLoading ? (
            <p className="text-zinc-500 text-xs">Загрузка…</p>
          ) : notes.length === 0 ? (
            <p className="text-zinc-500 text-xs">Нет заметок</p>
          ) : (
            <ul className="space-y-2 max-h-32 overflow-y-auto">
              {notes.map((n) => (
                <li
                  key={n.id}
                  className="text-xs text-zinc-300 bg-panel rounded-lg px-3 py-2 border border-panel-border"
                >
                  {n.note}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
