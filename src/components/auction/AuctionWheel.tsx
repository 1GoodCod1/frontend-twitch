import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useAuctionStore, AuctionLot } from '../../store/auctionStore';
import { auctionSound } from '../../utils/auctionSound';
import { btnGhost } from '../../theme/publicUi';
import { IconCheck, IconClose, IconEliminate, IconReset, IconWheel } from './auctionIcons';
import { lotsWord } from './lotsWord';

type ResultMode = 'winner' | 'elimination';
type SpinKind = 'plain' | 'azart';

const BONE = '#F4EFE6';
const INK = '#12141a';
const WHEEL_PX = 1200;

function rgbOf(hex: string): [number, number, number] {
  const h = hex.replace('#', '').trim();
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return [255, 158, 128];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(hex: string, toward: number, t: number): string {
  const [r, g, b] = rgbOf(hex);
  const m = (c: number) => Math.round(c + (toward - c) * t);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

/** Неподвижный корпус: обод, деления, ступица. Сектора крутятся под ним. */
function paintChassis(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mode: ResultMode,
) {
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.min(centerX, centerY) - 24;
  const rim = mode === 'elimination' ? '#FB7185' : BONE;

  const disc = radius - 8;

  ctx.beginPath();
  ctx.arc(centerX, centerY, disc + 2, 0, Math.PI * 2);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.lineCap = 'butt';
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2 - Math.PI / 2;
    const major = i % 6 === 0;
    const tickOuter = disc + (major ? 14 : 8);
    ctx.beginPath();
    ctx.moveTo(centerX + Math.cos(a) * (disc + 4), centerY + Math.sin(a) * (disc + 4));
    ctx.lineTo(centerX + Math.cos(a) * tickOuter, centerY + Math.sin(a) * tickOuter);
    ctx.strokeStyle = major ? rim : 'rgba(244,239,230,0.35)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(centerX, centerY, 26, 0, Math.PI * 2);
  ctx.fillStyle = INK;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = rim;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(centerX, centerY, 7, 0, Math.PI * 2);
  ctx.fillStyle = BONE;
  ctx.fill();
}

/** Режим решает сектора. Крутка на веса не влияет. */
function calculateWheelWeights(lots: AuctionLot[], mode: ResultMode): { weights: number[]; totalWeight: number } {
  if (lots.length === 0) return { weights: [], totalWeight: 0 };

  if (mode === 'winner') {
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
  const weights = amounts.map((amt) => Math.max(1, maxAmt + minAmt + baseMargin - amt));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  return { weights, totalWeight };
}

export function AuctionWheel() {
  const { t, i18n } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastTickTimeRef = useRef<number>(0);

  const lots = useAuctionStore((s) => s.lots);
  const setWinner = useAuctionStore((s) => s.setWinner);
  const winner = useAuctionStore((s) => s.winner);
  const soundEnabled = useAuctionStore((s) => s.soundEnabled);
  const setSpinDuration = useAuctionStore((s) => s.setSpinDuration);
  const currency = useAuctionStore((s) => s.currency);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [durationText, setDurationText] = useState('');
  const [resultMode, setResultMode] = useState<ResultMode>('winner');
  const [spinKind, setSpinKind] = useState<SpinKind>('plain');
  const [eliminatedLot, setEliminatedLot] = useState<AuctionLot | null>(null);
  const [eliminatedIds, setEliminatedIds] = useState<string[]>([]);
  const [hideEliminated, setHideEliminated] = useState(false);
  const eliminatedRef = useRef<Set<string>>(new Set());

  const currentAngleRef = useRef(0);
  const animFrameRef = useRef<number | null>(null);
  const lastSectorIndexRef = useRef<number>(-1);
  const spinningRef = useRef(false);

  const eliminatedSet = useMemo(() => new Set(eliminatedIds), [eliminatedIds]);
  const activeLots = useMemo(
    () => (resultMode === 'elimination' ? lots.filter((lot) => !eliminatedSet.has(lot.id)) : lots),
    [lots, eliminatedSet, resultMode],
  );
  const { weights, totalWeight } = useMemo(
    () => calculateWheelWeights(activeLots, resultMode),
    [activeLots, resultMode],
  );

  // Пока колесо крутится, состав не перерисовываем — иначе сектор под стрелкой прыгает.
  useEffect(() => {
    if (spinningRef.current) return;
    let offscreen = offscreenCanvasRef.current;
    if (!offscreen) {
      offscreen = document.createElement('canvas');
      offscreenCanvasRef.current = offscreen;
    }
    offscreen.width = WHEEL_PX;
    offscreen.height = WHEEL_PX;

    const ctx = offscreen.getContext('2d', { alpha: true });
    if (!ctx) return;

    const width = WHEEL_PX;
    const height = WHEEL_PX;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(centerX, centerY) - 20;
    const outer = radius - 8;

    ctx.clearRect(0, 0, width, height);

    if (activeLots.length === 0 || totalWeight <= 0) return;

    let startAngle = 0;

    activeLots.forEach((lot, i) => {
      const weight = weights[i] || 1;
      const sliceAngle = (weight / totalWeight) * (2 * Math.PI);
      const endAngle = startAngle + sliceAngle;
      const overlap = activeLots.length > 1 ? 0.02 : 0;
      const grad = ctx.createRadialGradient(centerX, centerY, 40, centerX, centerY, outer);
      grad.addColorStop(0, mixHex(lot.color, 255, 0.06));
      grad.addColorStop(1, lot.color);

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, outer, startAngle - overlap, endAngle + overlap);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      if (sliceAngle > 0.26) {
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(startAngle + sliceAngle / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        const fontSize = activeLots.length > 16 ? 26 : activeLots.length > 8 ? 32 : 38;
        ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
        const textRadius = outer - 36;
        let text = lot.title;
        const maxLen = fontSize >= 20 ? 16 : 13;
        if (text.length > maxLen) text = `${text.slice(0, maxLen - 1)}…`;
        ctx.lineJoin = 'round';
        ctx.lineWidth = 8;
        ctx.strokeStyle = 'rgba(8,10,14,0.72)';
        ctx.strokeText(text, textRadius, 0);
        ctx.fillStyle = BONE;
        ctx.fillText(text, textRadius, 0);
        ctx.restore();
      }

      startAngle = endAngle;
    });

    drawWheel(currentAngleRef.current);
  }, [activeLots, weights, totalWeight, resultMode]);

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
      const radius = Math.min(centerX, centerY) - 20;

      ctx.clearRect(0, 0, width, height);

      if (activeLots.length === 0) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius - 8, 0, Math.PI * 2);
        ctx.fillStyle = '#0c0e12';
        ctx.fill();
      } else {
        const offscreen = offscreenCanvasRef.current;
        if (offscreen) {
          ctx.save();
          ctx.translate(centerX, centerY);
          ctx.rotate(angle);
          ctx.drawImage(offscreen, -centerX, -centerY);
          ctx.restore();
        }
      }

      paintChassis(ctx, width, height, resultMode);

      if (activeLots.length === 0) {
        ctx.fillStyle = 'rgba(244,239,230,0.55)';
        ctx.font = '600 18px ui-sans-serif, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t('auction.emptyWheelText'), centerX, centerY + 168);
      }
    },
    [activeLots.length, t, resultMode],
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
    const pool =
      resultMode === 'elimination' ? lots.filter((lot) => !eliminatedRef.current.has(lot.id)) : lots;
    const spun = calculateWheelWeights(pool, resultMode);
    if (spinningRef.current || pool.length === 0 || spun.totalWeight <= 0) return;
    if (animFrameRef.current != null) cancelAnimationFrame(animFrameRef.current);

    spinningRef.current = true;
    setWinner(null);
    setEliminatedLot(null);
    setIsSpinning(true);

    const typed = parseFloat(durationText.replace(',', '.'));
    const seconds = Number.isFinite(typed) && typed > 0 ? Math.min(60, typed) : 8;
    const durationMs = Math.max(400, Math.round(seconds * 1000));
    const startAngle = currentAngleRef.current;
    const baseRotations = spinKind === 'azart' ? Math.max(3, seconds * 1.4) : Math.max(0.8, seconds * 0.7);
    const totalRotation = (baseRotations + Math.random() * (spinKind === 'azart' ? 4 : 1.2)) * 2 * Math.PI;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / durationMs, 1);

      const easeOut = spinKind === 'azart' ? 1 - Math.pow(1 - progress, 5) : 1 - Math.pow(1 - progress, 2);
      const angle = startAngle + totalRotation * easeOut;
      currentAngleRef.current = angle;

      const normalizedAngle = ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const pointerAngle = (1.5 * Math.PI - normalizedAngle + 2 * Math.PI) % (2 * Math.PI);

      let accumulated = 0;
      let currentSector = 0;
      for (let i = 0; i < pool.length; i++) {
        const weight = spun.weights[i] || 1;
        const slice = (weight / spun.totalWeight) * (2 * Math.PI);
        const last = i === pool.length - 1;
        if (pointerAngle >= accumulated && (pointerAngle < accumulated + slice || last)) {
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
        animFrameRef.current = null;
        spinningRef.current = false;
        setIsSpinning(false);
        const selectedLot: AuctionLot = pool[currentSector] || pool[0];

        if (resultMode === 'elimination' && pool.length > 1) {
          eliminatedRef.current.add(selectedLot.id);
          setEliminatedIds([...eliminatedRef.current]);
          const remaining = pool.filter((lot) => lot.id !== selectedLot.id);
          if (remaining.length === 1) {
            setEliminatedLot(null);
            setWinner(remaining[0]);
          } else {
            setWinner(null);
            setEliminatedLot(selectedLot);
          }
          if (soundEnabled) auctionSound.antiSnipe();
        } else {
          setWinner(selectedLot);
        }
      }
    };

    animFrameRef.current = requestAnimationFrame(animate);
  };

  const handleEliminateAndContinue = () => {
    setEliminatedLot(null);
    spin();
  };

  useEffect(() => {
    return () => {
      if (animFrameRef.current != null) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  const commitDuration = (raw: string) => {
    setDurationText(raw);
    const val = parseFloat(raw.replace(',', '.'));
    if (Number.isFinite(val) && val > 0) setSpinDuration(Math.min(60, val));
  };

  return (
    <>
      <div className="flex flex-col gap-3 rounded-2xl bg-[var(--hud-bg-solid)] p-4">
        <div className="flex items-center justify-between px-1">
          <span className="flex items-center gap-2 text-sm font-bold text-mist">
            <IconWheel className="text-peach" />
            Колесо
          </span>
          <span className="font-num text-xs font-semibold text-shade">
            {lots.length} {lotsWord(lots.length, i18n.language)}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsFullscreen(true)}
          disabled={lots.length === 0}
          className="flex h-12 items-center justify-center rounded-xl bg-kick text-[15px] font-bold text-[var(--stv-on-accent)] transition-all hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Открыть колесо
        </button>

        {lots.length === 0 && (
          <p className="px-1 text-center text-xs text-shade">Добавьте лоты, чтобы крутить колесо</p>
        )}
      </div>

      {/* КРУПНЫЙ ПОЛНОЭКРАННЫЙ РЕЖИМ */}
      {isFullscreen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex h-screen w-screen flex-col bg-canvas/98 backdrop-blur-2xl vl-rise select-none overflow-hidden md:flex-row">
            <aside className="hidden w-[min(22rem,30vw)] shrink-0 flex-col border-r border-white/[0.06] bg-[var(--hud-bg-solid)] md:flex">
              <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
                <span className="text-sm font-bold text-mist">Лоты</span>
                {resultMode === 'elimination' && eliminatedIds.length > 0 ? (
                  <label className="flex cursor-pointer items-center gap-2 text-[12px] text-haze">
                    <input
                      type="checkbox"
                      checked={hideEliminated}
                      onChange={(e) => setHideEliminated(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[var(--color-kick)]"
                    />
                    Скрыть выбывших
                  </label>
                ) : (
                  <span className="font-num text-xs font-semibold text-shade">
                    {lots.length} {lotsWord(lots.length, i18n.language)}
                  </span>
                )}
              </div>

              <div className="vl-scroll flex min-h-0 flex-1 flex-col overflow-y-auto">
                {lots
                  .map((lot) => {
                    const activeIndex = activeLots.findIndex((item) => item.id === lot.id);
                    const chance =
                      activeIndex >= 0 && totalWeight > 0 ? ((weights[activeIndex] || 0) / totalWeight) * 100 : 0;
                    return { lot, chance };
                  })
                  .filter(({ lot }) => resultMode !== 'elimination' || !hideEliminated || !eliminatedSet.has(lot.id))
                  .sort((x, y) => y.lot.amount - x.lot.amount || x.lot.createdAt - y.lot.createdAt)
                  .map(({ lot, chance }, rank) => {
                    const isGone =
                      resultMode === 'elimination' && (eliminatedSet.has(lot.id) || eliminatedLot?.id === lot.id);
                    const isWin = !isSpinning && winner?.id === lot.id && !eliminatedLot;
                    return (
                      <div
                        key={lot.id}
                        className={`mx-3 mb-1 flex items-center gap-2.5 rounded-lg px-2.5 py-2 ${
                          isGone ? 'text-white/35' : ''
                        } ${isWin ? 'ring-1 ring-white/30' : ''}`}
                        style={{
                          background: isGone
                            ? '#16161a'
                            : `linear-gradient(90deg, color-mix(in srgb, ${lot.color} 34%, transparent) 0%, color-mix(in srgb, ${lot.color} 28%, transparent) 34%, color-mix(in srgb, ${lot.color} 8%, transparent) 52%, transparent 68%)`,
                        }}
                      >
                        <span className={`w-4 shrink-0 font-num text-[12px] font-semibold ${isGone ? 'text-white/30' : 'text-haze'}`}>
                          {rank + 1}.
                        </span>
                        <span
                          className={`min-w-0 flex-1 truncate text-[13px] font-semibold ${isGone ? 'text-white/35' : 'text-mist'}`}
                          title={lot.title}
                        >
                          {lot.title}
                        </span>
                        <span className={`shrink-0 font-num text-[13px] font-bold ${isGone ? 'text-white/30' : 'text-mist'}`}>
                          {lot.amount.toLocaleString()}
                          <span className={`ml-1 text-[11px] font-semibold ${isGone ? 'text-white/25' : 'text-haze'}`}>{currency}</span>
                        </span>
                        <span className={`w-12 shrink-0 text-right font-num text-[12px] font-semibold ${isGone ? 'text-white/25' : 'text-haze'}`}>
                          {isGone ? '—' : `${chance.toFixed(1)}%`}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </aside>

            {/* Сцена: результат, колесо, управление */}
            <div className="relative min-h-0 min-w-0 flex-1">
              <div className="absolute inset-x-0 top-2 bottom-16 flex items-center justify-center">
                <div className="relative aspect-square h-full max-h-full w-auto max-w-full">
                  <div className="pointer-events-none absolute left-1/2 top-[6%] z-20 -translate-x-1/2 -translate-y-full drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]">
                    <svg width="28" height="36" viewBox="0 0 26 34" aria-hidden>
                      <path d="M13 32 2 8a12 12 0 0 1 22 0Z" fill="#F4EFE6" />
                      <path
                        d="M13 24 8 10a6 6 0 0 1 10 0Z"
                        fill={resultMode === 'elimination' ? '#FB7185' : '#FF8A33'}
                      />
                    </svg>
                  </div>
                  <canvas ref={canvasRef} width={WHEEL_PX} height={WHEEL_PX} className="h-full w-full" />
                </div>
              </div>

              {!isSpinning && (eliminatedLot || winner) && (
                <div
                  className="absolute bottom-3 left-1/2 z-30 flex w-[min(32rem,calc(100%-18rem))] -translate-x-1/2 items-center gap-3 rounded-2xl px-4 py-2.5 vl-rise"
                  style={{
                    background: `linear-gradient(90deg, color-mix(in srgb, ${(eliminatedLot ?? winner)!.color} 34%, transparent) 0%, color-mix(in srgb, ${(eliminatedLot ?? winner)!.color} 12%, transparent) 55%, transparent 78%)`,
                  }}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: (eliminatedLot ?? winner)!.color }}
                    aria-hidden
                  />
                  <span className="shrink-0 text-[12px] text-haze">
                    {eliminatedLot ? 'Выбывает' : resultMode === 'elimination' ? 'Остался' : 'Победитель'}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-base font-bold text-mist">
                    {(eliminatedLot ?? winner)!.title}
                  </span>
                  <span className="shrink-0 font-num text-sm font-bold text-mist">
                    {(eliminatedLot ?? winner)!.amount.toLocaleString()} {currency}
                  </span>
                  <span className="shrink-0 font-num text-[12px] text-haze">
                    {eliminatedLot
                      ? `ещё ${Math.max(activeLots.length - 1, 0)}`
                      : `${(lots.reduce((sum, lot) => sum + lot.amount, 0) > 0
                          ? ((winner!.amount / lots.reduce((sum, lot) => sum + lot.amount, 0)) * 100)
                          : 0
                        ).toFixed(1)}%`}
                  </span>
                </div>
              )}
            </div>

            <div className="absolute right-5 top-5 z-40 flex w-56 flex-col gap-3">
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  className="rounded-lg p-1.5 text-shade transition-colors hover:bg-white/[0.06] hover:text-mist"
                  title="Закрыть"
                >
                  <IconClose className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/[0.04] p-1">
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={() => setSpinKind('plain')}
                  className={`h-8 rounded-lg text-[12px] font-semibold ${spinKind === 'plain' ? 'bg-white/12 text-mist' : 'text-shade'}`}
                >
                  Обычная
                </button>
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={() => setSpinKind('azart')}
                  className={`h-8 rounded-lg text-[12px] font-semibold ${spinKind === 'azart' ? 'bg-white/12 text-mist' : 'text-shade'}`}
                >
                  Азартная
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/[0.04] p-1">
                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={() => setResultMode('winner')}
                  className={`h-8 rounded-lg text-[12px] font-semibold ${resultMode === 'winner' ? 'bg-white/12 text-mist' : 'text-shade'}`}
                >
                  Победитель
                </button>
                <button
                  type="button"
                  disabled={isSpinning || lots.length < 2}
                  onClick={() => setResultMode('elimination')}
                  className={`h-8 rounded-lg text-[12px] font-semibold ${resultMode === 'elimination' ? 'bg-rose/25 text-rose' : 'text-shade'}`}
                >
                  Выбывание
                </button>
              </div>

              <label className="flex h-10 items-center gap-2 rounded-xl bg-white/[0.04] px-3">
                <input
                  type="text"
                  inputMode="decimal"
                  disabled={isSpinning}
                  value={durationText}
                  onChange={(e) => commitDuration(e.target.value)}
                  aria-label="Длительность"
                  className="w-full bg-transparent font-num text-[15px] font-semibold text-mist outline-none"
                />
                <span className="shrink-0 text-[12px] text-shade">сек</span>
              </label>

              <div className="flex flex-col gap-2">
                {eliminatedLot && !isSpinning && (
                  <button
                    type="button"
                    onClick={handleEliminateAndContinue}
                    className="flex h-11 items-center justify-center gap-2 rounded-xl bg-rose text-sm font-bold text-white transition-transform active:scale-[0.98]"
                  >
                    <IconEliminate className="h-4 w-4" />
                    Крутить дальше
                  </button>
                )}

                {winner && !isSpinning && !eliminatedLot && (
                  <>
                    <button
                      type="button"
                      onClick={spin}
                      className="flex h-11 items-center justify-center gap-2 rounded-xl bg-kick text-sm font-bold text-[var(--stv-on-accent)]"
                    >
                      <IconReset className="h-4 w-4" />
                      Крутить снова
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsFullscreen(false)}
                      className={`${btnGhost} inline-flex h-11 items-center justify-center gap-2 text-sm text-mist`}
                    >
                      <IconCheck className="h-4 w-4" />
                      Готово
                    </button>
                  </>
                )}

                {!winner && !eliminatedLot && (
                  <button
                    type="button"
                    onClick={spin}
                    disabled={isSpinning || activeLots.length === 0}
                    className="flex h-11 items-center justify-center rounded-xl bg-kick text-sm font-bold text-[var(--stv-on-accent)] transition-transform active:scale-[0.98] disabled:opacity-40"
                  >
                    {isSpinning ? 'Крутится…' : 'Крутить'}
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
