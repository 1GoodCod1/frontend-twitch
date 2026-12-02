import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { PixelGridCanvas } from '../public-giveaway/PixelGridCanvas';
import { btnGhost } from '../public-giveaway/publicGiveawayUi';

interface StreamerGridModalProps {
  count: number;
  picked: number | null;
  busy: boolean;
  onPick: (index: number) => void;
  onClose: () => void;
}

/** Полноэкранная сетка. Клик только жест: победителя выбирает сервер. */
export function StreamerGridModal({ count, picked, busy, onPick, onClose }: StreamerGridModalProps) {
  const { t, i18n } = useTranslation();
  const frozenCount = useRef(Math.max(1, count)).current;
  const countLabel = new Intl.NumberFormat(i18n.language).format(frozenCount);

  return createPortal(
    <div className="vl fixed inset-0 z-[90] bg-[#101012]">
      <PixelGridCanvas
        count={frozenCount}
        lockedIndex={picked}
        revealed={false}
        onCell={(index) => {
          if (busy) return;
          onPick(index);
        }}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 sm:p-5">
        <p className="rounded-full bg-black/60 px-4 py-2 font-num text-[11px] uppercase tracking-[0.16em] text-mist">
          {busy ? t('publicGiveaway.gridWaiting') : t('publicGiveaway.gridHint')}
        </p>
        <p className="rounded-full bg-black/60 px-4 py-2 font-num text-[12px] tabular-nums text-haze">{countLabel}</p>
      </div>

      <button type="button" onClick={onClose} disabled={busy} className={`${btnGhost} absolute right-4 top-16 z-10 px-4 py-2 sm:right-5`}>
        {t('common.close')}
      </button>
    </div>,
    document.body,
  );
}
