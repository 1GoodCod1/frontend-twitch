import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import type { StreamerNote } from '../../api/notes.api';

interface WinnerModalNotesProps {
  notesLoading: boolean;
  winnerNotes: StreamerNote[];
  newNoteText: string;
  onNewNoteChange: (value: string) => void;
  onAddNote: () => void;
}

export default function WinnerModalNotes({
  notesLoading,
  winnerNotes,
  newNoteText,
  onNewNoteChange,
  onAddNote,
}: WinnerModalNotesProps) {
  if (notesLoading) {
    return <p className="text-zinc-500 text-sm">Загрузка...</p>;
  }

  const hasNotes = winnerNotes.length > 0;

  return (
    <>
      {hasNotes && (
        <div className="mb-4">
          <h4 className="text-xs font-medium text-violet-400/80 mb-2 uppercase tracking-wider">История заметок</h4>
          <ul className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {[...winnerNotes].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((n) => (
              <li key={n.id} className="text-sm text-zinc-300 bg-white/5 rounded-lg px-3 py-2 border border-emerald-800/50">
                <span className="text-zinc-300">{n.note}</span>
                <span className="text-xs text-zinc-500 ml-2">
                  {format(new Date(n.createdAt), 'dd.MM.yyyy HH:mm', { locale: ru })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex gap-2">
        <input
          type="text"
          value={newNoteText}
          onChange={(e) => onNewNoteChange(e.target.value)}
          placeholder="Добавить заметку..."
          className="flex-1 px-3 py-2 bg-white/5 border border-emerald-800/50 rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500/30 text-sm"
        />
        <button
          type="button"
          onClick={onAddNote}
          disabled={!newNoteText.trim()}
          className="px-3 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white rounded-xl text-sm font-medium transition-colors"
        >
          Добавить
        </button>
      </div>
    </>
  );
}
