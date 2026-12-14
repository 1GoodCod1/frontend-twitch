import { useEffect, useRef, useState } from 'react';
import { hudSound } from '../../utils/hudSound';

/** Компактный выпадающий список единиц в HUD-стиле (вместо системного select). */
export function UnitSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);
  const current = options.find((o) => o.id === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span ref={rootRef} className="relative inline-flex">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={(e) => {
          e.preventDefault();
          setOpen((v) => !v);
          hudSound.click();
        }}
        className={`flex h-9 w-[4.5rem] items-center justify-between gap-1 rounded-[10px] border bg-[var(--hud-bg-solid)] px-2.5 text-[12px] font-semibold text-mist transition-colors ${
          open ? 'border-[var(--color-kick)]' : 'border-transparent hover:border-[var(--hud-line-strong)]'
        }`}
      >
        {current.label}
        <svg className={`h-2.5 w-2.5 text-shade transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 10 10" fill="currentColor" aria-hidden>
          <path d="M1 3h8L5 8z" />
        </svg>
      </button>
      {open && (
        <span
          role="listbox"
          className="hud-in absolute right-0 top-full z-30 mt-1 flex min-w-full flex-col rounded-xl bg-[var(--color-raised)] p-1 shadow-[0_14px_30px_-10px_rgba(0,0,0,0.8)]"
        >
          {options.map((o) => {
            const active = o.id === value;
            return (
              <button
                key={o.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={(e) => {
                  e.preventDefault();
                  onChange(o.id);
                  setOpen(false);
                  hudSound.click();
                }}
                className={`flex h-8 items-center justify-between gap-3 whitespace-nowrap rounded-lg px-2.5 text-left text-[12px] font-semibold transition-colors hover:bg-[var(--hud-bg-3)] ${
                  active ? 'text-peach' : 'text-haze hover:text-mist'
                }`}
              >
                {o.label}
                {active && <span aria-hidden>✓</span>}
              </button>
            );
          })}
        </span>
      )}
    </span>
  );
}
