import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useAuctionStore, AuctionLot } from '../../store/auctionStore';
import { auctionSound } from '../../utils/auctionSound';
import { btnGhost } from '../../theme/publicUi';
import {
  IconCheck,
  IconClose,
  IconEliminate,
  IconReset,
  IconTrophy,
  IconWheel,
} from './auctionIcons';

/**
 * Расчёт весов секторов:
 * - В обычном режиме: больше ставка = БОЛЬШЕ сектор (выше шанс победить).
 * - В режиме на выбывание: больше ставка = МЕНЬШЕ сектор (меньше шанс выбыть, защита лидера).
 */
function calculateWheelWeights(lots: AuctionLot[], isElimination: boolean): { weights: number[]; totalWeight: number } {
  if (lots.length === 0) return { weights: [], totalWeight: 0 };

  if (!isElimination) {
    const weights = lots.map((l) => (l.amount > 0 ? l.amount : 1));
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    return { weights, totalWeight };
  }

  // Инверсия вероятностей в режиме на выбывание
  const amounts = lots.map((l) => l.amount);
  const maxAmt = Math.max(...amounts, 0);
  const minAmt = Math.min(...amounts, 0);

  if (maxAmt === minAmt) {
    const weights = lots.map(() => 1);
    return { weights, totalWeight: lots.length };
  }

  const baseMargin = Math.max(1, Math.round(maxAmt * 0.08));
  const weights = amounts.map((amt) => Math.max(1, (maxAmt + minAmt + baseMargin) - amt));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  return { weights, totalWeight };
}

export function AuctionWheel() {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastTickTimeRef = useRef<number>(0);

  const lots = useAuctionStore((s) => s.lots);
  const setWinner = useAuctionStore((s) => s.setWinner);
  const winner = useAuctionStore((s) => s.winner);
  const removeLot = useAuctionStore((s) => s.removeLot);
  const soundEnabled = useAuctionStore((s) => s.soundEnabled);
  const spinDuration = useAuctionStore((s) => s.spinDuration);
  const setSpinDuration = useAuctionStore((s) => s.setSpinDuration);
  const isEliminationMode = useAuctionStore((s) => s.isEliminationMode);
  const setIsEliminationMode = useAuctionStore((s) => s.setIsEliminationMode);
  const currency = useAuctionStore((s) => s.currency);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [eliminatedLot, setEliminatedLot] = useState<AuctionLot | null>(null);

  const currentAngleRef = useRef(0);
  const animFrameRef = useRef<number | null>(null);
  const lastSectorIndexRef = useRef<number>(-1);

  const { weights, totalWeight } = useMemo(
    () => calculateWheelWeights(lots, isEliminationMode),
    [lots, isEliminationMode]
  );

  // 🚀 ОПТИМИЗАЦИЯ: Предварительная отрисовка статичного колеса в фоновый Offscreen Canvas (кэш текстуры)
  useEffect(() => {
    let offscreen = offscreenCanvasRef.current;
    if (!offscreen) {
      offscreen = document.createElement('canvas');
      offscreen.width = 720;
      offscreen.height = 720;
      offscreenCanvasRef.current = offscreen;
    }

    const ctx = offscreen.getContext('2d', { alpha: true });
    if (!ctx) return;

    const width = 720;
    const height = 720;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(centerX, centerY) - 24;

    ctx.clearRect(0, 0, width, height);

    if (lots.length === 0 || totalWeight <= 0) return;

    let startAngle = 0;

    lots.forEach((lot, i) => {
      const weight = weights[i] || 1;
      const sliceAngle = (weight / totalWeight) * (2 * Math.PI);
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, endAngle);
      ctx.closePath();

      ctx.fillStyle = lot.color;
      ctx.fill();

      ctx.strokeStyle = '#101012';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Отрисовка текста сектора
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(startAngle + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#101012';
      ctx.font =
        lots.length > 25
          ? 'bold 13px sans-serif'
          : lots.length > 12
          ? 'bold 16px sans-serif'
          : 'bold 20px sans-serif';

      const textRadius = radius - 30;
      let text = lot.title;
      const maxLen = lots.length > 30 ? 18 : 24;
      if (text.length > maxLen) {
        text = text.substring(0, maxLen - 2) + '…';
      }
      ctx.fillText(text, textRadius, 5);
      ctx.restore();

      startAngle = endAngle;
    });

    // Внешнее неоновое кольцо
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius + 6, 0, 2 * Math.PI);
    ctx.strokeStyle = isEliminationMode ? 'rgba(251, 113, 133, 0.75)' : 'rgba(255, 158, 128, 0.65)';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Отрисовка текущего угла
    drawWheel(currentAngleRef.current);
  }, [lots, weights, totalWeight, isEliminationMode]);

  // Быстрая аппаратная отрисовка кадра через drawImage
  const drawWheel = useCallback(
    (angle: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;
      const radius = Math.min(centerX, centerY) - 24;

      ctx.clearRect(0, 0, width, height);

      if (lots.length === 0) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        ctx.fillStyle = '#17171c';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#8e8ca8';
        ctx.font = 'bold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t('auction.emptyWheelText'), centerX, centerY);
        return;
      }

      const offscreen = offscreenCanvasRef.current;
      if (offscreen) {
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(angle);
        ctx.drawImage(offscreen, -centerX, -centerY);
        ctx.restore();
      }

      // Центр (Hub)
      ctx.beginPath();
      ctx.arc(centerX, centerY, 48, 0, 2 * Math.PI);
      ctx.fillStyle = '#101012';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(centerX, centerY, 20, 0, 2 * Math.PI);
      ctx.fillStyle = isEliminationMode ? '#FB7185' : '#FF9E80';
      ctx.fill();
    },
    [lots.length, t, isEliminationMode]
  );

  useEffect(() => {
    if (isFullscreen) {
      const timer = setTimeout(() => {
        drawWheel(currentAngleRef.current);
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isFullscreen, drawWheel]);

  const spin = () => {
    if (isSpinning || lots.length === 0 || totalWeight <= 0) return;

    setEliminatedLot(null);
    setIsSpinning(true);

    const durationMs = Math.max(100, Math.round(spinDuration * 1000));
    const startAngle = currentAngleRef.current;
    const baseRotations = Math.max(0.8, spinDuration * 0.9);
    const totalRotation = (baseRotations + Math.random() * (spinDuration < 1 ? 0.6 : 2.5)) * 2 * Math.PI;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / durationMs, 1);

      const easeOut = 1 - Math.pow(1 - progress, 3);
      const angle = startAngle + totalRotation * easeOut;
      currentAngleRef.current = angle;

      const normalizedAngle = (angle % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
      const pointerAngle = (1.5 * Math.PI - normalizedAngle + 2 * Math.PI) % (2 * Math.PI);

      let accumulated = 0;
      let currentSector = 0;
      for (let i = 0; i < lots.length; i++) {
        const weight = weights[i] || 1;
        const slice = (weight / totalWeight) * (2 * Math.PI);
        if (pointerAngle >= accumulated && pointerAngle < accumulated + slice) {
          currentSector = i;
          break;
        }
        accumulated += slice;
      }

      if (currentSector !== lastSectorIndexRef.current) {
        lastSectorIndexRef.current = currentSector;
        if (soundEnabled) {
          const now = performance.now();
          if (now - lastTickTimeRef.current > 30) {
            const speedRatio = 1 - progress;
            auctionSound.tick(0.8 + speedRatio * 0.8);
            lastTickTimeRef.current = now;
          }
        }
      }

      drawWheel(angle);

      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        setIsSpinning(false);
        const selectedLot: AuctionLot = lots[currentSector] || lots[0];

        if (isEliminationMode) {
          if (lots.length > 1) {
            setEliminatedLot(selectedLot);
            if (soundEnabled) auctionSound.antiSnipe();
          } else {
            // Остался 1 последний лот — победитель!
            setWinner(selectedLot);
          }
        } else {
          setWinner(selectedLot);
        }
      }
    };

    animFrameRef.current = requestAnimationFrame(animate);
  };

  const handleOpenAndSpin = () => {
    setIsFullscreen(true);
    setTimeout(() => {
      spin();
    }, 150);
  };

  const handleEliminateAndContinue = () => {
    if (!eliminatedLot) return;
    const lotId = eliminatedLot.id;
    const remainingLots = lots.filter((l) => l.id !== lotId);
    removeLot(lotId);
    setEliminatedLot(null);

    if (remainingLots.length === 1) {
      setWinner(remainingLots[0]);
    } else if (remainingLots.length > 1) {
      setTimeout(() => {
        spin();
      }, 350);
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  const presetDurations = [0.1, 0.5, 1, 3, 5, 10];
  const displaySec = spinDuration < 1 ? spinDuration.toFixed(1) : spinDuration;

  const renderModeSelector = (isLarge = false) => (
    <div className={`grid grid-cols-2 rounded-2xl border border-mist/[0.08] bg-dusk/80 p-1 gap-1.5 w-full`}>
      <button
        type="button"
        disabled={isSpinning}
        onClick={() => setIsEliminationMode(false)}
        className={`flex items-center justify-center gap-1.5 rounded-xl font-bold transition-all ${
          isLarge ? 'py-2 text-xs sm:text-sm' : 'py-1.5 text-xs'
        } ${
          !isEliminationMode
            ? 'bg-peach text-dusk shadow-md shadow-peach/20'
            : 'text-shade hover:text-mist hover:bg-plum/40'
        }`}
      >
        <IconTrophy className="h-3.5 w-3.5" />
        <span>Победитель</span>
      </button>

      <button
        type="button"
        disabled={isSpinning}
        onClick={() => setIsEliminationMode(true)}
        className={`flex items-center justify-center gap-1.5 rounded-xl font-bold transition-all ${
          isLarge ? 'py-2 text-xs sm:text-sm' : 'py-1.5 text-xs'
        } ${
          isEliminationMode
            ? 'bg-rose text-mist shadow-md shadow-rose/25'
            : 'text-shade hover:text-mist hover:bg-plum/40'
        }`}
      >
        <IconEliminate className="h-3.5 w-3.5" />
        <span>На выбывание</span>
      </button>
    </div>
  );

  const renderDurationSelector = (isLarge = false) => (
    <div
      className={`flex items-center justify-between gap-1.5 rounded-2xl border border-mist/[0.08] bg-dusk/70 ${
        isLarge ? 'p-1.5' : 'p-2'
      }`}
    >
      <div className="flex items-center gap-1">
        {presetDurations.map((sec) => (
          <button
            key={sec}
            type="button"
            disabled={isSpinning}
            onClick={() => setSpinDuration(sec)}
            className={`rounded-xl font-num font-bold transition-all ${
              isLarge ? 'px-2.5 py-1 text-xs' : 'px-2 py-1 text-[11px]'
            } ${
              Math.abs(spinDuration - sec) < 0.05
                ? 'bg-peach text-dusk shadow-md'
                : 'bg-plum text-haze hover:text-mist'
            }`}
          >
            {sec}s
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1 pl-1">
        <input
          type="number"
          min={0.1}
          max={60}
          step={0.1}
          disabled={isSpinning}
          value={spinDuration}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            if (!isNaN(val)) setSpinDuration(val);
          }}
          className="w-12 rounded-xl border border-peach/40 bg-plum px-1.5 py-1 text-center font-num text-xs font-bold text-peach outline-none"
        />
        <span className="font-num text-xs font-semibold text-shade pr-1">
          s
        </span>
      </div>
    </div>
  );

  return (
    <>
      {/* Компактный блок на странице */}
      <div className="flex flex-col gap-3 rounded-3xl border border-mist/[0.08] bg-plum/70 p-4 shadow-md backdrop-blur-md">
        <div className="flex items-center justify-between px-1">
          <span className="flex items-center gap-2 font-bold text-mist text-sm">
            <IconWheel className="text-peach" />
            <span>Колесо фортуны</span>
          </span>
          <span className="font-num text-xs font-semibold text-shade">
            {lots.length} лотов
          </span>
        </div>

        {/* Переключатель режима: Победитель vs Выбывание (50/50) */}
        {renderModeSelector(false)}

        {/* Выбор времени крутки */}
        {renderDurationSelector(false)}

        <button
          type="button"
          onClick={handleOpenAndSpin}
          disabled={lots.length === 0}
          className={`w-full rounded-2xl py-3.5 text-sm font-bold shadow-lg transition-all hover:scale-[1.01] active:scale-[0.99] disabled:opacity-40 ${
            isEliminationMode
              ? 'bg-rose text-mist shadow-rose/25 hover:bg-rose/90'
              : 'bg-peach text-dusk shadow-peach/25 hover:bg-kick-hover'
          }`}
        >
          {t('auction.spinWheelBtn')}
          {isEliminationMode ? ' (на выбывание)' : ''} ({displaySec}s)
        </button>
      </div>

      {/* КРУПНЫЙ ПОЛНОЭКРАННЫЙ РЕЖИМ */}
      {isFullscreen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex h-screen w-screen flex-col items-center justify-center bg-canvas/98 p-4 backdrop-blur-2xl vl-rise select-none overflow-hidden">
            {/* Кнопка закрытия */}
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="absolute top-6 right-6 z-50 rounded-full border border-mist/[0.12] bg-plum/90 p-3 text-mist transition-colors hover:bg-rose/20 hover:text-rose shadow-xl"
              title="Закрыть [Esc]"
            >
              <IconClose className="h-5 w-5" />
            </button>

            {/* Верхний переключатель режима */}
            <div className="absolute top-6 left-6 z-50 w-56">
              {renderModeSelector(true)}
            </div>

            {/* Плашка результата: СВЕРХУ НАД КОЛЕСОМ с аккуратным умеренным шрифтом */}
            {eliminatedLot && !isSpinning && (
              <div className="absolute top-6 left-1/2 -translate-x-1/2 z-50 vl-rise flex items-center gap-2.5 rounded-2xl border border-rose/40 bg-plum/95 px-4 py-2 shadow-2xl backdrop-blur-md max-w-[90vw]">
                <IconEliminate className="h-4 w-4 shrink-0 text-rose" />
                <span className="font-num text-[11px] font-bold text-rose uppercase tracking-wider shrink-0">
                  Выбывает:
                </span>
                <span className="truncate text-xs sm:text-sm font-bold text-mist max-w-[200px] sm:max-w-[320px]">
                  {eliminatedLot.title}
                </span>
                <span className="font-num text-xs font-bold text-peach shrink-0">
                  ({eliminatedLot.amount.toLocaleString()} {currency})
                </span>
                <span className="shrink-0 rounded-md bg-dusk/80 px-1.5 py-0.5 font-num text-[10px] font-semibold text-shade">
                  Осталось: {lots.length - 1}
                </span>
              </div>
            )}

            {winner && !isSpinning && !eliminatedLot && (
              <div className="absolute top-6 left-1/2 -translate-x-1/2 z-50 vl-rise flex items-center gap-2.5 rounded-2xl border border-peach/40 bg-plum/95 px-4 py-2 shadow-2xl backdrop-blur-md max-w-[90vw]">
                <IconTrophy className="h-4 w-4 shrink-0 text-peach" />
                <span className="font-num text-[11px] font-bold text-peach uppercase tracking-wider shrink-0">
                  {isEliminationMode ? 'Финальный победитель:' : 'Победитель:'}
                </span>
                <span className="truncate text-xs sm:text-sm font-bold text-mist max-w-[200px] sm:max-w-[320px]">
                  {winner.title}
                </span>
                <span className="font-num text-xs font-bold text-mint shrink-0">
                  ({winner.amount.toLocaleString()} {currency})
                </span>
              </div>
            )}

            {/* Колесо Фортуны — ПОЛНОСТЬЮ ОТКРЫТО И ВИДИМО В ЦЕНТРЕ! */}
            <div className="relative flex flex-col items-center justify-center">
              {/* Стрелка сверху */}
              <div className="relative z-20 -mb-6 flex flex-col items-center">
                <div
                  className={`h-0 w-0 border-x-[16px] border-t-[34px] border-x-transparent drop-shadow-2xl ${
                    isEliminationMode ? 'border-t-rose' : 'border-t-peach'
                  }`}
                />
              </div>

              {/* Canvas 720x720 */}
              <div className="relative">
                <canvas
                  ref={canvasRef}
                  width={720}
                  height={720}
                  className="max-h-[min(720px,74vh)] max-w-[min(720px,90vw)] drop-shadow-2xl"
                />
              </div>
            </div>

            {/* Нижняя панель управления: Время крутки + Компактная кнопка рядом */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 z-50">
              <div className="w-auto">
                {renderDurationSelector(true)}
              </div>

              {/* Компактная кнопка выбывания рядом с таймерами */}
              {eliminatedLot && !isSpinning && (
                <button
                  type="button"
                  onClick={handleEliminateAndContinue}
                  className="flex items-center gap-1.5 rounded-2xl bg-rose px-5 py-2.5 text-xs sm:text-sm font-bold text-mist shadow-lg shadow-rose/25 hover:bg-rose/90 transition-transform active:scale-95"
                >
                  <IconEliminate className="h-4 w-4" />
                  <span>Исключить и крутить дальше</span>
                </button>
              )}

              {/* Кнопка победителя */}
              {winner && !isSpinning && !eliminatedLot && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={spin}
                    className="flex items-center gap-1.5 rounded-2xl bg-peach px-4 py-2.5 text-xs sm:text-sm font-bold text-dusk shadow-md hover:bg-kick-hover transition-colors"
                  >
                    <IconReset className="h-4 w-4" />
                    <span>Крутить снова</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFullscreen(false)}
                    className={`${btnGhost} inline-flex items-center gap-1.5 px-4 py-2.5 text-xs sm:text-sm text-mist`}
                  >
                    <IconCheck className="h-4 w-4" />
                    Готово
                  </button>
                </div>
              )}

              {/* Обычная кнопка крутки */}
              {!isSpinning && !eliminatedLot && !winner && (
                <button
                  type="button"
                  onClick={spin}
                  disabled={lots.length === 0}
                  className={`${
                    isEliminationMode
                      ? 'bg-rose text-mist shadow-rose/25 hover:bg-rose/90'
                      : 'bg-peach text-dusk shadow-peach/25 hover:bg-kick-hover'
                  } rounded-2xl px-6 py-2.5 text-xs sm:text-sm font-bold shadow-md transition-transform active:scale-95`}
                >
                  {isEliminationMode ? 'Выбивать' : 'Крутить'} ({displaySec}s)
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
