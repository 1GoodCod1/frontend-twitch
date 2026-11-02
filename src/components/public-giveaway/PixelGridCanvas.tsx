import { useEffect, useRef } from 'react';
import { hitTest, planGrid, writeCellBox, type CellBox, type GridPlan } from './pixelGridLayout';

const BG = '#101012';
const BASE = '#222228';
/** Уже переразыгранные ячейки — плотный зелёный, ярче обводки. */
const PAST = '#3dce62';
/** Текущая ячейка. Не белая. */
const CURRENT = '#2565FF';
const DPR_CAP = 1.5;
const CHUNK = 3500;

interface PixelGridCanvasProps {
  count: number;
  lockedIndex: number | null;
  revealed: boolean;
  onCell: (index: number) => void;
}

export function PixelGridCanvas({ count, lockedIndex, revealed, onCell }: PixelGridCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCellRef = useRef(onCell);
  onCellRef.current = onCell;
  const lockedRef = useRef(lockedIndex);
  const revealedRef = useRef(revealed);
  revealedRef.current = revealed;
  const paintHotRef = useRef<() => void>(() => {});

  useEffect(() => {
    lockedRef.current = lockedIndex;
    revealedRef.current = revealed;
    paintHotRef.current();
  }, [lockedIndex, revealed]);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    const box: CellBox = { x: 0, y: 0, w: 0, h: 0 };
    let plan: GridPlan | null = null;
    let cssW = 0;
    let cssH = 0;
    let chunk = 0;
    let shownLocked = -1;
    const past: number[] = [];
    let raf = 0;
    let stopped = false;

    const paintIndex = (index: number, color: string) => {
      if (!plan || index < 0 || index >= chunk || index >= plan.count) return;
      writeCellBox(plan, index, box);
      ctx.fillStyle = color;
      ctx.fillRect(box.x - 0.6, box.y - 0.6, box.w + 1.2, box.h + 1.2);
    };

    const paintRange = (start: number, end: number) => {
      if (!plan) return;
      ctx.fillStyle = BASE;
      for (let i = start; i < end; i++) {
        writeCellBox(plan, i, box);
        ctx.fillRect(box.x, box.y, box.w, box.h);
      }
    };

    const paintHot = () => {
      const locked = lockedRef.current ?? -1;
      const isRev = revealedRef.current;

      // Добавляем в past (зелёный цвет) только если победитель действительно был раскрыт/подтверждён
      if (isRev && shownLocked >= 0 && shownLocked !== locked && past.indexOf(shownLocked) === -1) {
        past.push(shownLocked);
      }
      for (let i = 0; i < past.length; i++) {
        if (past[i] !== locked) paintIndex(past[i], PAST);
      }

      // Если клик сбросился (ошибка сервера), перерисовываем ячейку обратно в базовый цвет
      if (locked < 0 && !isRev && shownLocked >= 0) {
        paintRange(shownLocked, shownLocked + 1);
      }

      shownLocked = locked;
      if (locked >= 0) paintIndex(locked, CURRENT);
    };
    paintHotRef.current = paintHot;

    const tick = () => {
      raf = 0;
      if (stopped || !plan || document.hidden) return;
      if (chunk < plan.count) {
        const next = Math.min(plan.count, chunk + CHUNK);
        paintRange(chunk, next);
        chunk = next;
        paintHot();
        if (chunk < plan.count) raf = requestAnimationFrame(tick);
      }
    };

    const ensureLoop = () => {
      if (stopped || raf) return;
      raf = requestAnimationFrame(tick);
    };

    const layout = () => {
      const w = Math.floor(host.clientWidth);
      const h = Math.floor(host.clientHeight);
      if (w < 2 || h < 2) return;
      if (w === cssW && h === cssH && plan?.count === count) return;
      cssW = w;
      cssH = h;
      const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;
      plan = planGrid(count, w, h);
      chunk = 0;
      ctx.fillStyle = BG;
      ctx.fillRect(0, 0, w, h);
      ensureLoop();
    };

    const onClick = (event: MouseEvent) => {
      if (!plan) return;
      const rect = canvas.getBoundingClientRect();
      const index = hitTest(plan, event.clientX - rect.left, event.clientY - rect.top);
      if (index == null) return;
      onCellRef.current(index);
    };

    const onVis = () => {
      if (!document.hidden) ensureLoop();
    };

    const ro = new ResizeObserver(() => layout());
    ro.observe(host);
    document.addEventListener('visibilitychange', onVis);
    canvas.addEventListener('click', onClick);
    layout();

    return () => {
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      paintHotRef.current = () => {};
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('click', onClick);
    };
  }, [count]);

  return (
    <div ref={hostRef} className="absolute inset-0">
      <canvas ref={canvasRef} className="block h-full w-full cursor-pointer" />
    </div>
  );
}
