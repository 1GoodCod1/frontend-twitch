import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuctionStore } from '../../store/auctionStore';
import { btnPrimary } from '../../theme/publicUi';
import { IconClose, IconInfo, IconList } from './auctionIcons';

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
      <div className="vl-rise relative z-10 w-full max-w-xl rounded-xl border border-mist/[0.1] bg-plum p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between border-b border-mist/[0.07] pb-4">
          <div className="flex items-center gap-2.5">
            <IconList className="h-5 w-5 text-peach shrink-0" />
            <div>
              <h3 className="vl-display text-lg font-semibold text-mist">{t('auction.bulkModalTitle')}</h3>
              <p className="text-xs text-shade">{t('auction.bulkModalSubtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-shade transition-colors hover:bg-mist/[0.06] hover:text-mist"
          >
            <IconClose />
          </button>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <label className="font-num text-[10px] uppercase tracking-[0.16em] text-shade">
              {t('auction.pasteListLabel')} ({linesCount} {t('auction.lotsCount')})
            </label>
            <button
              type="button"
              onClick={handleInsertSample}
              className="text-xs text-peach underline underline-offset-2 transition-colors hover:text-mist"
            >
              {t('auction.insertSample')}
            </button>
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={7}
            placeholder={`Игра 1 - 500\nИгра 2: 1000\nФильм 3 350\nЛюбое название`}
            className="w-full rounded-2xl border border-mist/[0.08] bg-dusk/80 p-4 font-mono text-xs leading-relaxed text-mist outline-none transition-colors placeholder:text-shade focus:border-lilac/40 sm:text-sm"
          />

          <p className="mt-2 flex items-start gap-1.5 text-xs leading-relaxed text-shade">
            <IconInfo className="mt-0.5 text-shade/80" />
            <span>{t('auction.bulkHelpTip')}</span>
          </p>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-mist/[0.07] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="vl-hover inline-flex items-center justify-center rounded-lg border border-rose/35 bg-rose/12 px-5 py-2.5 font-ui text-xs font-semibold text-rose transition-colors hover:border-rose/55 hover:bg-rose/20 sm:text-sm"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={handleImport}
            disabled={linesCount === 0}
            className={`${btnPrimary} px-6 py-2.5 text-xs sm:text-sm disabled:opacity-50`}
          >
            {t('auction.importBtn')} ({linesCount})
          </button>
        </div>
      </div>
    </div>
  );
}
