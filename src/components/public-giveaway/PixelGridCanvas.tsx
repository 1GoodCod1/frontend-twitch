import { useEffect, useRef } from 'react';
import { hitTest, planGrid, writeCellBox, type CellBox, type GridPlan } from './pixelGridLayout';

const DPR_CAP = 2;
const SCAN_MS = 3200;
const HOLD_MS = 560;

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface ThemeInk {
  bg: string;
  cell: string;
  line: string;
  text: string;
  accent: string;
  rgb: Rgb;
}

interface PixelGridCanvasProps {
  count: number;
  lockedIndex: number | null;
  revealed: boolean;
  /** После сканера: ячейка уже найдена и приближена. */
  onScanDone?: () => void;
  /** Растёт на 1 — номера в ячейках перемешиваются. На выбор победителя не влияет. */
  shuffleKey?: number;
  onShuffleEnd?: () => void;
  /** Номер билета RANDOM.ORG. Луч останавливается на ячейке с этой цифрой. */
  landTicket?: number | null;
  onCell: (index: number) => void;
}

function readTheme(): ThemeInk {
  const cs = getComputedStyle(document.documentElement);
  const accent = cs.getPropertyValue('--color-kick').trim() || '#ff4d6a';
  const solid = cs.getPropertyValue('--hud-bg-solid').trim() || '#16181c';
  const line = cs.getPropertyValue('--hud-line').trim() || 'rgba(255,255,255,0.12)';
  const text = cs.getPropertyValue('--color-haze').trim() || '#9aa0a6';
  return { bg: solid, cell: solid, line, text, accent, rgb: parseColor(accent) };
}

function parseColor(input: string): Rgb {
  if (input.startsWith('#')) {
    const hex = input.slice(1);
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
    return {
      r: parseInt(full.slice(0, 2), 16),
      g: parseInt(full.slice(2, 4), 16),
      b: parseInt(full.slice(4, 6), 16),
    };
  }
  const match = input.match(/(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*(\d+(?:\.\d+)?)/);
  if (match) return { r: Number(match[1]), g: Number(match[2]), b: Number(match[3]) };
  return { r: 255, g: 77, b: 106 };
}

function rgba(rgb: Rgb, alpha: number): string {
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
}

const SHUFFLE_MS = 1100;

function shuffleNumbers(count: number): number[] {
  const next = Array.from({ length: count }, (_, i) => i + 1);
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = next[i];
    next[i] = next[j];
    next[j] = tmp;
  }
  return next;
}
function easeInOut(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/** Доезжает до 1 с одним мягким перелётом, как рука, которая останавливается. */
function arrive(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  if (x >= 1) return 1;
  return 1 - Math.exp(-3.4 * x) * Math.cos(x * Math.PI * 1.7);
}

export function PixelGridCanvas({ count, lockedIndex, revealed, onScanDone, shuffleKey = 0, onShuffleEnd, landTicket = null, onCell }: PixelGridCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onCellRef = useRef(onCell);
  const onScanDoneRef = useRef(onScanDone);
  const onShuffleEndRef = useRef(onShuffleEnd);
  const shuffleKeyRef = useRef(shuffleKey);
  const landTicketRef = useRef(landTicket);
  onCellRef.current = onCell;
  onScanDoneRef.current = onScanDone;
  onShuffleEndRef.current = onShuffleEnd;
  shuffleKeyRef.current = shuffleKey;
  landTicketRef.current = landTicket;
  const lockedRef = useRef(lockedIndex);
  const revealedRef = useRef(revealed);

  useEffect(() => {
    lockedRef.current = lockedIndex;
    revealedRef.current = revealed;
  }, [lockedIndex, revealed]);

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
    let rafId = 0;
    let stopped = false;
    let lastLock = -1;
    let scan: {
      from: number;
      ready: boolean;
      target: number;
      tx: number;
      ty: number;
      done: boolean;
      fired: boolean;
      holdUntil: number;
    } | null = null;
    let cellNumbers = Array.from({ length: count }, (_, i) => i + 1);
    let targetNumbers = cellNumbers;
    let shuffleFrom = 0;
    let shuffling = false;
    let lastShuffle = shuffleKeyRef.current;
    const theme = readTheme();
    const box: CellBox = { x: 0, y: 0, w: 0, h: 0 };

    const render = (timeMs: number) => {
      if (stopped) return;
      const locked = lockedRef.current ?? -1;

      if (shuffleKeyRef.current !== lastShuffle && locked < 0) {
        lastShuffle = shuffleKeyRef.current;
        targetNumbers = shuffleNumbers(count);
        shuffleFrom = timeMs;
        shuffling = true;
      }

      let shuffleProgress = 1;
      if (shuffling) {
        shuffleProgress = Math.min(1, (timeMs - shuffleFrom) / SHUFFLE_MS);
        if (shuffleProgress >= 1) {
          shuffling = false;
          cellNumbers = targetNumbers;
          onShuffleEndRef.current?.();
        }
      }

      if (locked >= 0 && lastLock < 0) {
        scan = {
          from: 0,
          ready: false,
          target: -1,
          tx: 0,
          ty: 0,
          done: false,
          fired: false,
          holdUntil: 0,
        };
      }
      if (locked < 0) scan = null;
      lastLock = locked;

      if (scan && scan.target < 0) {
        const ticket = landTicketRef.current;
        if (ticket != null && ticket >= 1) {
          const labeled = cellNumbers.indexOf(ticket);
          scan.target = labeled >= 0 ? labeled : Math.min(count - 1, Math.max(0, ticket - 1));
        }
      }

      let zoom = 1;
      let focusX = cssW / 2;
      let focusY = cssH / 2;
      let beamY = 0;
      let beamX = 0;
      let beamReach = 1;
      let beamAlong = 0;
      let cellW = 1;
      if (scan && plan && scan.target >= 0) {
        if (!scan.ready) {
          writeCellBox(plan, scan.target, box);
          scan.tx = box.x + box.w / 2;
          scan.ty = box.y + box.h / 2;
          scan.from = timeMs;
          scan.ready = true;
        }
        const u = Math.min(1, (timeMs - scan.from) / SCAN_MS);
        const top = plan.cellH * 0.5;
        const bottom = Math.max(top + 1, cssH - plan.cellH * 0.5);
        cellW = (plan.width - plan.gap * Math.max(0, plan.cols - 1)) / Math.max(1, plan.cols);
        const left = cellW * 0.5;
        const past = Math.max(top, scan.ty - plan.cellH * 2.2);
        if (u < 0.36) {
          beamY = top + (bottom - top) * easeInOut(u / 0.36);
          beamX = cssW * 0.5;
        } else if (u < 0.66) {
          beamY = bottom + (past - bottom) * easeInOut((u - 0.36) / 0.3);
          beamX = cssW * 0.5;
        } else if (u < 0.78) {
          beamY = past + (scan.ty - past) * easeInOut((u - 0.66) / 0.12);
          beamX = left;
        } else {
          beamY = scan.ty;
          beamX = left + (scan.tx - left) * arrive((u - 0.78) / 0.22);
          beamAlong = 1;
        }
        beamReach = plan.cellH * (2.35 - 1.6 * Math.min(1, u / 0.78));
        const lean = u < 0.9 ? 0 : easeInOut((u - 0.9) / 0.1);
        writeCellBox(plan, scan.target, box);
        const fit = (Math.min(cssW, cssH) * 0.38) / Math.max(box.w, box.h, 1);
        const maxZoom = Math.min(1.85, Math.max(1.12, fit));
        focusX = cssW / 2 + (scan.tx - cssW / 2) * lean;
        focusY = cssH / 2 + (scan.ty - cssH / 2) * lean;
        zoom = 1 + (maxZoom - 1) * lean;

        if (u >= 1 && !scan.done) {
          scan.done = true;
          scan.holdUntil = timeMs + HOLD_MS;
        }
        if (scan.done && !scan.fired && timeMs >= scan.holdUntil) {
          scan.fired = true;
          onScanDoneRef.current?.();
        }
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, cssW, cssH);

      if (!plan || plan.count <= 0) {
        rafId = requestAnimationFrame(render);
        return;
      }

      ctx.save();
      if (scan) {
        ctx.translate(cssW / 2, cssH / 2);
        ctx.scale(zoom, zoom);
        ctx.translate(-focusX, -focusY);
      }

      for (let i = 0; i < plan.count; i++) {
        writeCellBox(plan, i, box);
        const cx = box.x + box.w / 2;
        const cy = box.y + box.h / 2;
        const isHover = scan == null && i === hoveredIndex;
        const isWin = revealedRef.current && i === locked;
        let glow = 0;
        if (scan?.ready) {
          const row = Math.max(0, 1 - Math.abs(cy - beamY) / Math.max(beamReach * 1.25, 1));
          const col = beamAlong > 0
            ? Math.max(0, 1 - Math.abs(cx - beamX) / Math.max(cellW * 1.65, 1))
            : 0;
          glow = beamAlong > 0 ? Math.max(row * 0.22, row * col) : row;
        }
        const hot = isWin || glow > 0.82;

        ctx.globalAlpha = scan?.ready ? 0.84 + 0.16 * glow : 1;
        ctx.fillStyle = hot
          ? rgba(theme.rgb, 0.4)
          : glow > 0.14
            ? rgba(theme.rgb, 0.06 + glow * 0.2)
            : theme.cell;
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.globalAlpha = 1;

        if (box.w > 5 && box.h > 5) {
          ctx.strokeStyle = hot || isHover || glow > 0.45 ? theme.accent : theme.line;
          ctx.globalAlpha = scan?.ready ? 0.55 + 0.45 * Math.max(glow, hot ? 1 : 0) : 1;
          ctx.lineWidth = (hot ? 2 : 1) / zoom;
          ctx.strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
          ctx.globalAlpha = 1;
        }

        if (box.w * zoom > 32 && box.h * zoom > 20) {
          let label = cellNumbers[i] ?? i + 1;
          if (shuffling) {
            const lockAt = 0.12 + (i / plan.count) * 0.78;
            label = shuffleProgress < lockAt
              ? ((Math.floor(timeMs / 45) + i * 7) % count) + 1
              : (targetNumbers[i] ?? i + 1);
          }
          ctx.globalAlpha = scan?.ready ? 0.72 + 0.28 * Math.max(glow, hot ? 1 : 0) : 1;
          ctx.font = '500 11px Manrope, system-ui, sans-serif';
          ctx.fillStyle = hot || glow > 0.55 ? theme.accent : theme.text;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(String(label), box.x + 6, box.y + 5);
          ctx.globalAlpha = 1;
        }
      }

      if (scan?.ready && !scan.done) {
        const reach = beamReach * 2.4;
        const band = ctx.createLinearGradient(0, beamY - reach, 0, beamY + reach);
        band.addColorStop(0, rgba(theme.rgb, 0));
        band.addColorStop(0.46, rgba(theme.rgb, 0.05));
        band.addColorStop(0.5, rgba(theme.rgb, 0.2));
        band.addColorStop(0.54, rgba(theme.rgb, 0.05));
        band.addColorStop(1, rgba(theme.rgb, 0));
        ctx.fillStyle = band;
        ctx.fillRect(0, beamY - reach, cssW, reach * 2);
        ctx.strokeStyle = rgba(theme.rgb, 0.9);
        ctx.lineWidth = 1.25 / zoom;
        ctx.beginPath();
        ctx.moveTo(0, beamY);
        ctx.lineTo(cssW, beamY);
        ctx.stroke();
        if (beamAlong > 0) {
          const head = Math.max(cellW * 1.4, 18);
          const spot = ctx.createRadialGradient(beamX, beamY, 0, beamX, beamY, head);
          spot.addColorStop(0, rgba(theme.rgb, 0.55));
          spot.addColorStop(1, rgba(theme.rgb, 0));
          ctx.fillStyle = spot;
          ctx.beginPath();
          ctx.arc(beamX, beamY, head, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

      rafId = requestAnimationFrame(render);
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
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      plan = planGrid(count, w, h);
    };

    const pointer = (event: MouseEvent) => {
      if (!plan || scan) return null;
      const rect = canvas.getBoundingClientRect();
      return hitTest(plan, event.clientX - rect.left, event.clientY - rect.top);
    };

    const onMouseMove = (event: MouseEvent) => {
      hoveredIndex = pointer(event);
    };
    const onMouseLeave = () => {
      hoveredIndex = null;
    };
    const onClick = (event: MouseEvent) => {
      if (lockedRef.current != null) return;
      const index = pointer(event);
      if (index == null) return;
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
