import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { HUB_EVENTS } from '../../utils/streamerHubEvents';
import { STREAMER_SECTIONS, sectionByPath, type StreamerSection } from './streamerSections';
import { CabinetArt } from './CabinetArt';

/**
 * «Кабинет / Раздел ▾» в «острове» шапки. Клик или Ctrl+K открывает сетку всех разделов с 3D-иконками.
 * Стрелки ←→↑↓ ходят по сетке, Enter открывает, Esc закрывает.
 */
export function SectionLauncher({ login, isAdmin }: { login: string; isAdmin: boolean }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = sectionByPath(pathname);
  const onHome = pathname === '/streamer/dashboard';
  const items = STREAMER_SECTIONS.filter((s) => (!s.adminOnly || isAdmin) && (s.id !== 'page' || login));

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    setFocus(Math.max(0, items.findIndex((s) => s.id === current?.id)));
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const go = (s: StreamerSection) => {
    setOpen(false);
    if (s.action === 'assistant') window.dispatchEvent(new Event(HUB_EVENTS.assistant));
    else if (s.href) window.open(s.href(login), '_blank', 'noopener');
    else if (s.path) navigate(s.path);
  };

  const onGridKey = (e: React.KeyboardEvent) => {
    const cols = window.innerWidth >= 640 ? 4 : 3;
    const move: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols };
    if (e.key in move) {
      e.preventDefault();
      setFocus((f) => Math.min(items.length - 1, Math.max(0, f + move[e.key])));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(items[focus]);
    }
  };

  return (
    <div ref={rootRef} className="relative min-w-0">
      <div className="flex min-w-0 items-center text-[15px]">
        <Link
          to="/streamer/dashboard"
          className={`shrink-0 rounded-full px-3 py-1.5 font-semibold transition-colors ${
            onHome ? 'text-mist' : 'text-shade hover:text-mist'
          }`}
        >
          {t('streamerHub.nav')}
        </Link>
        <span className="text-[var(--hud-line-strong)]" aria-hidden>
          /
        </span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-haspopup="dialog"
          title="Ctrl + K"
          className="flex min-w-0 items-center gap-2 rounded-full py-1 pl-2 pr-2 font-bold text-mist transition-colors hover:text-peach"
        >
          {current ? (
            <>
              <CabinetArt icon={current.icon} className="h-6 shrink-0" shadow={false} />
              <span className="truncate">{t(`streamerHub.n_${current.id}`)}</span>
            </>
          ) : (
            <span className="truncate text-haze">{t('streamerHub.sections')}</span>
          )}
          <svg className={`h-3.5 w-3.5 shrink-0 text-shade transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-label={t('streamerHub.sections')}
          tabIndex={-1}
          ref={(el) => el?.focus()}
          onKeyDown={onGridKey}
          className="vl-rise fixed left-1/2 top-[76px] z-[120] w-[min(94vw,560px)] -translate-x-1/2 rounded-[1.25rem] border border-[var(--hud-line)] bg-[var(--hud-bg-solid)] p-3 shadow-[0_40px_80px_-24px_rgba(0,0,0,0.9)] outline-none"
        >
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {items.map((s, i) => {
              const active = current?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => go(s)}
                  onMouseEnter={() => setFocus(i)}
                  className={`group relative flex flex-col items-center gap-1.5 rounded-[0.9rem] px-2 pb-2.5 pt-3 text-[12px] font-bold transition-colors ${
                    active
                      ? 'bg-kick/15 text-mist ring-1 ring-[var(--color-kick)]'
                      : focus === i
                        ? 'bg-[var(--hud-bg-3)] text-mist'
                        : 'text-haze'
                  }`}
                >
                  <span className="grid h-12 w-14 place-items-center transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-110">
                    <CabinetArt icon={s.icon} className={s.id === 'skins' ? 'h-6' : 'h-12'} />
                  </span>
                  <span className="truncate">{t(`streamerHub.n_${s.id}`)}</span>
                  {(s.href || s.action) && (
                    <span className="absolute right-2 top-2 text-[10px] text-shade" aria-hidden>
                      {s.href ? '↗' : '•'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
