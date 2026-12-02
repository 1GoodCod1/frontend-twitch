import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { PublicGiveawayDrawState, PublicGiveawayWinner } from '../../api/public-giveaway.api';
import { publicApi } from '../../api/public.api';
import { getTwitchAvatarUrl } from '../../utils/avatar';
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
  const [winnerAvatar, setWinnerAvatar] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [shuffleKey, setShuffleKey] = useState(0);
  const [isShuffling, setIsShuffling] = useState(false);
  const wasBusy = useRef(false);

  const handleShuffle = () => {
    if (isShuffling || busy) return;
    setIsShuffling(true);
    setShuffleKey((prev) => prev + 1);
  };

  const revealed = !!winners?.length;
  const primaryWinner = winners?.[0];

  useEffect(() => {
    let cancelled = false;
    setImgError(false);

    if (!primaryWinner) {
      setWinnerAvatar(null);
      return;
    }

    const loadAvatar = async () => {
      // 1. Пробуем получить профиль Twitch через getTwitchUserStats
      if (primaryWinner.twitchUserId) {
        try {
          const stats = await publicApi.getTwitchUserStats(primaryWinner.twitchUserId);
          const av = stats?.avatar || (stats as unknown as { profileImageUrl?: string })?.profileImageUrl;
          if (!cancelled && av) {
            setWinnerAvatar(av);
            return;
          }
        } catch {
          // ignore, fallback к поиску по имени
        }
      }

      // 2. Запасной путь: поиск пользователя по логину findTwitchUser
      if (primaryWinner.username) {
        try {
          const user = await publicApi.findTwitchUser(primaryWinner.username);
          if (!cancelled && user?.profile_image_url) {
            setWinnerAvatar(user.profile_image_url);
            return;
          }
        } catch {
          // ignore
        }
      }

      if (!cancelled) {
        setWinnerAvatar(null);
      }
    };

    loadAvatar();
    return () => {
      cancelled = true;
    };
  }, [primaryWinner?.twitchUserId, primaryWinner?.username]);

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

  return createPortal(
    <div className="vl fixed inset-0 z-[100] overflow-hidden select-none bg-[#141416]">
      {/* Сетка участников с живым интерактивным рендером */}
      <PixelGridCanvas
        count={frozenCount}
        lockedIndex={picked}
        revealed={revealed}
        shuffleKey={shuffleKey}
        onShuffleEnd={() => setIsShuffling(false)}
        onCell={(index) => {
          if (busy || isShuffling) return;
          setPicked(index);
          onPick();
        }}
      />

      {/* Верхняя плашка с подсказкой и счётчиком */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-3 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <p
            className="flex items-center gap-2 rounded-lg border border-line-soft bg-plum/90 px-4 py-2 font-num text-xs font-bold uppercase tracking-wider text-mist shadow-2xl backdrop-blur-md"
            aria-live="polite"
          >
            <span className="h-2 w-2 rounded-full bg-peach animate-pulse" />
            <span>{isShuffling ? 'Перемешивание номеров…' : hint}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {(!revealed || isMinimized) && (
            <button
              type="button"
              disabled={isShuffling || busy}
              onClick={handleShuffle}
              className="pointer-events-auto flex items-center gap-2 rounded-lg border border-line-soft bg-plum/90 px-4 py-2 font-ui text-xs font-bold text-mist shadow-2xl backdrop-blur-md transition-all hover:border-peach/60 hover:bg-peach/10 hover:text-peach active:scale-95 disabled:opacity-40"
              title="Перемешать номера ячеек"
            >
              <svg
                className={`h-3.5 w-3.5 transition-transform duration-500 ${isShuffling ? 'animate-spin text-peach' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              <span>{isShuffling ? 'Перемешивание…' : 'Перемешать'}</span>
            </button>
          )}

          <p className="flex items-center gap-1.5 rounded-lg border border-line-soft bg-plum/90 px-4 py-2 font-num text-xs font-bold tabular-nums text-mist shadow-2xl backdrop-blur-md">
            <span className="text-shade">Всего ячеек:</span>
            <span className="text-peach">{countLabel}</span>
          </p>
          {(!revealed || isMinimized) && (
            <button
              type="button"
              onClick={onClose}
              className={`${btnGhost} pointer-events-auto rounded-lg border border-line-soft bg-plum/90 px-4 py-2 text-xs font-semibold backdrop-blur-md hover:border-rose/50 hover:bg-rose/10 hover:text-rose`}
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
          <div className="pubg-pop pointer-events-auto flex items-center gap-4 rounded-xl border border-line-soft bg-plum/95 p-3 sm:px-5 sm:py-3.5 shadow-[0_24px_70px_-15px_rgba(0,0,0,0.9)] backdrop-blur-xl">
            {winnerAvatar && !imgError ? (
              <img
                src={getTwitchAvatarUrl(winnerAvatar, 70) || winnerAvatar}
                alt={primaryWinner.username}
                onError={() => setImgError(true)}
                className="h-12 w-12 shrink-0 rounded-lg object-cover ring-2 ring-peach/60 shadow-md bg-elevated"
              />
            ) : (
              <span
                className="grid h-12 w-12 shrink-0 place-items-center rounded-lg font-num text-base font-bold text-dusk ring-2 ring-peach/50"
                style={avatarStyle(primaryWinner.username)}
              >
                {initialOf(primaryWinner.username)}
              </span>
            )}
            <div className="min-w-0 pr-2">
              <div className="flex items-center gap-2.5">
                <span className="font-num text-[11px] font-bold uppercase tracking-[0.16em] text-peach">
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
              <span className="vl-display block truncate text-lg font-extrabold text-mist">
                {primaryWinner.username}
              </span>
            </div>
            <div className="flex items-center gap-2 border-l border-line pl-4">
              <button
                type="button"
                onClick={() => setIsMinimized(false)}
                className={`${btnPrimary} h-10 px-5 text-xs font-bold`}
              >
                Развернуть
              </button>
              <button
                type="button"
                onClick={onClose}
                className="grid h-10 w-10 place-items-center rounded-lg border border-line-soft bg-dusk/70 text-shade transition-colors hover:border-rose/50 hover:bg-rose/10 hover:text-rose"
                title={t('common.close')}
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}
