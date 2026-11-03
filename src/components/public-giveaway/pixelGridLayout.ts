/**
 * Одна ячейка = один участник. Сетка всегда закрывает весь кадр.
 * Индекс клика не выбирает победителя — его считает сервер.
 */

export interface GridPlan {
  count: number;
  cols: number;
  rows: number;
  gap: number;
  cellH: number;
  width: number;
  height: number;
  lastRowCount: number;
}

export interface CellBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function planGrid(count: number, width: number, height: number): GridPlan {
  const n = Math.max(1, Math.floor(count));
  const aspect = width / Math.max(1, height);
  let cols = Math.max(1, Math.round(Math.sqrt(n * aspect)));
  if (cols > n) cols = n;
  let rows = Math.max(1, Math.ceil(n / cols));
  while ((rows - 1) * cols >= n && rows > 1) rows -= 1;

  const lastRowCount = n - (rows - 1) * cols;
  const approx = Math.min(width / cols, height / rows);
  // Улучшенный зазор между ячейками для объемного кибер-вида
  const gap = approx < 4 ? 0 : n > 3000 ? 1 : approx > 20 ? 3 : 2;
  const cellH = (height - gap * Math.max(0, rows - 1)) / rows;

  return {
    count: n,
    cols,
    rows,
    gap,
    cellH,
    width,
    height,
    lastRowCount,
  };
}

export function writeCellBox(plan: GridPlan, index: number, out: CellBox): void {
  const row = (index / plan.cols) | 0;
  const lastRow = row === plan.rows - 1;
  const rowCount = lastRow ? plan.lastRowCount : plan.cols;
  const col = lastRow ? index - (plan.rows - 1) * plan.cols : index - row * plan.cols;
  const gap = plan.gap;
  const w = (plan.width - gap * Math.max(0, rowCount - 1)) / rowCount;
  out.x = col * (w + gap);
  out.y = row * (plan.cellH + gap);
  out.w = w;
  out.h = plan.cellH;
}

export function hitTest(plan: GridPlan, x: number, y: number): number | null {
  if (x < 0 || y < 0 || x >= plan.width || y >= plan.height) return null;
  const strideY = plan.cellH + plan.gap;
  const row = Math.min(plan.rows - 1, strideY <= 0 ? 0 : (y / strideY) | 0);
  const localY = y - row * strideY;
  if (plan.gap > 0 && localY > plan.cellH) return null;

  const rowCount = row === plan.rows - 1 ? plan.lastRowCount : plan.cols;
  const w = (plan.width - plan.gap * Math.max(0, rowCount - 1)) / rowCount;
  const strideX = w + plan.gap;
  if (strideX <= 0) return null;
  const col = Math.min(rowCount - 1, (x / strideX) | 0);
  const localX = x - col * strideX;
  if (plan.gap > 0 && localX > w) return null;

  const index = row * plan.cols + col;
  if (index < 0 || index >= plan.count) return null;
  return index;
}
