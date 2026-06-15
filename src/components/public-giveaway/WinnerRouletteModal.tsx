import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PublicGiveawayDrawState, PublicGiveawayWinner } from '../../api/public-giveaway.api';
import { avatarStyle, initialOf } from '../../utils/deterministicAvatar';
import { ConfettiBit } from './ConfettiBit';
import { PublicWinnerResponsePanel } from './PublicWinnerResponsePanel';
import { SparkIcon } from './PublicGiveawayIcons';

interface WinnerRouletteModalProps {
  winners: PublicGiveawayWinner[] | null;
  drawState: PublicGiveawayDrawState | null;
  onReroll: () => void;
  onClose: () => void;
}

const TICK_MS = 900;

/**
 * Reveal победителя через обратный отсчёт 3·2·1 → имя.
 * Отсчёт ничего «не выбирает» на глазах (нечему выглядеть подкрученным) — просто
 * нагнетает интригу. Победитель приходит с сервера (SRANDMEMBER по всему пулу);
 * как только отсчёт завершён и победитель готов — показываем карточку + конфетти.
 */
export function WinnerRouletteModal({ winners, drawState, onReroll, onClose }: WinnerRouletteModalProps) {
  const { t } = useTranslation();
  const [n, setN] = useState(3);
  const [revealed, setRevealed] = useState(false);
  const winnersRef = useRef(winners);
  winnersRef.current = winners;

  useEffect(() => {
    let cancelled = false;
    let to: ReturnType<typeof setTimeout>;

    // Дожидаемся, пока отсчёт закончился И победитель пришёл с сервера.
    const waitReveal = () => {
      if (cancelled) return;
      if (winnersRef.current && winnersRef.current.length > 0) {
        setRevealed(true);
      } else {
        to = setTimeout(waitReveal, 150);
      }
    };

    const tick = (value: number) => {
      if (cancelled) return;
      setN(value);
      to = setTimeout(() => (value > 1 ? tick(value - 1) : waitReveal()), TICK_MS);
    };

    tick(3);
    return () => {
      cancelled = true;
      clearTimeout(to);
    };
  }, []);

  const winnerList = winners ?? [];
  const single = winnerList.length <= 1;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md animate-page-in">
      <div
        className={`relative flex max-h-[min(92vh,720px)] w-full max-w-xl flex-col overflow-hidden rounded-lg bg-[#1a1b25] transition-shadow duration-500 ${
          revealed
            ? 'shadow-[0_40px_120px_-20px_rgba(16,185,129,0.5)]'
            : 'shadow-[0_40px_120px_-20px_rgba(145,70,255,0.6)]'
        }`}
      >
        <div
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
            revealed
              ? 'bg-[radial-gradient(ellipse_90%_70%_at_50%_0%,rgba(16,185,129,0.22),transparent_70%)]'
              : 'bg-[radial-gradient(ellipse_90%_70%_at_50%_0%,rgba(145,70,255,0.22),transparent_70%)]'
          }`}
        />

        <div className="relative flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-6 py-6 custom-scrollbar sm:px-8 sm:py-8">
          <div
            className={`mb-6 shrink-0 text-center text-[11px] font-black uppercase tracking-[0.28em] ${
              revealed ? 'text-emerald-300' : 'text-twitch-purple/90'
            }`}
          >
            {revealed ? (single ? t('publicGiveaway.winnerTitle') : t('publicGiveaway.winnersTitle')) : t('publicGiveaway.rolling')}
          </div>

          {!revealed ? (
            <div className="flex items-center justify-center py-8">
              <div className="relative grid h-44 w-44 place-items-center">
                <span className="pubg-glow pointer-events-none absolute -inset-2 -z-10 rounded-full bg-twitch-purple/30 blur-2xl" />
                <span className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(145,70,255,0.32),rgba(145,70,255,0.08)_55%,transparent_72%)]" />
                <span
                  key={n}
                  className="pubg-pop bg-gradient-to-b from-white to-twitch-purple/70 bg-clip-text text-8xl font-black leading-none tracking-tighter text-transparent tabular-nums drop-shadow-[0_4px_30px_rgba(145,70,255,0.6)]"
                >
                  {n}
                </span>
              </div>
            </div>
          ) : (
            <div className="relative overflow-hidden py-4">
              <div className="relative flex flex-col items-center justify-center">
              <span className="pubg-ring pointer-events-none absolute top-1/2 h-48 w-48 -translate-y-1/2 rounded-full bg-emerald-400/30 blur-xl" />
              {Array.from({ length: 18 }).map((_, i) => (
                <ConfettiBit key={i} i={i} />
              ))}
              <div className="relative flex max-h-[36vh] w-full min-w-0 flex-col items-center gap-2 overflow-y-auto overflow-x-hidden custom-scrollbar">
                {winnerList.map((w, i) => (
                  <div
                    key={i}
                    className="pubg-pop flex w-full items-center justify-center gap-3 rounded-md bg-emerald-400/[0.16] px-5 py-4 shadow-[0_0_60px_-10px_rgba(16,185,129,0.9)]"
                  >
                    <span
                      className="grid h-12 w-12 shrink-0 place-items-center rounded-md text-lg font-black text-white shadow-[inset_0_1px_3px_rgba(255,255,255,0.3)]"
                      style={avatarStyle(w.username)}
                    >
                      {initialOf(w.username)}
                    </span>
                    <span className="truncate text-2xl font-black text-emerald-200 sm:text-3xl">{w.username}</span>
                  </div>
                ))}
              </div>
              </div>
            </div>
          )}

          {revealed && drawState && drawState.winners.length > 0 && (
            <div className="mt-2 shrink-0 min-w-0">
              <PublicWinnerResponsePanel drawState={drawState} active={revealed} />
            </div>
          )}

          {revealed && drawState?.stats && (
            <div className="mt-4 flex flex-wrap gap-3">
              <div className="flex-1 rounded-md bg-white/[0.03] p-3 text-center border border-white/5">
                <div className="text-[10px] uppercase text-zinc-500 font-bold tracking-wider mb-1">{t('publicGiveaway.messagesTotal')}</div>
                <div className="text-xl font-black text-zinc-300">{drawState.stats.messages}</div>
              </div>
              <div className="flex-1 rounded-md bg-white/[0.03] p-3 text-center border border-white/5">
                <div className="text-[10px] uppercase text-zinc-500 font-bold tracking-wider mb-1">{t('publicGiveaway.duplicatesTotal')}</div>
                <div className="text-xl font-black text-amber-300">{drawState.stats.duplicates}</div>
              </div>
            </div>
          )}
        </div>

        <div className="relative flex shrink-0 gap-2 border-t border-white/[0.06] px-6 py-4 sm:gap-3 sm:px-8">
          <button
            type="button"
            onClick={onReroll}
            disabled={!revealed}
            className="flex min-w-0 flex-1 items-center justify-center gap-2 rounded-md bg-gradient-to-r from-[#9146ff] to-[#d926ff] px-4 py-3 text-xs font-black uppercase tracking-wide text-white transition-all active:scale-[0.98] disabled:opacity-40 sm:text-sm sm:tracking-widest"
          >
            <SparkIcon className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('publicGiveaway.rerollButton')}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={!revealed}
            className="shrink-0 rounded-md bg-white/[0.06] px-4 py-3 text-sm font-bold text-zinc-300 transition-all hover:bg-white/[0.12] disabled:opacity-40 sm:px-5"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
