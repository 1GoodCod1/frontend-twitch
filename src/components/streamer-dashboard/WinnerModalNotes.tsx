import { useState } from 'react';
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
  const [open, setOpen] = useState(false);
  if (notesLoading) {
    return <p className="text-sm text-shade">{t('winnerModalNotes.loading')}</p>;
  }

  const hasNotes = winnerNotes.length > 0;

  return (
    <div className="rounded-2xl border border-mist/10 bg-mist/[0.03] px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-haze">{t('winnerModal.notesHeading')}</p>
        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="rounded-full border border-mist/15 px-3 py-1 text-xs font-medium text-mist transition-colors hover:border-mist/30"
          >
            + {t('winnerModalNotes.add')}
          </button>
        )}
      </div>
      {hasNotes && (
        <ul className="mt-2.5 max-h-28 space-y-1.5 overflow-y-auto">
          {[...winnerNotes].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((n) => (
            <li key={n.id} className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 text-mist">{n.note}</span>
              <span className="shrink-0 font-num text-[11px] tabular-nums text-shade">
                {format(new Date(n.createdAt), 'dd.MM HH:mm', { locale: dfLocale })}
              </span>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <div className="mt-2.5 flex gap-2">
          <input
            type="text"
            autoFocus
            value={newNoteText}
            onChange={(e) => onNewNoteChange(e.target.value)}
            placeholder={t('winnerModalNotes.placeholder')}
            className={`${inputDashboard} flex-1 py-1.5`}
          />
          <button
            type="button"
            onClick={onAddNote}
            disabled={!newNoteText.trim()}
            className="shrink-0 rounded-full bg-mist/10 px-3 py-1.5 text-sm font-medium text-mist transition-colors hover:bg-mist/15 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {t('winnerModalNotes.add')}
          </button>
        </div>
      )}
    </div>
  );
}
