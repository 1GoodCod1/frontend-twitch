import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { avatarStyle, initialOf } from '../../utils/deterministicAvatar';

/* ─────────── Навигация по разделам: ?s=раздел&id=запись ─────────── */

export type AdminSection = 'overview' | 'streamers' | 'viewers' | 'giveaways' | 'invites' | 'audit';

export function useAdminNav() {
  const [params, setParams] = useSearchParams();
  const section = (params.get('s') as AdminSection | null) ?? 'overview';
  const id = params.get('id');
  const go = (s: AdminSection, nextId?: string | null) => {
    const next = new URLSearchParams();
    next.set('s', s);
    if (nextId) next.set('id', nextId);
    setParams(next);
  };
  return { section, id, go };
}

/* ─────────── Формат ─────────── */

export function fmtDate(v: string | Date | null | undefined, withTime = true): string {
  if (!v) return '—';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function fmtAgo(v: string | Date | null | undefined): string {
  if (!v) return '—';
  const diff = Date.now() - new Date(v).getTime();
  if (!Number.isFinite(diff)) return '—';
  const m = Math.round(diff / 60000);
  if (m < 1) return 'только что';
  if (m < 60) return `${m} мин назад`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ч назад`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} дн назад`;
  return fmtDate(v, false);
}

export const fmtNum = (n: number) => n.toLocaleString('ru-RU');

export function fmtWatch(min: number): string {
  if (min < 60) return `${min} мин`;
  const h = Math.floor(min / 60);
  return `${h} ч ${min % 60 ? `${min % 60} мин` : ''}`.trim();
}

/* ─────────── Плашки и мелочи ─────────── */

export type Tone = 'mint' | 'rose' | 'amber' | 'accent' | 'muted' | 'lilac';

const TONE: Record<Tone, string> = {
  mint: 'bg-mint/12 text-mint',
  rose: 'bg-rose/12 text-rose',
  amber: 'bg-amber-400/12 text-amber-300',
  accent: 'bg-kick-soft text-peach',
  muted: 'bg-white/[0.06] text-haze',
  lilac: 'bg-lilac/15 text-lilac',
};

export function Pill({ tone = 'muted', children, dot = false }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${TONE[tone]}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

export const GIVEAWAY_STATUS: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: 'Ожидает', tone: 'muted' },
  ACTIVE: { label: 'Идёт', tone: 'mint' },
  ENDED: { label: 'Завершён', tone: 'accent' },
  CANCELLED: { label: 'Отменён', tone: 'rose' },
};

export const WINNER_STATUS: Record<string, { label: string; tone: Tone }> = {
  WON: { label: 'Победа', tone: 'mint' },
  REROLLED: { label: 'Реролл', tone: 'amber' },
  BLOCKED: { label: 'Блок', tone: 'rose' },
};

export const REROLL_REASON: Record<string, string> = {
  COOLDOWN: 'кулдаун',
  TWINK: 'твинк',
  NO_RESPONSE: 'не ответил',
  SUSPICIOUS: 'подозрительный',
};

export function Avatar({ url, name, size = 36 }: { url?: string | null; name: string; size?: number }) {
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size };
  if (url && !broken) {
    return (
      <img
        src={url}
        alt=""
        onError={() => setBroken(true)}
        className="shrink-0 rounded-full bg-[var(--hud-bg-3)] object-cover"
        style={style}
      />
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full font-num text-xs font-bold text-dusk"
      style={{ ...style, ...avatarStyle(name), fontSize: Math.max(11, size * 0.38) }}
    >
      {initialOf(name)}
    </span>
  );
}

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return <span className={`inline-block animate-spin rounded-full border-2 border-white/10 border-t-kick ${className}`} aria-hidden />;
}

export function Loading() {
  return (
    <div className="grid place-items-center py-20">
      <Spinner className="h-7 w-7" />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-12 text-center text-[13px] text-shade">{children}</p>;
}

/* ─────────── Блоки ─────────── */

export function Panel({
  title,
  aside,
  children,
  flush = false,
}: {
  title?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  flush?: boolean;
}) {
  return (
    <section className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]">
      {(title || aside) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-3">
          {title && <h3 className="text-[15px] font-bold text-mist">{title}</h3>}
          {aside}
        </div>
      )}
      <div className={flush ? '' : 'px-5 pb-5'}>{children}</div>
    </section>
  );
}

export function StatTile({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: string }) {
  return (
    <div className="min-w-0 rounded-[16px] bg-[var(--hud-bg-solid)] px-4 py-3.5">
      <div className="truncate text-[12px] font-semibold text-shade">{label}</div>
      <div className={`mt-1 truncate font-num text-[24px] font-extrabold tabular-nums leading-tight ${tone ?? 'text-mist'}`}>{value}</div>
      {sub != null && <div className="mt-0.5 truncate text-[12px] text-haze">{sub}</div>}
    </div>
  );
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string; count?: number }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[var(--hud-field)] p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`inline-flex h-8 items-center gap-1.5 rounded-[9px] px-3 text-[13px] font-semibold transition-colors ${
            value === o.id ? 'bg-[var(--hud-bg-3)] text-mist' : 'text-haze hover:text-mist'
          }`}
        >
          {o.label}
          {o.count != null && <span className="font-num text-[11px] text-shade">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  return (
    <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
      <svg className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-shade" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="hud-input !h-10 w-full pl-10 pr-3 text-sm"
      />
    </div>
  );
}

/** Значение с задержкой — чтобы не дёргать сервер на каждую букву. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function Pager({ page, perPage, total, onPage }: { page: number; perPage: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-[var(--hud-line)] px-5 py-3 text-xs text-shade">
      <span className="font-num">
        {fmtNum((page - 1) * perPage + 1)}–{fmtNum(Math.min(total, page * perPage))} из {fmtNum(total)}
      </span>
      <div className="flex items-center gap-1.5">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className="admin-btn h-8 px-3 disabled:opacity-35">
          ←
        </button>
        <span className="px-1 font-num text-haze">
          {page} / {pages}
        </span>
        <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className="admin-btn h-8 px-3 disabled:opacity-35">
          →
        </button>
      </div>
    </div>
  );
}

export function BackButton({ onClick, children = 'Назад' }: { onClick: () => void; children?: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="admin-btn h-9 gap-1.5 px-3 text-[13px]">
      <span aria-hidden>←</span>
      {children}
    </button>
  );
}

export function KeyValue({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-4 gap-y-2 text-[13px]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-shade">{k}</dt>
          <dd className="min-w-0 break-words text-mist">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ─────────── Подтверждение опасного действия ─────────── */

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  danger = false,
  typed,
  busy = false,
  onConfirm,
  onClose,
}: {
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  /** Если задано — нужно ввести это слово (ник), чтобы кнопка стала активной */
  typed?: string;
  busy?: boolean;
  onConfirm: (typedValue: string) => void;
  onClose: () => void;
}) {
  const [value, setValue] = useState('');
  const ok = !typed || value.trim().toLowerCase() === typed.toLowerCase();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);
  return createPortal(
    <div className="hud-backdrop fixed inset-0 z-[140] flex items-center justify-center p-4" onClick={() => !busy && onClose()}>
      <form
        className="hud-modal w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (ok && !busy) onConfirm(value);
        }}
      >
        <h3 className="text-lg font-extrabold text-mist">{title}</h3>
        {body && <div className="mt-2 text-[13px] leading-relaxed text-haze">{body}</div>}
        {typed && (
          <label className="mt-4 block">
            <span className="text-[12px] font-semibold text-shade">
              Введите ник <span className="font-bold text-mist">{typed}</span> для подтверждения
            </span>
            <input
              autoFocus
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="hud-input mt-1.5 !h-10 w-full px-3 text-sm"
              autoComplete="off"
            />
          </label>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="admin-btn h-10 px-4 text-[13px]">
            Отмена
          </button>
          <button
            type="submit"
            disabled={!ok || busy}
            className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-[13px] font-bold transition-opacity disabled:opacity-40 ${
              danger ? 'bg-rose text-white' : 'bg-kick text-[var(--stv-on-accent)]'
            }`}
          >
            {busy && <Spinner className="h-3.5 w-3.5" />}
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

/** Строка-ссылка внутри таблицы/списка */
export function LinkText({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="truncate text-left font-semibold text-mist transition-colors hover:text-peach">
      {children}
    </button>
  );
}
