import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuctionStore } from '../../store/auctionStore';
import { btnPrimary } from '../../theme/publicUi';
import { IconClose, IconList } from './auctionIcons';

interface AuctionBulkImportModalProps {
  onClose: () => void;
}

export function AuctionBulkImportModal({ onClose }: AuctionBulkImportModalProps) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const addLotsBulk = useAuctionStore((s) => s.addLotsBulk);

  const linesCount = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean).length;

  const handleImport = () => {
    if (!text.trim()) return;
    addLotsBulk(text);
    onClose();
  };

  const handleInsertSample = () => {
    setText(
      `Ведьмак 3: Дикая Охота - 500\nCyberpunk 2077 - 750\nElden Ring: Shadow of Erdtree - 1000\nSilent Hill 2 Remake - 400\nCS2 (Калибровка премьер) - 300\nDota 2 (Рейтинг) - 250`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Затемняющий фон */}
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />

      {/* Модалка */}
      <div className="vl-rise relative z-10 flex w-full max-w-lg flex-col rounded-2xl bg-[var(--hud-bg-solid)] p-5 ring-1 ring-white/[0.06] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--hud-bg-3)] text-peach">
              <IconList className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="vl-display text-lg font-semibold text-mist">{t('auction.bulkModalTitle')}</h3>
              <p className="text-xs text-shade">{t('auction.bulkModalSubtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-shade transition-colors hover:bg-white/[0.06] hover:text-mist"
          >
            <IconClose />
          </button>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between gap-3">
            <label className="font-num text-[11px] font-semibold uppercase tracking-[0.14em] text-shade">
              {t('auction.pasteListLabel')} · {linesCount}
            </label>
            <button
              type="button"
              onClick={handleInsertSample}
              className="text-[13px] font-semibold text-peach transition-colors hover:text-mist"
            >
              {t('auction.insertSample')}
            </button>
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            placeholder={`Игра 1 - 500\nИгра 2: 1000\nФильм 3 350\nЛюбое название`}
            className="w-full resize-y rounded-xl bg-[var(--hud-bg-3)] px-4 py-3 font-mono text-sm leading-relaxed text-mist outline-none placeholder:text-shade"
          />
          <p className="mt-2 text-[12px] leading-relaxed text-shade">{t('auction.bulkHelpTip')}</p>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-rose/35 bg-rose/12 px-4 text-sm font-semibold text-rose transition-colors hover:bg-rose/20"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={linesCount === 0}
            className={`${btnPrimary} h-10 rounded-xl px-4 text-sm disabled:opacity-40`}
          >
            {t('auction.importBtn')} ({linesCount})
          </button>
        </div>
      </div>
    </div>
  );
}
