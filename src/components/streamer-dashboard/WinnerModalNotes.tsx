import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import type { StreamerNote } from '../../api/notes.api';
import { dateFnsLocaleForUi } from '../../utils/dateFnsLocale';

interface WinnerModalNotesProps {
  notesLoading: boolean;
  winnerNotes: StreamerNote[];
  newNoteText: string;
  onNewNoteChange: (value: string) => void;
  onAddNote: () => void;
}

/** Заметки о победителе: кнопка в шапке с числом заметок, по клику — панель со списком и полем ввода. */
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
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const count = winnerNotes.length;
  const sorted = [...winnerNotes].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`flex h-10 items-center gap-2 rounded-xl px-3.5 text-[13px] font-semibold transition-colors ${
          open ? 'bg-white/[0.14] text-mist' : 'bg-[var(--hud-bg-3)] text-haze hover:bg-white/[0.12] hover:text-mist'
        }`}
      >
        {notesLoading ? (
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/10 border-t-peach" aria-hidden />
        ) : (
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        )}
        {t('winnerModal.notesHeading')}
        {count > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-md bg-peach px-1 font-num text-[11px] font-bold text-[var(--stv-on-accent)]">
            {count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-30 mt-2 w-[min(22rem,calc(100vw-3rem))] rounded-2xl bg-[var(--color-raised)] p-3 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.85)]">
          {sorted.length > 0 && (
            <ul className="vl-scroll mb-2.5 max-h-48 space-y-1 overflow-y-auto">
              {sorted.map((n) => (
                <li key={n.id} className="rounded-lg bg-[var(--hud-bg-3)] px-3 py-2">
                  <p className="break-words text-[13px] leading-snug text-mist">{n.note}</p>
                  <p className="mt-0.5 font-num text-[11px] text-shade">
                    {format(new Date(n.createdAt), 'dd.MM HH:mm', { locale: dfLocale })}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newNoteText.trim()) onAddNote();
            }}
          >
            <input
              type="text"
              autoFocus
              value={newNoteText}
              onChange={(e) => onNewNoteChange(e.target.value)}
              placeholder={t('winnerModalNotes.placeholder')}
              className="hud-input h-10 min-w-0 flex-1 text-[13px]"
            />
            <button type="submit" disabled={!newNoteText.trim()} className="hud-btn h-10 shrink-0 px-4 text-[13px]">
              {t('winnerModalNotes.add')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
