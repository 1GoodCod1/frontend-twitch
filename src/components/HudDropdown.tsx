import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { hudSound } from '../utils/hudSound';

/**
 * Выпадающее меню шапки. Меню рисуется в body (шапка обрезает переполнение),
 * закрывается по клику мимо, Esc и при переходе на другую страницу.
 */
export function HudDropdown({
  label,
  buttonClassName,
  buttonContent,
  active = false,
  align = 'left',
  width = 248,
  children,
}: {
  label: string;
  buttonClassName: string;
  buttonContent: ReactNode;
  /** Текущая страница внутри меню — кнопка подсвечивается как активная вкладка */
  active?: boolean;
  align?: 'left' | 'right';
  width?: number;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left?: number; right?: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      setPos(
        align === 'right'
          ? { top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right) }
          : { top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)) },
      );
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open, align, width]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!btnRef.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        data-open={open ? 'true' : 'false'}
        onClick={() => {
          hudSound.click();
          setOpen((v) => !v);
        }}
        className={buttonClassName}
      >
        {buttonContent}
        <svg className={`hud-caret ${open ? 'is-open' : ''}`} viewBox="0 0 12 12" fill="currentColor" aria-hidden>
          <path d="M2 4h8L6 9z" />
        </svg>
      </button>
      {open &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            className="hud-menu"
            style={{ top: pos.top, left: pos.left, right: pos.right, width }}
          >
            {children(close)}
          </div>,
          document.body,
        )}
    </>
  );
}
