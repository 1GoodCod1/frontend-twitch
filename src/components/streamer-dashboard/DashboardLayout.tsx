import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * Своя раскладка панели стримера: блоки стоят в колонках (как обычно), но в режиме «Вид»
 * их можно перетащить в другую колонку или в новую, поменять ширину колонок и высоту блоков,
 * спрятать и вернуть. Колонки не дают блокам налезать друг на друга.
 * Раскладка хранится в браузере, отдельно для каждого канала.
 */

export type BlockId = 'giveaways' | 'giveaway2' | 'create' | 'chat' | 'winners';
export type LayoutBlock = { id: BlockId; size: number | null };
export type LayoutColumn = { id: string; width: number; blocks: LayoutBlock[] };
export type DashLayout = { v: 1; columns: LayoutColumn[]; hidden: { id: BlockId; col: number }[] };

const ALL: BlockId[] = ['giveaways', 'giveaway2', 'create', 'chat', 'winners'];
/** Своей высоты у них нет (список, лента) — всегда тянутся на свободное место */
const FILL = new Set<BlockId>(['chat', 'winners']);
const sizeFor = (id: BlockId, flexibleColumn: boolean) => (FILL.has(id) || flexibleColumn ? 1 : null);
const MAX_COLUMNS = 4;
const MIN_COL_PX = 280;
const MIN_BLOCK_PX = 140;
const GAP = 12;

export const DEFAULT_LAYOUT: DashLayout = {
  v: 1,
  columns: [
    {
      id: 'c1',
      width: 0.8,
      blocks: [
        { id: 'giveaways', size: null },
        { id: 'giveaway2', size: null },
        { id: 'create', size: null },
      ],
    },
    { id: 'c2', width: 1.2, blocks: [{ id: 'chat', size: 1 }] },
    { id: 'c3', width: 0.84, blocks: [{ id: 'winners', size: 1 }] },
  ],
  hidden: [],
};

let colSeq = 0;
const newColId = () => `c${Date.now().toString(36)}${(colSeq++).toString(36)}`;

/** Битую или старую раскладку чиним: каждый блок ровно один раз, пустых колонок нет */
function sanitize(raw: unknown): DashLayout {
  const l = raw as Partial<DashLayout> | null;
  if (!l || l.v !== 1 || !Array.isArray(l.columns)) return DEFAULT_LAYOUT;
  const seen = new Set<BlockId>();
  const columns: LayoutColumn[] = [];
  for (const c of l.columns.slice(0, MAX_COLUMNS)) {
    const blocks: LayoutBlock[] = [];
    for (const b of Array.isArray(c?.blocks) ? c.blocks : []) {
      if (!ALL.includes(b?.id) || seen.has(b.id)) continue;
      seen.add(b.id);
      blocks.push({ id: b.id, size: typeof b.size === 'number' && b.size > 0 ? b.size : FILL.has(b.id) ? 1 : null });
    }
    if (blocks.length) columns.push({ id: typeof c.id === 'string' ? c.id : newColId(), width: num(c.width, 1), blocks });
  }
  const hidden = (Array.isArray(l.hidden) ? l.hidden : []).filter((h) => ALL.includes(h?.id) && !seen.has(h.id) && (seen.add(h.id), true));
  // Второй розыгрыш в старых раскладках — сразу под первым, как было раньше
  if (!seen.has('giveaway2')) {
    const col = columns.find((c) => c.blocks.some((b) => b.id === 'giveaways'));
    if (col) {
      col.blocks.splice(col.blocks.findIndex((b) => b.id === 'giveaways') + 1, 0, { id: 'giveaway2', size: null });
      seen.add('giveaway2');
    }
  }
  // Новый блок, которого не было в сохранённой раскладке, — в последнюю колонку
  for (const id of ALL) if (!seen.has(id)) (columns[columns.length - 1] ?? columns[0])?.blocks.push({ id, size: sizeFor(id, false) });
  return columns.length ? { v: 1, columns, hidden: hidden.map((h) => ({ id: h.id, col: num(h.col, 0) })) } : DEFAULT_LAYOUT;
}

function num(v: unknown, def: number) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : def;
}

export function useDashLayout(storageKey: string) {
  const [layout, setLayoutState] = useState<DashLayout>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? sanitize(JSON.parse(raw)) : DEFAULT_LAYOUT;
    } catch {
      return DEFAULT_LAYOUT;
    }
  });
  const setLayout = useCallback(
    (next: DashLayout | ((prev: DashLayout) => DashLayout)) =>
      setLayoutState((prev) => {
        const value = typeof next === 'function' ? next(prev) : next;
        try {
          localStorage.setItem(storageKey, JSON.stringify(value));
        } catch {
          /* приватный режим — живём без сохранения */
        }
        return value;
      }),
    [storageKey],
  );
  const reset = useCallback(() => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      /* ignore */
    }
    setLayoutState(DEFAULT_LAYOUT);
  }, [storageKey]);
  const isDefault = JSON.stringify(layout) === JSON.stringify(DEFAULT_LAYOUT);
  return { layout, setLayout, reset, isDefault };
}

function useWide() {
  const q = '(min-width: 1280px)';
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return wide;
}

/* ---------- Операции над раскладкой ---------- */

function withoutBlock(l: DashLayout, id: BlockId): { layout: DashLayout; from: number } {
  let from = -1;
  const columns = l.columns.map((c, i) => {
    if (!c.blocks.some((b) => b.id === id)) return c;
    from = i;
    return { ...c, blocks: c.blocks.filter((b) => b.id !== id) };
  });
  return { layout: { ...l, columns, hidden: l.hidden.filter((h) => h.id !== id) }, from };
}

function dropEmpty(l: DashLayout): DashLayout {
  return { ...l, columns: l.columns.filter((c) => c.blocks.length > 0) };
}

export type DropTarget = { kind: 'slot'; col: number; index: number } | { kind: 'column'; at: number };

function moveBlock(l: DashLayout, id: BlockId, target: DropTarget): DashLayout {
  const srcCol = l.columns.findIndex((c) => c.blocks.some((b) => b.id === id));
  const srcIdx = srcCol >= 0 ? l.columns[srcCol].blocks.findIndex((b) => b.id === id) : -1;
  const { layout } = withoutBlock(l, id);
  const columns = layout.columns.map((c) => ({ ...c, blocks: [...c.blocks] }));
  if (target.kind === 'slot') {
    let index = target.index;
    if (target.col === srcCol && srcIdx >= 0 && srcIdx < index) index -= 1;
    const col = columns[target.col];
    if (!col) return l;
    // Блок с размером оставляем гибким, если в колонке все гибкие
    const flexible = col.blocks.length > 0 && col.blocks.every((b) => b.size !== null);
    col.blocks.splice(index, 0, { id, size: sizeFor(id, flexible) });
  } else {
    if (columns.length >= MAX_COLUMNS && !(srcCol >= 0 && l.columns[srcCol].blocks.length === 1)) return l;
    const avg = columns.reduce((s, c) => s + c.width, 0) / Math.max(1, columns.length) || 1;
    columns.splice(target.at, 0, { id: newColId(), width: avg, blocks: [{ id, size: 1 }] });
  }
  return dropEmpty({ ...layout, columns });
}

function hideBlock(l: DashLayout, id: BlockId): DashLayout {
  const visible = l.columns.reduce((s, c) => s + c.blocks.length, 0);
  if (visible <= 1) return l; // совсем пустой панель не делаем
  const { layout, from } = withoutBlock(l, id);
  return dropEmpty({ ...layout, hidden: [...layout.hidden, { id, col: Math.max(0, from) }] });
}

function showBlock(l: DashLayout, id: BlockId): DashLayout {
  const h = l.hidden.find((x) => x.id === id);
  const hidden = l.hidden.filter((x) => x.id !== id);
  const columns = l.columns.map((c) => ({ ...c, blocks: [...c.blocks] }));
  const want = h?.col ?? 0;
  // Его колонки больше нет — возвращаем отдельной колонкой на прежнее место
  if ((want >= columns.length || columns.length === 0) && columns.length < MAX_COLUMNS) {
    const avg = columns.reduce((s, c) => s + c.width, 0) / Math.max(1, columns.length) || 1;
    columns.splice(Math.min(want, columns.length), 0, { id: newColId(), width: avg, blocks: [{ id, size: 1 }] });
    return { ...l, hidden, columns };
  }
  const col = columns[Math.min(want, columns.length - 1)];
  const flexible = col.blocks.every((b) => b.size !== null);
  col.blocks.push({ id, size: sizeFor(id, flexible) });
  return { ...l, hidden, columns };
}

/* ---------- Компонент ---------- */

export type BlockDef = {
  title: string;
  node: ReactNode;
  /** Минимальная высота на узком экране */
  mobileMin?: number;
  /** Минимальная высота в колонке, когда блок тянется */
  minHeight?: number;
  /** Сейчас показывать нечего (например, второго розыгрыша нет) — вне настройки блок не занимает места */
  empty?: boolean;
  /** Что показать на месте пустого блока в режиме настройки */
  placeholder?: ReactNode;
};

export function DashboardLayout({
  layout,
  setLayout,
  blocks,
  editing,
}: {
  layout: DashLayout;
  setLayout: (next: DashLayout | ((prev: DashLayout) => DashLayout)) => void;
  blocks: Record<BlockId, BlockDef>;
  editing: boolean;
}) {
  const wide = useWide();
  const rowRef = useRef<HTMLDivElement>(null);
  const colRefs = useRef<(HTMLDivElement | null)[]>([]);
  const blockRefs = useRef(new Map<BlockId, HTMLDivElement>());
  const [dragging, setDragging] = useState<BlockId | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const hiddenIds = new Set(layout.hidden.map((h) => h.id));

  // Узкий экран: блоки друг под другом в порядке колонок, без настройки
  if (!wide) {
    const order = layout.columns.flatMap((c) => c.blocks.map((b) => b.id)).filter((id) => !blocks[id].empty);
    return (
      <div className="flex min-w-0 flex-col gap-3">
        {order.map((id) => (
          <div key={id} className="flex min-w-0 flex-col" style={{ minHeight: blocks[id].mobileMin }}>
            {blocks[id].node}
          </div>
        ))}
        {/* Спрятанные остаются смонтированными: чат и счётчики не переподключаются */}
        {[...hiddenIds].map((id) => (
          <div key={id} hidden>
            {blocks[id].node}
          </div>
        ))}
      </div>
    );
  }

  /* Ширина колонок: тянем границу между i и i+1 */
  const startColResize = (i: number, e: React.PointerEvent) => {
    e.preventDefault();
    const row = rowRef.current;
    if (!row) return;
    const startX = e.clientX;
    const widths = layout.columns.map((c) => c.width);
    const total = widths.reduce((s, w) => s + w, 0);
    const usable = row.clientWidth - GAP * (layout.columns.length - 1);
    const pxPerUnit = usable / total;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      let a = widths[i] + dx / pxPerUnit;
      let b = widths[i + 1] - dx / pxPerUnit;
      const min = MIN_COL_PX / pxPerUnit;
      if (a < min) {
        b -= min - a;
        a = min;
      }
      if (b < min) {
        a -= min - b;
        b = min;
      }
      setLayout((prev) => ({
        ...prev,
        columns: prev.columns.map((c, k) => (k === i ? { ...c, width: a } : k === i + 1 ? { ...c, width: b } : c)),
      }));
    };
    drag(onMove, 'col-resize');
  };

  /* Высота блоков в колонке: тянем границу между j и j+1 */
  const startBlockResize = (ci: number, j: number, e: React.PointerEvent) => {
    e.preventDefault();
    const col = layout.columns[ci];
    // Блоки «по содержимому» переводим в гибкие по их текущей высоте
    const heights = col.blocks.map((b) => blockRefs.current.get(b.id)?.getBoundingClientRect().height ?? 200);
    const startY = e.clientY;
    const onMove = (ev: PointerEvent) => {
      const dy = ev.clientY - startY;
      const h = [...heights];
      h[j] = Math.max(MIN_BLOCK_PX, heights[j] + dy);
      h[j + 1] = Math.max(MIN_BLOCK_PX, heights[j + 1] - (h[j] - heights[j]));
      h[j] = heights[j] + heights[j + 1] - h[j + 1];
      setLayout((prev) => ({
        ...prev,
        columns: prev.columns.map((c, k) => (k === ci ? { ...c, blocks: c.blocks.map((b, n) => ({ ...b, size: h[n] / 100 })) } : c)),
      }));
    };
    drag(onMove, 'row-resize');
  };

  const onDrop = (target: DropTarget) => (e: React.DragEvent) => {
    e.preventDefault();
    const id = (e.dataTransfer.getData('text/stv-block') || dragging) as BlockId | null;
    setOver(null);
    setDragging(null);
    if (id) setLayout((prev) => moveBlock(prev, id, target));
  };

  const zoneProps = (key: string, target: DropTarget) => ({
    onDragOver: (e: React.DragEvent) => {
      if (!dragging) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (over !== key) setOver(key);
    },
    onDragLeave: () => over === key && setOver(null),
    onDrop: onDrop(target),
  });

  const canNewColumn = layout.columns.length < MAX_COLUMNS;
  // Первая колонка, которую реально видно: перед ней разделитель не нужен
  const firstShown = layout.columns.findIndex((c) => editing || c.blocks.some((b) => !blocks[b.id].empty));

  const colZone = (at: number) =>
    dragging && canNewColumn ? (
      <div
        key={`nc${at}`}
        {...zoneProps(`nc${at}`, { kind: 'column', at })}
        className={`dl-newcol ${over === `nc${at}` ? 'is-over' : ''}`}
        title="Новая колонка"
      >
        <span>+ колонка</span>
      </div>
    ) : null;

  return (
    <div ref={rowRef} className={`dl-row ${editing ? 'is-editing' : ''}`}>
      {colZone(0)}
      {layout.columns.map((col, ci) => {
        // Вне настройки пустые блоки не рисуем, а колонку только из них — прячем целиком
        const shown = editing ? col.blocks : col.blocks.filter((b) => !blocks[b.id].empty);
        if (!shown.length) return null;
        const auto = shown.some((b) => b.size === null);
        return (
          <div key={col.id} className="contents">
            {ci > firstShown && (
              <div
                className={`dl-gutter ${editing ? 'is-on' : ''}`}
                onPointerDown={editing ? (e) => startColResize(ci - 1, e) : undefined}
                role={editing ? 'separator' : undefined}
                aria-orientation="vertical"
                title={editing ? 'Потяните, чтобы изменить ширину' : undefined}
              />
            )}
            {ci > 0 && colZone(ci)}
            <div
              ref={(el) => {
                colRefs.current[ci] = el;
              }}
              className={`vl-scroll flex min-h-0 min-w-0 flex-col ${auto ? 'overflow-y-auto' : 'overflow-hidden'}`}
              style={{ flex: `${col.width} 1 0`, minWidth: MIN_COL_PX }}
            >
              {shown.map((b, j) => {
                const def = blocks[b.id];
                const style: CSSProperties =
                  b.size === null ? { flex: '0 0 auto' } : { flex: `${b.size} 1 0`, minHeight: def.minHeight ?? MIN_BLOCK_PX };
                return (
                  <div key={b.id} className="contents">
                    <SlotZone
                      active={!!dragging}
                      over={over === `s${ci}-${j}`}
                      first={j === 0}
                      props={zoneProps(`s${ci}-${j}`, { kind: 'slot', col: ci, index: j })}
                      resize={
                        editing && j > 0 && !dragging
                          ? (e: React.PointerEvent) => startBlockResize(ci, j - 1, e)
                          : undefined
                      }
                    />
                    <div
                      ref={(el) => {
                        if (el) blockRefs.current.set(b.id, el);
                        else blockRefs.current.delete(b.id);
                      }}
                      className={`dl-block ${b.size === null ? '' : 'is-flex'} ${dragging === b.id ? 'is-dragging' : ''}`}
                      style={style}
                    >
                      <div className={`dl-content ${editing ? 'is-locked' : ''}`}>
                        {def.empty ? editing && def.placeholder : def.node}
                      </div>
                      {editing && (
                        <div className="dl-frame">
                          <div
                            className="dl-handle"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/stv-block', b.id);
                              e.dataTransfer.effectAllowed = 'move';
                              setDragging(b.id);
                            }}
                            onDragEnd={() => {
                              setDragging(null);
                              setOver(null);
                            }}
                            title="Перетащите блок"
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                              <circle cx="9" cy="6" r="1.6" />
                              <circle cx="15" cy="6" r="1.6" />
                              <circle cx="9" cy="12" r="1.6" />
                              <circle cx="15" cy="12" r="1.6" />
                              <circle cx="9" cy="18" r="1.6" />
                              <circle cx="15" cy="18" r="1.6" />
                            </svg>
                            <span className="truncate">{def.title}</span>
                            <span className="flex-1" />
                            {b.size !== null && !FILL.has(b.id) && (
                              <button
                                type="button"
                                className="dl-icon"
                                title="По содержимому"
                                onClick={() =>
                                  setLayout((prev) => ({
                                    ...prev,
                                    columns: prev.columns.map((c, k) =>
                                      k === ci ? { ...c, blocks: c.blocks.map((x) => (x.id === b.id ? { ...x, size: null } : x)) } : c,
                                    ),
                                  }))
                                }
                              >
                                ↕
                              </button>
                            )}
                            <button
                              type="button"
                              className="dl-icon"
                              title="Скрыть блок"
                              aria-label={`Скрыть «${def.title}»`}
                              onClick={() => setLayout((prev) => hideBlock(prev, b.id))}
                            >
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                                <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 12 5c5 0 9 4.5 10 7-.4 1-1.2 2.3-2.4 3.5M6.2 6.2C4.2 7.6 2.7 9.7 2 12c1 2.5 5 7 10 7 1.7 0 3.3-.5 4.7-1.3" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <SlotZone
                active={!!dragging}
                over={over === `s${ci}-end`}
                last
                props={zoneProps(`s${ci}-end`, { kind: 'slot', col: ci, index: col.blocks.length })}
              />
            </div>
          </div>
        );
      })}
      {colZone(layout.columns.length)}
      {[...hiddenIds].map((id) => (
        <div key={id} hidden>
          {blocks[id].node}
        </div>
      ))}
    </div>
  );
}

/** Место между блоками: при перетаскивании — сюда можно бросить, в режиме настройки — тянуть высоту */
function SlotZone({
  active,
  over,
  first,
  last,
  props,
  resize,
}: {
  active: boolean;
  over: boolean;
  first?: boolean;
  last?: boolean;
  props: Record<string, unknown>;
  resize?: (e: React.PointerEvent) => void;
}) {
  if (active) {
    return <div {...props} className={`dl-slot ${over ? 'is-over' : ''} ${last ? 'is-last' : ''}`} />;
  }
  if (first || last) return null;
  return (
    <div
      className={`dl-divider ${resize ? 'is-on' : ''}`}
      onPointerDown={resize}
      role={resize ? 'separator' : undefined}
      aria-orientation="horizontal"
      title={resize ? 'Потяните, чтобы изменить высоту' : undefined}
    />
  );
}

function drag(onMove: (e: PointerEvent) => void, cursor: string) {
  document.body.style.cursor = cursor;
  document.body.style.userSelect = 'none';
  const up = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', up);
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', up);
}

export { showBlock, hideBlock };
