import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { VibeLootLogo } from '../VibeLootLogo';

/**
 * Каркас публичных страниц: шапка-пилюля, подвал.
 * Наполнение страницы собирают сами из токенов theme/publicUi.
 */

const WIDTHS = {
  md: 'max-w-3xl',
  lg: 'max-w-5xl',
  xl: 'max-w-6xl',
  wide: 'max-w-[1440px]',
  /** Профиль / длинные списки — почти вся ширина монитора */
  full: 'max-w-[min(1720px,calc(100%-2.5rem))]',
} as const;

type Width = keyof typeof WIDTHS;

/** Общий фон всех страниц — всегда ЗА контентом (z-0, pointer-events-none). */
export function PublicBackdrop() {
  return <div className="vl-sheet pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden />;
}

export function PublicPage({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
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

/** Шапка: логотип слева, действия справа, снизу мягкая грань. */
export function PublicNav({
  children,
  width = 'lg',
  logoSize = 'md',
}: {
  children?: ReactNode;
  width?: Width;
  logoSize?: 'sm' | 'md' | 'lg';
}) {
  return (
    <header className="sticky top-0 z-50 border-b border-mist/[0.06] bg-dusk">
      <Container width={width}>
        <div className="flex h-[70px] items-center justify-between gap-4">
          <VibeLootLogo to="/" size={logoSize} tone="soft" />
          <div className="flex items-center gap-3 sm:gap-5">{children}</div>
        </div>
      </Container>
    </header>
  );
}

/** Ссылка в шапке. */
export function NavLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="hidden rounded-full px-3 py-1.5 text-sm text-haze transition-colors hover:bg-mist/[0.05] hover:text-mist sm:inline-block"
    >
      {children}
    </Link>
  );
}

/** Номер рубрики в кружке + название секции. */
export function SectionLabel({ n, children }: { n: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-7 w-7 place-items-center rounded-full bg-peach/15 font-num text-[11px] text-peach">
        {n}
      </span>
      <span className="font-num text-[11px] uppercase tracking-[0.2em] text-shade">{children}</span>
    </div>
  );
}

/** Мягкая разделительная линия. */
export function Rule({ className = '' }: { className?: string }) {
  return <div className={`h-px w-full bg-mist/[0.07] ${className}`} aria-hidden />;
}

export function PublicFooter({
  children,
  width = 'lg',
}: {
  children: ReactNode;
  width?: Width;
}) {
  return (
    <footer className="mt-auto">
      <Container width={width}>
        <Rule />
        <div className="flex flex-col items-center justify-between gap-4 py-8 text-center text-[13px] text-shade sm:flex-row sm:text-left">
          {children}
        </div>
      </Container>
    </footer>
  );
}
