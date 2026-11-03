import { useEffect, useRef } from 'react';
import { hitTest, planGrid, writeCellBox, type CellBox, type GridPlan } from './pixelGridLayout';

const BG = '#121316';
const CELL_BORDER = '#252732';
const AMBER = '#ff8a33';
const AMBER_GLOW = 'rgba(255, 138, 51, 0.5)';
const EMERALD = '#22c55e';
const EMERALD_GLOW = 'rgba(34, 197, 94, 0.5)';
const DPR_CAP = 2;

interface Ripple {
  x: number;
  y: number;
  born: number;
}

function drawCorners(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
) {
  ctx.beginPath();
  // Top-left
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);
  // Top-right
  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);
  // Bottom-right
  ctx.moveTo(x + w, y + h - len);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w - len, y + h);
  // Bottom-left
  ctx.moveTo(x + len, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - len);
  ctx.stroke();
}

interface PixelGridCanvasProps {
  count: number;
  lockedIndex: number | null;
  revealed: boolean;
  shuffleKey?: number;
  onShuffleEnd?: () => void;
  onCell: (index: number) => void;
}

export function PixelGridCanvas({
  count,
  lockedIndex,
  revealed,
  shuffleKey = 0,
  onShuffleEnd,
  onCell,
}: PixelGridCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCellRef = useRef(onCell);
  onCellRef.current = onCell;
  const onShuffleEndRef = useRef(onShuffleEnd);
  onShuffleEndRef.current = onShuffleEnd;
  const lockedRef = useRef(lockedIndex);
  const revealedRef = useRef(revealed);
  const shuffleKeyRef = useRef(shuffleKey);
  shuffleKeyRef.current = shuffleKey;
  const countRef = useRef(count);
  countRef.current = count;

  useEffect(() => {
    lockedRef.current = lockedIndex;
    revealedRef.current = revealed;
    countRef.current = count;
  }, [lockedIndex, revealed, count]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let plan: GridPlan | null = null;
    let cssW = 0;
    let cssH = 0;
    let hoveredIndex: number | null = null;
    let mousePos = { x: -1000, y: -1000 };
    const past: number[] = [];
    let lastLocked = -1;
    let rafId = 0;
    let stopped = false;
    const ripples: Ripple[] = [];

    // Номера ячеек (изначально 1..count)
    let cellNumbers = Array.from({ length: count }, (_, i) => i + 1);
    let targetNumbers = [...cellNumbers];

    // Состояние анимации перемешивания
    let shuffleStartTime = 0;
    let isShufflingAnim = false;
    let lastHandledShuffleKey = shuffleKeyRef.current;

    // Тонкие детерминированные микро-вариации для ячеек
    const tints = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      tints[i] = ((i * 9301 + 49297) % 233280) / 233280;
    }

    const box: CellBox = { x: 0, y: 0, w: 0, h: 0 };

    const render = (timeMs: number) => {
      if (stopped) return;
      const t = timeMs * 0.001;

      // Проверка запуска нового перемешивания
      if (shuffleKeyRef.current !== lastHandledShuffleKey) {
        lastHandledShuffleKey = shuffleKeyRef.current;
        shuffleStartTime = timeMs;
        isShufflingAnim = true;

        // Генерация новой случайной перестановки номеров (Fisher-Yates)
        const next = Array.from({ length: count }, (_, i) => i + 1);
        for (let i = next.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = next[i];
          next[i] = next[j];
          next[j] = tmp;
        }
        targetNumbers = next;
      }

      // Прогресс анимации перемешивания (длится 1.3 секунды)
      let shuffleProgress = 1;
      if (isShufflingAnim) {
        const elapsed = timeMs - shuffleStartTime;
        shuffleProgress = Math.min(1, elapsed / 1300);
        if (shuffleProgress >= 1) {
          isShufflingAnim = false;
          cellNumbers = [...targetNumbers];
          onShuffleEndRef.current?.();
        }
      }

      const locked = lockedRef.current ?? -1;
      const isRev = revealedRef.current;

      if (isRev && lastLocked >= 0 && lastLocked !== locked && past.indexOf(lastLocked) === -1) {
        past.push(lastLocked);
      }
      lastLocked = locked;

      ctx.clearRect(0, 0, cssW, cssH);

      // 1. Глубокий тёмный фон сетки
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, cssW, cssH);

      // Авто-обновление сетки при добавлении участников в реальном времени
      const currentC = Math.max(1, countRef.current);
      if (!plan || plan.count !== currentC) {
        layout();
        if (cellNumbers.length < currentC) {
          for (let k = cellNumbers.length; k < currentC; k++) {
            cellNumbers.push(k + 1);
            targetNumbers.push(k + 1);
          }
        }
      }

      if (!plan || plan.count <= 0) {
        rafId = requestAnimationFrame(render);
        return;
      }

      // 2. Отрисовка ячеек
      for (let i = 0; i < plan.count; i++) {
        writeCellBox(plan, i, box);

        const showLabels = box.w > 46 && box.h > 34;
        const isLocked = i === locked;
        const isPast = past.indexOf(i) !== -1;
        const isHovered = i === hoveredIndex;

        // Расстояние до курсора для эффекта мягкой подсветки границ
        const dx = box.x + box.w * 0.5 - mousePos.x;
        const dy = box.y + box.h * 0.5 - mousePos.y;
        const dist = Math.hypot(dx, dy);
        const prox = Math.max(0, 1 - dist / 160);

        // Расчёт отображаемого номера ячейки
        let numDisplay: number;
        let isCellRolling = false;
        let cellLockFlash = 0;

        if (isShufflingAnim) {
          // Волна фиксации номеров от 0 до 1
          const cellThreshold = 0.15 + (i / plan.count) * 0.75;
          if (shuffleProgress < cellThreshold) {
            // Ячейка крутится как барабан слот-машины (случайное число)
            isCellRolling = true;
            numDisplay = ((Math.floor(timeMs * 0.05) + i * 7) % count) + 1;
          } else {
            // Ячейка только что зафиксировалась — даём краткую вспышку фиксации
            numDisplay = targetNumbers[i];
            const lockAge = shuffleProgress - cellThreshold;
            if (lockAge < 0.15) {
              cellLockFlash = (1 - lockAge / 0.15);
            }
          }
        } else {
          numDisplay = cellNumbers[i] ?? i + 1;
        }

        if (isLocked) {
          // ================= ВЫБРАННАЯ ЯЧЕЙКА =================
          const pulse = 0.5 + 0.5 * Math.sin(t * 8);

          // Мягкий полупрозрачный градиент внутри ячейки
          const grad = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
          grad.addColorStop(0, 'rgba(255, 138, 51, 0.28)');
          grad.addColorStop(1, 'rgba(255, 138, 51, 0.08)');
          ctx.fillStyle = grad;
          ctx.fillRect(box.x, box.y, box.w, box.h);

          // Неоновая светящаяся рамка
          ctx.save();
          ctx.strokeStyle = AMBER;
          ctx.lineWidth = 2;
          ctx.shadowColor = AMBER_GLOW;
          ctx.shadowBlur = 14 + pulse * 10;
          ctx.strokeRect(box.x + 1, box.y + 1, box.w - 2, box.h - 2);

          // Яркие кибер-уголки
          const cornerLen = Math.min(16, box.w * 0.2, box.h * 0.2);
          if (cornerLen > 4) {
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2.5;
            drawCorners(ctx, box.x + 2, box.y + 2, box.w - 4, box.h - 4, cornerLen);
          }
          ctx.restore();

          // Текстовая метка / прицел
          if (box.w > 40 && box.h > 28) {
            ctx.font = '700 12px Inter, system-ui, sans-serif';
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`★ #${numDisplay}`, box.x + box.w * 0.5, box.y + box.h * 0.5);
          }
        } else if (isPast) {
          // ================= ПРОШЛЫЙ ПОБЕДИТЕЛЬ =================
          ctx.fillStyle = 'rgba(34, 197, 94, 0.12)';
          ctx.fillRect(box.x, box.y, box.w, box.h);

          ctx.save();
          ctx.strokeStyle = EMERALD;
          ctx.lineWidth = 1.5;
          ctx.shadowColor = EMERALD_GLOW;
          ctx.shadowBlur = 8;
          ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
          ctx.restore();

          if (box.w > 40 && box.h > 28) {
            ctx.font = '600 11px Inter, system-ui, sans-serif';
            ctx.fillStyle = EMERALD;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`✓ #${numDisplay}`, box.x + box.w * 0.5, box.y + box.h * 0.5);
          }
        } else if (isHovered) {
          // ================= НАВЕДЕНИЕ КУРСОРА (НЕ СПЛОШНОЙ ЦВЕТ!) =================
          const hovGrad = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
          hovGrad.addColorStop(0, 'rgba(255, 138, 51, 0.16)');
          hovGrad.addColorStop(1, 'rgba(255, 138, 51, 0.04)');
          ctx.fillStyle = hovGrad;
          ctx.fillRect(box.x, box.y, box.w, box.h);

          // Светящаяся рамка ячейки
          ctx.save();
          ctx.strokeStyle = AMBER;
          ctx.lineWidth = 1.5;
          ctx.shadowColor = AMBER_GLOW;
          ctx.shadowBlur = 10;
          ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);

          // Кибер-уголки
          const cLen = Math.min(14, box.w * 0.18, box.h * 0.18);
          if (cLen > 4) {
            ctx.strokeStyle = '#FFA65C';
            ctx.lineWidth = 2;
            drawCorners(ctx, box.x + 2, box.y + 2, box.w - 4, box.h - 4, cLen);
          }
          ctx.restore();

          // Верхний стеклянный блик
          ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.fillRect(box.x + 4, box.y + 1, Math.max(0, box.w - 8), 1);

          // Интерактивная надпись / номер билета
          if (box.w > 90 && box.h > 55) {
            ctx.font = '700 12px Inter, system-ui, sans-serif';
            ctx.fillStyle = '#FFA65C';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`[ ВЫБРАТЬ #${numDisplay} ]`, box.x + box.w * 0.5, box.y + box.h * 0.5);
          } else if (box.w > 36 && box.h > 24) {
            ctx.font = '600 11px Inter, system-ui, sans-serif';
            ctx.fillStyle = '#FFA65C';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`#${numDisplay}`, box.x + box.w * 0.5, box.y + box.h * 0.5);
          }
        } else {
          // ================= ОБЫЧНАЯ ЯЧЕЙКА =================
          const tint = tints[i] * 6;
          const bgGrad = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
          bgGrad.addColorStop(0, `rgb(${26 + tint}, ${27 + tint}, ${32 + tint})`);
          bgGrad.addColorStop(1, `rgb(${18 + tint}, ${19 + tint}, ${23 + tint})`);
          ctx.fillStyle = bgGrad;
          ctx.fillRect(box.x, box.y, box.w, box.h);

          // Вспышка фиксации после перемешивания
          if (cellLockFlash > 0) {
            ctx.fillStyle = `rgba(255, 138, 51, ${cellLockFlash * 0.28})`;
            ctx.fillRect(box.x, box.y, box.w, box.h);
          }

          // Границы с динамической подсветкой
          if (box.w > 6 && box.h > 6) {
            if (isCellRolling) {
              ctx.strokeStyle = `rgba(255, 138, 51, ${0.25 + 0.25 * Math.sin(t * 12 + i)})`;
              ctx.lineWidth = 1.2;
            } else if (cellLockFlash > 0) {
              ctx.strokeStyle = `rgba(255, 138, 51, ${0.4 + cellLockFlash * 0.6})`;
              ctx.lineWidth = 1.5;
            } else {
              ctx.strokeStyle = prox > 0.1 ? `rgba(255, 138, 51, ${prox * 0.38})` : CELL_BORDER;
              ctx.lineWidth = 1;
            }
            ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
          }

          // Номер билета
          if (showLabels) {
            ctx.font = isCellRolling
              ? '700 11px Inter, system-ui, monospace'
              : '500 11px Inter, system-ui, sans-serif';
            ctx.fillStyle = isCellRolling
              ? 'rgba(255, 138, 51, 0.75)'
              : cellLockFlash > 0
                ? 'rgba(255, 255, 255, 0.85)'
                : 'rgba(132, 132, 142, 0.28)';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText(`#${numDisplay}`, box.x + 8, box.y + 8);
          }
        }
      }

      // 3. Анимация расходящихся волн (кругов) от клика
      for (let r = ripples.length - 1; r >= 0; r--) {
        const rip = ripples[r];
        const age = (timeMs - rip.born) / 1000;
        if (age > 1.0) {
          ripples.splice(r, 1);
          continue;
        }
        const radius = age * Math.max(cssW, cssH) * 0.85;
        const alpha = Math.max(0, 1 - age / 1.0) * 0.55;
        ctx.save();
        ctx.strokeStyle = `rgba(255, 138, 51, ${alpha})`;
        ctx.lineWidth = 3 * (1 - age);
        ctx.shadowColor = AMBER_GLOW;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    const layout = () => {
      const c = Math.max(1, countRef.current);
      const w = Math.floor(host.clientWidth);
      const h = Math.floor(host.clientHeight);
      if (w < 2 || h < 2) return;
      if (w === cssW && h === cssH && plan?.count === c) return;
      cssW = w;
      cssH = h;
      const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      plan = planGrid(c, w, h);
    };

    const onMouseMove = (event: MouseEvent) => {
      if (!plan) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      mousePos = { x, y };
      hoveredIndex = hitTest(plan, x, y);
    };

    const onMouseLeave = () => {
      hoveredIndex = null;
      mousePos = { x: -1000, y: -1000 };
    };

    const onClick = (event: MouseEvent) => {
      if (!plan) return;
      const rect = canvas.getBoundingClientRect();
      const clickX = event.clientX - rect.left;
      const clickY = event.clientY - rect.top;
      const index = hitTest(plan, clickX, clickY);
      if (index == null) return;

      ripples.push({ x: clickX, y: clickY, born: performance.now() });
      onCellRef.current(index);
    };

    const ro = new ResizeObserver(() => layout());
    ro.observe(host);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseleave', onMouseLeave);
    canvas.addEventListener('click', onClick);

    layout();
    rafId = requestAnimationFrame(render);

    return () => {
      stopped = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mouseleave', onMouseLeave);
      canvas.removeEventListener('click', onClick);
    };
  }, [count]);

  return (
    <div ref={hostRef} className="absolute inset-0">
      <canvas ref={canvasRef} className="block h-full w-full cursor-crosshair" />
    </div>
  );
}
