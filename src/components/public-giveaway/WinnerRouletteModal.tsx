import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PublicGiveawayDrawState, PublicGiveawayWinner } from '../../api/public-giveaway.api';
import { avatarStyle, initialOf } from '../../utils/deterministicAvatar';
import { ConfettiBit } from './ConfettiBit';
import { PublicWinnerResponsePanel } from './PublicWinnerResponsePanel';
import { SparkIcon } from './PublicGiveawayIcons';
import { btnGhost, btnPrimary } from './publicGiveawayUi';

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
 *
 * Раскладка: слева сцена с именем, справа — колонка чата на всю высоту окна.
 * Пока ответа ждать не от кого, сцена занимает всю ширину.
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
  const showResponse = revealed && !!drawState && drawState.winners.length > 0;

  return (
    <div className="vl fixed inset-0 z-[100] flex items-center justify-center bg-dusk/92 p-4 animate-page-in">
      <div
        className={`relative flex w-full flex-col overflow-hidden rounded-3xl border border-mist/[0.08] bg-plum shadow-[0_40px_90px_-30px_rgba(0,0,0,0.8)] ${
          showResponse ? 'h-[min(88vh,820px)] max-w-6xl' : 'max-h-[min(92vh,760px)] max-w-xl'
        }`}
      >
        {/* Шапка модалки */}
        <div className="relative flex shrink-0 items-center justify-between gap-3 border-b border-mist/[0.06] px-6 py-4 sm:px-8">
          <span
            className={`rounded-full px-4 py-1.5 font-num text-[10px] uppercase tracking-[0.2em] ${
              revealed ? 'bg-mint/12 text-mint' : 'bg-lilac/12 text-lilac'
            }`}
          >
            {revealed ? (single ? t('publicGiveaway.winnerTitle') : t('publicGiveaway.winnersTitle')) : t('publicGiveaway.rolling')}
          </span>

          {revealed && winnerList.length > 1 && (
            <span className="font-num text-[12px] tabular-nums text-shade">{winnerList.length}</span>
          )}
        </div>

        {/* Две зоны: сцена и ожидание ответа */}
        <div
          className={`relative grid min-h-0 flex-1 overflow-y-auto lg:overflow-hidden ${
            showResponse ? 'lg:grid-cols-[minmax(0,0.78fr)_minmax(22rem,1.22fr)]' : 'grid-cols-1'
          }`}
        >
          <div className="flex min-w-0 flex-col justify-center px-6 py-7 sm:px-8">
            {!revealed ? (
              <div className="flex items-center justify-center py-6">
                <div className="relative grid h-40 w-40 place-items-center rounded-full border border-mist/[0.08] bg-veil/40">
                  <span className="pubg-glow pointer-events-none absolute inset-6 rounded-full bg-lilac/15" aria-hidden />
                  <span key={n} className="pubg-pop vl-display relative text-[6.5rem] font-semibold leading-none text-mist">
                    {n}
                  </span>
                </div>
              </div>
            ) : (
              <div className="relative">
                <span className="pubg-ring pointer-events-none absolute left-1/2 top-1/2 h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full bg-mint/20" />
                {Array.from({ length: 18 }).map((_, i) => (
                  <ConfettiBit key={i} i={i} />
                ))}

                <ul className="vl-scroll relative flex max-h-[46vh] flex-col gap-2 overflow-y-auto overflow-x-hidden">
                  {winnerList.map((w, i) => (
                    <li key={i} className="pubg-pop flex min-w-0 items-center gap-4 rounded-2xl bg-mint/[0.12] px-5 py-4">
                      <span
                        className="grid h-12 w-12 shrink-0 place-items-center rounded-full font-num text-base font-medium text-dusk"
                        style={avatarStyle(w.username)}
                      >
                        {initialOf(w.username)}
                      </span>
                      <span className="vl-display truncate text-[1.75rem] font-semibold text-mist sm:text-[2.1rem]">
                        {w.username}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {showResponse && (
            <div className="flex min-h-[24rem] min-w-0 flex-col border-t border-mist/[0.06] lg:min-h-0 lg:border-l lg:border-t-0">
              <PublicWinnerResponsePanel drawState={drawState} active={revealed} />
            </div>
          )}
        </div>

        {/* Действия */}
        <div className="relative flex shrink-0 gap-3 border-t border-mist/[0.06] px-6 py-5 sm:px-8">
          <button type="button" onClick={onReroll} disabled={!revealed} className={`${btnPrimary} min-w-0 flex-1 px-4 py-3`}>
            <SparkIcon className="h-4 w-4 shrink-0" />
            <span className="truncate">{t('publicGiveaway.rerollButton')}</span>
          </button>
          <button type="button" onClick={onClose} disabled={!revealed} className={`${btnGhost} shrink-0 px-5 py-3`}>
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
}
