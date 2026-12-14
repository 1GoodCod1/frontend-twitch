import type { ReactNode } from 'react';
import { hideBlock, showBlock, type BlockId, type DashLayout } from './DashboardLayout';
import { CARD_PARTS, PICK_METHODS, canHidePick, type DashView } from './dashView';
import { hudSound } from '../../utils/hudSound';

const EyeIcon = ({ off }: { off: boolean }) =>
  off ? (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 12 5c5 0 9 4.5 10 7-.4 1-1.2 2.3-2.4 3.5M6.2 6.2C4.2 7.6 2.7 9.7 2 12c1 2.5 5 7 10 7 1.7 0 3.3-.5 4.7-1.3" />
    </svg>
  ) : (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );

/** Переключатель «видно / скрыто» в виде строки */
function Row({
  label,
  hint,
  on,
  disabled,
  onClick,
}: {
  label: string;
  hint?: string;
  on: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      title={disabled ? 'Хотя бы один должен остаться' : hint}
      onClick={() => {
        hudSound.click();
        onClick();
      }}
      className={`flex w-full min-w-0 items-center gap-2.5 rounded-xl px-3 py-2 text-left transition-colors disabled:cursor-not-allowed ${
        on ? 'bg-[var(--hud-bg-3)] text-mist hover:bg-white/[0.09]' : 'bg-transparent text-shade hover:bg-white/[0.04] hover:text-haze'
      }`}
    >
      <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg ${on ? 'bg-kick-soft text-peach' : 'bg-[var(--hud-bg-3)]'}`}>
        <EyeIcon off={!on} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[13px] font-semibold ${on ? '' : 'line-through decoration-white/20'}`}>{label}</span>
        {hint && <span className="block truncate text-[11px] text-shade">{hint}</span>}
      </span>
    </button>
  );
}

function Group({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="mb-1 flex items-center gap-2 px-1">
        <span className="text-[12px] font-bold text-haze">{title}</span>
        {aside && <span className="ml-auto">{aside}</span>}
      </div>
      {children}
    </div>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="grid gap-1 rounded-xl bg-[var(--hud-bg-3)] p-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => {
            hudSound.click();
            onChange(o.id);
          }}
          className={`h-8 min-w-0 truncate rounded-lg px-2 text-[12px] font-semibold transition-colors ${
            value === o.id ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:text-mist'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Панель «Что показывать»: блоки целиком, части карточки розыгрыша, способы выбора победителя,
 * размер карточки и как стоят два розыгрыша. Всё возвращается кнопкой «Сбросить всё».
 */
export function DashViewPanel({
  layout,
  setLayout,
  titles,
  view,
  toggle,
  setCompact,
  setPair,
  canDrag,
}: {
  layout: DashLayout;
  setLayout: (next: (prev: DashLayout) => DashLayout) => void;
  titles: Record<BlockId, string>;
  view: DashView;
  toggle: (key: string) => void;
  setCompact: (v: boolean) => void;
  setPair: (v: DashView['pair']) => void;
  canDrag: boolean;
}) {
  const hidden = new Set(layout.hidden.map((h) => h.id));
  const order: BlockId[] = [
    ...layout.columns.flatMap((c) => c.blocks.map((b) => b.id)),
    ...layout.hidden.map((h) => h.id),
  ];
  const visibleCount = order.filter((id) => !hidden.has(id)).length;
  const b2Hidden = hidden.has('giveaway2');

  return (
    <div className="grid gap-4 rounded-[16px] bg-[var(--hud-bg-solid)] p-4 ring-1 ring-white/[0.06] md:grid-cols-2 xl:grid-cols-4">
      <Group title="Блоки панели">
        {order.map((id) => {
          const on = !hidden.has(id);
          return (
            <Row
              key={id}
              label={titles[id]}
              hint={id === 'giveaway2' ? (on ? 'Свой блок — ставьте куда угодно' : 'Будет под первым розыгрышем') : undefined}
              on={on}
              disabled={on && visibleCount <= 1}
              onClick={() => setLayout((prev) => (on ? hideBlock(prev, id) : showBlock(prev, id)))}
            />
          );
        })}
        {canDrag && (
          <p className="mt-1 px-1 text-[11px] leading-snug text-shade">
            Закройте этот список — и перетаскивайте блоки за шапку, тяните границы между ними.
          </p>
        )}
      </Group>

      <Group title="Карточка розыгрыша">
        {CARD_PARTS.map((p) => (
          <Row key={p.id} label={p.label} hint={p.hint} on={!view.hidden.includes(`card:${p.id}`)} onClick={() => toggle(`card:${p.id}`)} />
        ))}
      </Group>

      <Group title="Способы выбора победителя">
        {PICK_METHODS.map((m) => {
          const on = !view.hidden.includes(`pick:${m.id}`);
          return (
            <Row
              key={m.id}
              label={m.label}
              on={on}
              disabled={on && !canHidePick(view, m.id)}
              onClick={() => toggle(`pick:${m.id}`)}
            />
          );
        })}
        <p className="mt-1 px-1 text-[11px] leading-snug text-shade">
          Оставите один — кнопка «Выбрать» будет сразу запускать его.
        </p>
      </Group>

      <div className="flex min-w-0 flex-col gap-4">
        <Group title="Размер карточки">
          <Seg
            value={view.compact ? 'compact' : 'normal'}
            onChange={(v) => setCompact(v === 'compact')}
            options={[
              { id: 'normal', label: 'Обычный' },
              { id: 'compact', label: 'Компактный' },
            ]}
          />
        </Group>
        <Group title="Второй розыгрыш (B)">
          <Seg
            value={b2Hidden ? 'inside' : 'own'}
            onChange={(v) => setLayout((prev) => (v === 'own' ? showBlock(prev, 'giveaway2') : hideBlock(prev, 'giveaway2')))}
            options={[
              { id: 'own', label: 'Свой блок' },
              { id: 'inside', label: 'Вместе с A' },
            ]}
          />
          {b2Hidden && (
            <div className="mt-1.5">
              <Seg
                value={view.pair}
                onChange={setPair}
                options={[
                  { id: 'stack', label: 'Друг под другом' },
                  { id: 'side', label: 'Рядом' },
                ]}
              />
            </div>
          )}
          <p className="mt-1 px-1 text-[11px] leading-snug text-shade">
            {b2Hidden
              ? 'Оба розыгрыша в одном блоке. «Рядом» — если хватает ширины.'
              : 'B — отдельный блок: перетащите его в любую колонку, например рядом с чатом.'}
          </p>
        </Group>
      </div>
    </div>
  );
}
