import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PublicGiveawayDrawState, PublicGiveawayWinner } from '../../api/public-giveaway.api';
import { avatarStyle, initialOf } from '../../utils/deterministicAvatar';
import { PixelGridCanvas } from './PixelGridCanvas';
import { PublicWinnerDialog } from './PublicWinnerDialog';
import { btnGhost, btnPrimary } from './publicGiveawayUi';
import WinnerModalTimer from '../WinnerModalTimer';

interface PixelGridDrawModalProps {
  giveawayId?: string;
  winners: PublicGiveawayWinner[] | null;
  drawState: PublicGiveawayDrawState | null;
  participantCount: number;
  busy: boolean;
  onPick: () => void;
  onClose: () => void;
}

export function PixelGridDrawModal({
  giveawayId,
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
  const [isMinimized, setIsMinimized] = useState(false);
  const wasBusy = useRef(false);

  const revealed = !!winners?.length;
  const primaryWinner = winners?.[0];

  useEffect(() => {
    if (revealed) {
      setIsMinimized(false);
    }
  }, [revealed, drawState?.wonAt]);

  useEffect(() => {
    if (wasBusy.current && !busy && !(winners && winners.length)) setPicked(null);
    wasBusy.current = busy;
  }, [busy, winners]);

  const countLabel = new Intl.NumberFormat(i18n.language).format(frozenCount);
  const hint = busy
    ? t('publicGiveaway.gridWaiting')
    : revealed
      ? t('publicGiveaway.gridHintAgain')
      : t('publicGiveaway.gridHint');

  const wonAtIso = drawState ? new Date(drawState.wonAt).toISOString() : null;
  const respondedAtIso = drawState?.respondedAt ? new Date(drawState.respondedAt).toISOString() : null;

  return (
    <div className="vl fixed inset-0 z-[100] overflow-hidden select-none bg-[#101012]">
      {/* Сетка участников */}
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

      {/* Верхняя плашка с подсказкой и счётчиком */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-4 sm:p-5">
        <p
          className="rounded-full bg-black/70 px-4 py-2 font-num text-[11px] uppercase tracking-[0.16em] text-mist shadow-lg backdrop-blur-md"
          aria-live="polite"
        >
          {hint}
        </p>
        <div className="flex items-center gap-2">
          <p className="rounded-full bg-black/70 px-4 py-2 font-num text-[12px] tabular-nums text-haze shadow-lg backdrop-blur-md">
            {countLabel}
          </p>
          {(!revealed || isMinimized) && (
            <button
              type="button"
              onClick={onClose}
              className={`${btnGhost} pointer-events-auto rounded-full bg-black/70 px-4 py-2 text-xs backdrop-blur-md`}
            >
              {t('common.close')}
            </button>
          )}
        </div>
      </div>

      {/* Затемняющий оверлей поверх сетки при открытой модалке */}
      {revealed && !isMinimized && (
        <div
          className="absolute inset-0 z-30 bg-black/60 backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setIsMinimized(true)}
          title="Нажмите, чтобы посмотреть сетку"
        />
      )}

      {/* Главная карточка победителя (переиспользуемый PublicWinnerDialog) */}
      {revealed && !isMinimized && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center p-4 sm:p-6">
          <PublicWinnerDialog
            giveawayId={giveawayId}
            winners={winners}
            drawState={drawState}
            busy={busy}
            onReroll={onPick}
            onClose={onClose}
            onToggleGrid={() => setIsMinimized(true)}
          />
        </div>
      )}

      {/* Свёрнутый виджет внизу экрана (чтобы стример мог разглядывать сетку) */}
      {revealed && isMinimized && primaryWinner && (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <div className="pubg-pop pointer-events-auto flex items-center gap-3.5 rounded-2xl border border-mist/[0.15] bg-[#14131b]/95 px-5 py-3 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.85)] backdrop-blur-xl">
            <div className="relative">
              <span
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl font-num text-base font-bold text-dusk"
                style={avatarStyle(primaryWinner.username)}
              >
                {initialOf(primaryWinner.username)}
              </span>
              <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-peach text-white text-[9px]">
                🏆
              </span>
            </div>
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-2">
                <span className="font-num text-[10px] font-semibold uppercase tracking-[0.16em] text-mint">
                  {t('publicGiveaway.winnerTitle')}
                </span>
                {drawState && (
                  <WinnerModalTimer
                    wonAt={wonAtIso}
                    responseMessage={drawState.responseMessage}
                    respondedAt={respondedAtIso}
                    active={revealed && !drawState.responseMessage && !drawState.respondedAt}
                    tone="soft"
                  />
                )}
              </div>
              <span className="block truncate text-base font-bold text-mist">
                {primaryWinner.username}
              </span>
            </div>
            <div className="flex items-center gap-2 border-l border-mist/[0.1] pl-3">
              <button
                type="button"
                onClick={() => setIsMinimized(false)}
                className={`${btnPrimary} px-4 py-2 text-xs font-semibold`}
              >
                Развернуть
              </button>
              <button
                type="button"
                onClick={onClose}
                className={`${btnGhost} px-3 py-2 text-xs`}
                title={t('common.close')}
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
