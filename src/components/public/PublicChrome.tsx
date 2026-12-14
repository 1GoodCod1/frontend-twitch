import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { StrogoLogo } from '../StrogoLogo';
import { ThemeCustomizerButton } from '../ThemeCustomizer';
import { MapStrip } from '../maps/MapStrip';
import { MapArtBackdrop } from '../maps/MapArtBackdrop';
import { PublicNavAuth } from './PublicNavAuth';

/**
 * Каркас публичных страниц в HUD-стиле: фон-карта CS2, шапка-полоса, подвал.
 * Наполнение страницы собирают сами из токенов theme/publicUi.
 */

const WIDTHS = {
  md: 'max-w-3xl',
  lg: 'max-w-5xl',
  xl: 'max-w-6xl',
  wide: 'max-w-[1440px]',
  /** Профиль / длинные списки — почти вся ширина монитора */
  full: 'max-w-[min(1720px,calc(100%-2.5rem))]',
  /** Рабочие экраны (аукцион) — вся ширина окна */
  max: 'max-w-none',
} as const;

type Width = keyof typeof WIDTHS;

/** Фон публичных страниц: тот же кадр карты CS2, что и в панели стримера, чуть темнее под текст. */
export function PublicBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[var(--hud-bg-solid)]" aria-hidden>
      <MapArtBackdrop />
      <div className="absolute inset-0 bg-[rgba(var(--hud-shade-rgb),0.5)]" />
    </div>
  );
}

export function PublicPage({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`vl relative min-h-screen overflow-x-hidden ${className}`}>
      <PublicBackdrop />
      <div className="relative z-10 flex min-h-screen flex-col">{children}</div>
    </div>
  );
}

export function Container({
  children,
  width = 'lg',
  className = '',
}: {
  children: ReactNode;
  width?: Width;
  className?: string;
}) {
  return <div className={`mx-auto w-full ${WIDTHS[width]} px-5 sm:px-8 ${className}`}>{children}</div>;
}

/**
 * Шапка во всю ширину: логотип слева, справа «Фон / Цвет» значками и профиль.
 * Наверху прозрачная, при прокрутке — сплошная полоса.
 */
export function PublicNav({
  children,
  width = 'lg',
  logoSize = 'md',
}: {
  children?: ReactNode;
  width?: Width;
  logoSize?: 'sm' | 'md' | 'lg';
}) {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  // Профиль страница кладёт в children вместе со своими ссылками — профиль всегда справа отдельно
  const items = Children.toArray(children);
  const auth = items.filter((c) => isValidElement(c) && c.type === PublicNavAuth);
  const extra = items.filter((c) => !(isValidElement(c) && c.type === PublicNavAuth));

  return (
    // Во всю ширину, без «капсулы»: наверху прозрачная, при прокрутке — сплошная полоса с линией снизу
    <header
      className={`sticky top-0 z-50 w-full border-b transition-colors duration-300 ${
        scrolled || menuOpen
          ? // Без backdrop-blur: размытие поверх движущегося фона карты пересчитывалось каждый кадр и давало лаги
            'border-white/[0.06] bg-[var(--hud-bg-solid)]/95'
          : 'border-transparent bg-transparent'
      }`}
    >
      <Container width={width}>
        <div ref={menuRef} className="relative flex h-16 items-center gap-3">
          <StrogoLogo to="/" size={logoSize} tone="soft" />

          <div className="ml-auto flex min-w-0 items-center gap-2">
            {extra.length > 0 && <div className="hidden min-w-0 items-center gap-2 lg:flex">{extra}</div>}
            <div className="flex items-center gap-0.5">
              <MapStrip compact bare />
              <ThemeCustomizerButton variant="bare" />
            </div>
            <span className="h-6 w-px bg-white/[0.08]" aria-hidden />
            {auth}
            {extra.length > 0 && (
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-label={t('public.navMenu')}
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition-colors lg:hidden ${
                  menuOpen ? 'bg-kick text-[var(--stv-on-accent)]' : 'bg-[var(--hud-bg-3)] text-haze hover:text-mist'
                }`}
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.2}
                  viewBox="0 0 24 24"
                  aria-hidden
                >
                  {menuOpen ? (
                    <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
                  ) : (
                    <path strokeLinecap="round" d="M4 7h16M4 12h16M4 17h10" />
                  )}
                </svg>
              </button>
            )}
          </div>

          {menuOpen && (
            <div className="absolute inset-x-0 top-full rounded-b-2xl bg-[var(--hud-bg-solid)] p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.95)] lg:hidden">
              {extra.length > 0 && <div className="flex flex-wrap items-center gap-2 px-1.5 py-1">{extra}</div>}
            </div>
          )}
        </div>
      </Container>
    </header>
  );
}

/** Ссылка в шапке. */
export function NavLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="hud-tab hidden h-14 sm:inline-flex">
      {children}
    </Link>
  );
}

/** Номер рубрики в кружке + название секции. */
export function SectionLabel({ n, children }: { n: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="hud-step">{n}</span>
      <span className="hud-label">{children}</span>
    </div>
  );
}

/** Мягкая разделительная линия. */
export function Rule({ className = '' }: { className?: string }) {
  return <div className={`h-px w-full bg-[var(--hud-line)] ${className}`} aria-hidden />;
}

export function PublicFooter({ children, width = 'lg' }: { children: ReactNode; width?: Width }) {
  return (
    <footer className="mt-auto">
      <Container width={width}>
        <div className="flex flex-col items-center justify-between gap-4 py-8 text-center text-[13px] text-shade sm:flex-row sm:text-left">
          {children}
        </div>
      </Container>
    </footer>
  );
}
