import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import type { Winner } from '../api/winners.api';
import type { StreamerNote } from '../api/notes.api';
import { notesApi } from '../api/notes.api';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { glassNested, glassPanel } from './streamer-dashboard/dashboardUi';

interface WinnerInfoModalProps {
  winner: Winner;
  onClose: () => void;
}

export default function WinnerInfoModal({ winner, onClose }: WinnerInfoModalProps) {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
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
    entryMode === 'keyword' && keyword ? t('winnerInfoModal.entryKeyword', { keyword }) : t('winnerInfoModal.entryAny');

  const wonWhen = format(new Date(winner.wonAt), 'd MMMM yyyy, HH:mm', { locale: dfLocale });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-dusk/92 p-4"
      onClick={onClose}
    >
      <div
        className={`${glassPanel} relative w-full max-w-md p-6 sm:p-7`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-lilac/40 to-transparent" />
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 flex items-center gap-1.5 rounded-xl border border-mist/10 bg-mist/[0.04] px-2.5 py-1.5 text-sm font-medium text-mist transition-colors hover:border-mist/15 hover:bg-mist/[0.08] hover:text-mist"
          aria-label={t('winnerInfoModal.closeAria')}
        >
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
          <span>{t('winnerInfoModal.close')}</span>
        </button>

        <h3 className="mb-5 pr-20 text-xs font-semibold uppercase tracking-wider text-haze">{t('winnerInfoModal.title')}</h3>

        <div className="mb-6 flex items-center gap-3">
          {getTwitchAvatarUrl(winner.user?.twitchAvatar, 150) ? (
            <img
              src={getTwitchAvatarUrl(winner.user?.twitchAvatar, 150)}
              alt={winner.twitchUsername}
              className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-lilac/25 ring-offset-2 ring-offset-plum"
            />
          ) : (
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-mist/10 text-lg text-shade ring-2 ring-mist/10">
              ?
            </div>
          )}
          <div className="min-w-0">
            <p className="text-lg font-semibold tracking-tight text-mist">{winner.twitchUsername}</p>
            <p className="text-sm text-shade">{t('winnerInfoModal.wonOn', { date: wonWhen })}</p>
          </div>
        </div>

        <dl className="space-y-2 text-sm">
          <div className={`${glassNested} px-3 py-2.5`}>
            <dt className="mb-0.5 text-[10px] font-medium uppercase tracking-wider text-shade">{t('winnerInfoModal.streamer')}</dt>
            <dd className="font-medium text-mist">{winner.streamer?.twitchChannelName || winner.streamer?.twitchUsername || '—'}</dd>
          </div>
          <div className={`${glassNested} px-3 py-2.5`}>
            <dt className="mb-0.5 text-[10px] font-medium uppercase tracking-wider text-shade">{t('winnerInfoModal.entryMode')}</dt>
            <dd className="leading-relaxed text-mist">{participationText}</dd>
          </div>
        </dl>

        <div className="mt-6 border-t border-mist/[0.08] pt-5">
          <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-shade">{t('winnerInfoModal.notes')}</p>
          {notesLoading ? (
            <p className="text-sm text-shade">{t('winnerInfoModal.notesLoading')}</p>
          ) : notes.length === 0 ? (
            <p className="rounded-xl border border-mist/[0.06] bg-veil/60 px-3 py-3 text-sm text-shade">{t('winnerInfoModal.noNotes')}</p>
          ) : (
            <ul className="max-h-36 space-y-2 overflow-y-auto pr-1">
              {notes.map((n) => (
                <li key={n.id} className={`${glassNested} px-3 py-2 text-xs leading-relaxed text-mist`}>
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
