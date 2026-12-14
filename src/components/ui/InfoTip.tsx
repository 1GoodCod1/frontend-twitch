import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const WIDTH = 288;
const GAP = 8;
const EDGE = 8;

/**
 * Кружок «?» с подсказкой: что делает настройка, простыми словами.
 * Открывается при наведении (мышь) и по нажатию (телефон), закрывается по Esc и клику мимо.
 * Подсказка рисуется в body, чтобы её не обрезали панели с overflow.
 */
export function InfoTip({ title, children, label }: { title: string; children: ReactNode; label?: string }) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; above: boolean } | null>(null);
  const hideTimer = useRef<number | null>(null);

  const place = useCallback(() => {
    const btn = btnRef.current;
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    const tipH = tipRef.current?.offsetHeight ?? 160;
    const left = Math.min(window.innerWidth - WIDTH - EDGE, Math.max(EDGE, r.left + r.width / 2 - WIDTH / 2));
    const below = r.bottom + GAP;
    const above = below + tipH > window.innerHeight - EDGE && r.top - GAP - tipH > EDGE;
    setPos({ top: above ? r.top - GAP - tipH : below, left, above });
  }, []);

  useLayoutEffect(() => {
    if (open) place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || tipRef.current?.contains(t)) return;
      setOpen(false);
      setPinned(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setPinned(false);
      }
    };
    const onMove = () => place();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open, place]);

  const show = () => {
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    setOpen(true);
  };
  const hideSoon = () => {
    if (pinned) return;
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setOpen(false), 120);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        aria-label={label ?? `Что такое «${title}»?`}
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          // Нажатие закрепляет подсказку (на телефоне наведения нет); второе нажатие закрывает
          if (open && pinned) {
            setOpen(false);
            setPinned(false);
          } else {
            setOpen(true);
            setPinned(true);
          }
        }}
        onMouseEnter={show}
        onMouseLeave={hideSoon}
        onFocus={show}
        onBlur={hideSoon}
        className={`inline-grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full text-[11px] font-bold leading-none transition-colors ${
          open ? 'bg-kick text-[var(--stv-on-accent)]' : 'bg-white/[0.09] text-haze hover:bg-white/[0.16] hover:text-mist'
        }`}
      >
        ?
      </button>
      {open &&
        createPortal(
          <div
            ref={tipRef}
            role="tooltip"
            onMouseEnter={show}
            onMouseLeave={hideSoon}
            className="fixed z-[1000] rounded-2xl bg-[var(--hud-bg-solid)] p-3.5 font-sans text-left shadow-[0_24px_60px_-18px_rgba(0,0,0,0.95)] ring-1 ring-white/[0.06]"
            style={{
              width: WIDTH,
              top: pos?.top ?? -9999,
              left: pos?.left ?? -9999,
              animation: 'infotip-in .14s ease-out',
            }}
          >
            <style>{'@keyframes infotip-in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){[role=tooltip]{animation:none!important}}'}</style>
            <div className="text-[13px] font-bold text-mist">{title}</div>
            <div className="mt-1.5 text-xs leading-relaxed text-haze">{children}</div>
          </div>,
          document.body,
        )}
    </>
  );
}
