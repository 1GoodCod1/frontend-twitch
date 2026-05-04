import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import type { StreamerNote } from '../../api/notes.api';
import { inputDashboard } from './dashboardUi';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';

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
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  if (notesLoading) {
    return <p className="text-sm text-zinc-500">{t('winnerModalNotes.loading')}</p>;
  }

  const hasNotes = winnerNotes.length > 0;

  return (
    <>
      {hasNotes && (
        <div className="mb-4">
          <h4 className="mb-2 text-xs font-medium uppercase tracking-wider text-violet-300/90">{t('winnerModalNotes.historyTitle')}</h4>
          <ul className="max-h-48 space-y-2 overflow-y-auto pr-1">
            {[...winnerNotes].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((n) => (
              <li
                key={n.id}
                className="rounded-lg border border-white/[0.08] bg-black/30 px-3 py-2 text-sm text-zinc-300 backdrop-blur-sm"
              >
                <span className="text-zinc-300">{n.note}</span>
                <span className="text-xs text-zinc-500 ml-2">
                  {format(new Date(n.createdAt), 'dd.MM.yyyy HH:mm', { locale: dfLocale })}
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
          placeholder={t('winnerModalNotes.placeholder')}
          className={`${inputDashboard} flex-1`}
        />
        <button
          type="button"
          onClick={onAddNote}
          disabled={!newNoteText.trim()}
          className="shrink-0 rounded-xl bg-twitch-purple px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_28px_-6px_rgba(145,70,255,0.45)] transition-all hover:bg-[#7c3aed] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
        >
          {t('winnerModalNotes.add')}
        </button>
      </div>
    </>
  );
}
