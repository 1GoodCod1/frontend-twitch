import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PublicGiveawayDrawState, PublicGiveawayWinner } from '../../api/public-giveaway.api';
import { initialOf } from '../../utils/deterministicAvatar';
import { PixelGridCanvas } from './PixelGridCanvas';
import { PublicWinnerResponsePanel } from './PublicWinnerResponsePanel';
import { btnGhost } from './publicGiveawayUi';

interface PixelGridDrawModalProps {
  winners: PublicGiveawayWinner[] | null;
  drawState: PublicGiveawayDrawState | null;
  participantCount: number;
  busy: boolean;
  onPick: () => void;
  onClose: () => void;
}

export function PixelGridDrawModal({
  winners,
  drawState,
  participantCount,
  busy,
  onPick,
  onClose,
}: PixelGridDrawModalProps) {
  const { t, i18n } = useTranslation();
  const frozenCount = useRef(Math.max(1, participantCount)).current;
  const [picked, setPicked] = useState<number | null>(null);
  const [responseOpen, setResponseOpen] = useState(true);
  const wasBusy = useRef(false);
  const responseKey = drawState
    ? `${drawState.wonAt}:${drawState.winners.map((w) => w.twitchUserId || w.username).join()}`
    : '';
  const seenResponseKey = useRef(responseKey);

  useEffect(() => {
    if (!responseKey || responseKey === seenResponseKey.current) return;
    seenResponseKey.current = responseKey;
    setResponseOpen(true);
  }, [responseKey]);

  useEffect(() => {
    if (wasBusy.current && !busy && !(winners && winners.length)) setPicked(null);
    wasBusy.current = busy;
  }, [busy, winners]);

  const revealed = !!winners?.length;
  const countLabel = new Intl.NumberFormat(i18n.language).format(frozenCount);
  const hint = busy
    ? t('publicGiveaway.gridWaiting')
    : revealed
      ? t('publicGiveaway.gridHintAgain')
      : t('publicGiveaway.gridHint');

  return (
    <div className="vl fixed inset-0 z-[100] bg-[#101012]">
      <PixelGridCanvas
        count={frozenCount}
        lockedIndex={picked}
        revealed={revealed}
        onCell={(index) => {
          if (busy) return;
          setPicked(index);
          onPick();
        }}
      />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-4 sm:p-5">
        <p
          className="rounded-full bg-black/60 px-4 py-2 font-num text-[11px] uppercase tracking-[0.16em] text-mist"
          aria-live="polite"
        >
          {hint}
        </p>
        <p className="rounded-full bg-black/60 px-4 py-2 font-num text-[12px] tabular-nums text-haze">
          {countLabel}
        </p>
      </div>

      <button
        type="button"
        onClick={onClose}
        className={`${btnGhost} absolute right-4 top-16 z-10 px-4 py-2 sm:right-5`}
      >
        {t('common.close')}
      </button>

      {revealed && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
          <ul className="flex w-full max-w-md flex-col gap-3">
            {winners.map((w) => (
              <li
                key={w.twitchUserId || w.username}
                className="relative overflow-hidden rounded-3xl border border-[#ff3b30]/30 bg-[#0c0e0c]/92 px-6 py-5 shadow-[0_28px_70px_-24px_rgba(0,0,0,0.9)]"
              >
                <div className="flex min-w-0 items-center gap-5">
                  <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border border-[#ff3b30]/35 bg-[#2a1212] font-num text-2xl font-semibold text-[#ff3b30]">
                    {initialOf(w.username)}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-num text-[11px] uppercase tracking-[0.22em] text-[#ff3b30]">
                      {winners.length > 1 ? t('publicGiveaway.winnersTitle') : t('publicGiveaway.winnerTitle')}
                    </span>
                    <span className="vl-display mt-1 block truncate text-[2rem] font-semibold leading-none tracking-tight text-mist sm:text-[2.6rem]">
                      {w.username}
                    </span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {revealed && drawState && drawState.winners.length > 0 &&
        (responseOpen ? (
          <div className="absolute inset-x-0 bottom-4 z-10 flex justify-center px-6 sm:px-10">
            <div className="flex h-[min(42vh,26rem)] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-black/75">
              <div className="flex shrink-0 justify-end px-4 py-2">
                <button type="button" onClick={() => setResponseOpen(false)} className={`${btnGhost} px-4 py-2`}>
                  {t('publicGiveaway.gridHideResponse')}
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <PublicWinnerResponsePanel drawState={drawState} active />
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setResponseOpen(true)}
            className={`${btnGhost} absolute bottom-4 left-4 z-10 px-4 py-2`}
          >
            {t('publicGiveaway.responseHeading')}
          </button>
        ))}
    </div>
  );
}
