import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { fairnessApi } from '../../api/fairness.api';
import { PixelGridCanvas } from '../public-giveaway/PixelGridCanvas';

interface StreamerGridModalProps {
  giveawayId: string;
  count: number;
  picked: number | null;
  busy: boolean;
  onPick: (index: number) => void;
  onScanDone?: () => void;
  onClose: () => void;
}

/** Полноэкранная сетка. Клик только жест: победителя выбирает сервер. */
export function StreamerGridModal({ giveawayId, count, picked, busy, onPick, onScanDone, onClose }: StreamerGridModalProps) {
  const { t, i18n } = useTranslation();
  const frozenCount = useRef(Math.max(1, count)).current;
  const countLabel = new Intl.NumberFormat(i18n.language).format(frozenCount);
  const [shuffleKey, setShuffleKey] = useState(0);
  const [isShuffling, setIsShuffling] = useState(false);
  const [landTicket, setLandTicket] = useState<number | null>(null);

  useEffect(() => {
    if (picked == null) {
      setLandTicket(null);
      return;
    }
    let stop = false;
    const load = async () => {
      for (let attempt = 0; attempt < 8 && !stop; attempt++) {
        try {
          const cert = await fairnessApi.getPublicCertificate(giveawayId);
          const roll = [...cert.fairness.rolls].reverse().find((item) => item.outcome === 'WON' && item.winningTicket > 0);
          if (roll) {
            setLandTicket(roll.winningTicket);
            return;
          }
        } catch {
          /* следующий заход */
        }
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    };
    void load();
    return () => {
      stop = true;
    };
  }, [picked, giveawayId]);

  return createPortal(
    <div className="vl fixed inset-0 z-[90]" style={{ background: 'var(--hud-bg-solid)' }}>
      <PixelGridCanvas
        count={frozenCount}
        lockedIndex={picked}
        revealed={false}
        shuffleKey={shuffleKey}
        landTicket={landTicket}
        onShuffleEnd={() => setIsShuffling(false)}
        onScanDone={onScanDone}
        onCell={() => {}}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-end gap-2.5 p-4 sm:p-5">
        <p className="hud-panel hud-panel-flat flex items-baseline gap-2 bg-[var(--hud-bg-solid)] px-4 py-2">
          <span className="hud-num text-[22px] text-mist">{countLabel}</span>
          <span className="hud-label">{t('hud.participants')}</span>
        </p>
        <button type="button" onClick={onClose} disabled={busy || picked != null} className="hud-btn hud-btn-ghost pointer-events-auto h-10 px-5 text-[14px]">
          {t('common.close')} ✕
        </button>
      </div>

      {picked == null && (
        <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3">
          <button
            type="button"
            disabled={busy || isShuffling}
            onClick={() => {
              setIsShuffling(true);
              setShuffleKey((key) => key + 1);
            }}
            className="hud-btn h-14 px-8 text-[18px]"
          >
            {isShuffling ? t('publicGiveaway.gridShuffling') : t('publicGiveaway.gridShuffle')}
          </button>
          <button
            type="button"
            disabled={busy || isShuffling}
            onClick={() => onPick(0)}
            className="hud-btn h-14 px-10 text-[18px]"
          >
            {t('publicGiveaway.gridScan')}
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}
