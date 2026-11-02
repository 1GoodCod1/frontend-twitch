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
  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-canvas" aria-hidden>
      <svg
        className="h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 1920 1080"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* 1. Базовая архитектурная координатная сетка и диагонали */}
        <g stroke="rgba(214,222,234,0.028)" strokeWidth="1" shapeRendering="crispEdges">
          <path d="M0 136H1920M0 360H1920M0 540H1920M0 720H1920M0 944H1920" />
          <path d="M180 0V1080M520 0V1080M960 0V1080M1400 0V1080M1740 0V1080" />
        </g>
        <g stroke="rgba(214,222,234,0.025)" strokeWidth="0.9">
          <path d="M0 420L420 0M1500 0L1920 420M0 660L420 1080M1500 1080L1920 660" />
          <path d="M340 0L1420 1080M1580 0L500 1080" />
        </g>

        {/* 2. Пунктирные связующие траектории */}
        <g stroke="rgba(214,222,234,0.048)" strokeWidth="0.9" strokeDasharray="4 6">
          <path d="M580 120L740 280H1180L1280 180" />
          <path d="M620 770L760 630H1140L1220 710" />
          <path d="M390 430L520 300H840L900 360" />
          <path d="M1500 440L1360 580H1060L1000 520" />
          <path d="M250 310L360 420V660L240 780" />
          <path d="M1660 340L1550 450V650L1670 770" />
        </g>

        {/* 3. Скошенные геометрические контуры (октагоны и технические рамки) */}
        <g stroke="rgba(214,222,234,0.05)" strokeWidth="0.9">
          <path d="M84 246L108 222H228L252 246V314L228 338H108L84 314Z" />
          <path d="M1668 676L1692 652H1812L1836 676V744L1812 768H1692L1668 744Z" />
          <path d="M1668 246L1692 222H1812L1836 246V304L1812 328H1692L1668 304Z" />
          <path d="M84 676L108 652H228L252 676V734L228 758H108L84 734Z" />
          <path d="M890 96L910 76H1010L1030 96V136L1010 156H910L890 136Z" />
          <path d="M890 944L910 924H1010L1030 944V984L1010 1004H910L890 984Z" />
        </g>

        {/* 4. Основные маршрутные линии со скосом 45° и параллельные шины */}
        <g stroke="rgba(214,222,234,0.07)" strokeWidth="1">
          <path d="M0 190H210L280 120H580L630 170H860" />
          <path d="M0 202H215L285 132H575" />
          <path d="M180 0V90L250 160V310L190 370H50" />

          <path d="M1920 210H1680L1600 130H1280L1220 190H1020" />
          <path d="M1920 222H1675L1595 142H1285" />
          <path d="M1740 0V100L1660 180V340L1720 400H1870" />

          <path d="M0 490H120L180 430H390L450 490H640" />
          <path d="M0 502H125L185 442H385" />
          <path d="M1920 510H1780L1710 440H1500L1430 510H1260" />
          <path d="M1920 522H1775L1705 452H1505" />

          <path d="M0 850H240L320 770H620L680 830H910" />
          <path d="M0 862H245L325 782H615" />
          <path d="M260 1080V960L340 880H520L580 940V1080" />

          <path d="M1920 830H1650L1560 920H1220L1150 850H960" />
          <path d="M1920 818H1645L1555 908H1225" />
          <path d="M1640 1080V950L1570 880H1380L1310 950V1080" />
        </g>

        {/* 5. Строгие векторные акценты (#3b82f6 без градиентов) */}
        <g stroke="rgba(59,130,246,0.22)" strokeWidth="1.1">
          <path d="M210 190L280 120H390" />
          <path d="M1680 210L1600 130H1470" />
          <path d="M240 850L320 770H440" />
          <path d="M1650 830L1560 920H1430" />
          <path d="M120 490L180 430H270" />
          <path d="M1780 510L1710 440H1610" />
          <path d="M44 104V76H72M1876 104V76H1848M44 976V1004H72M1876 976V1004H1848" />
        </g>

        {/* 6. Калибровочные микро-шкалы и перекрестия (+) */}
        <g stroke="rgba(236,241,248,0.13)" strokeWidth="1" shapeRendering="crispEdges">
          <path d="M175 136H185M180 131V141" />
          <path d="M515 136H525M520 131V141" />
          <path d="M955 136H965M960 131V141" />
          <path d="M1395 136H1405M1400 131V141" />
          <path d="M1735 136H1745M1740 131V141" />

          <path d="M515 360H525M520 355V365" />
          <path d="M1395 360H1405M1400 355V365" />
          <path d="M955 540H965M960 535V545" />
          <path d="M515 720H525M520 715V725" />
          <path d="M1395 720H1405M1400 715V725" />

          <path d="M175 944H185M180 939V949" />
          <path d="M515 944H525M520 939V949" />
          <path d="M955 944H965M960 939V949" />
          <path d="M1395 944H1405M1400 939V949" />
          <path d="M1735 944H1745M1740 939V949" />

          <path d="M176 460H184M176 472H184M176 484H184M176 496H184M176 508H184" />
          <path d="M1736 572H1744M1736 584H1744M1736 596H1744M1736 608H1744M1736 620H1744" />
          <path d="M680 132V140M692 132V140M704 132V140M716 132V140M728 132V140" />
          <path d="M1192 940V948M1204 940V948M1216 940V948M1228 940V948M1240 940V948" />
        </g>

        {/* 7. Полые узловые кольца на изломах линий */}
        <g fill="#14161c" stroke="rgba(236,241,248,0.22)" strokeWidth="1.2">
          <circle cx="210" cy="190" r="3" />
          <circle cx="280" cy="120" r="3" />
          <circle cx="580" cy="120" r="3" />
          <circle cx="630" cy="170" r="2.8" />
          <circle cx="860" cy="170" r="2.8" />
          <circle cx="250" cy="160" r="2.8" />
          <circle cx="250" cy="310" r="2.8" />

          <circle cx="1680" cy="210" r="3" />
          <circle cx="1600" cy="130" r="3" />
          <circle cx="1280" cy="130" r="3" />
          <circle cx="1220" cy="190" r="2.8" />
          <circle cx="1020" cy="190" r="2.8" />
          <circle cx="1660" cy="180" r="2.8" />
          <circle cx="1660" cy="340" r="2.8" />

          <circle cx="180" cy="430" r="2.8" />
          <circle cx="390" cy="430" r="3" />
          <circle cx="450" cy="490" r="2.8" />
          <circle cx="640" cy="490" r="2.8" />

          <circle cx="1710" cy="440" r="2.8" />
          <circle cx="1500" cy="440" r="3" />
          <circle cx="1430" cy="510" r="2.8" />
          <circle cx="1260" cy="510" r="2.8" />

          <circle cx="240" cy="850" r="3" />
          <circle cx="320" cy="770" r="3" />
          <circle cx="620" cy="770" r="3" />
          <circle cx="680" cy="830" r="2.8" />
          <circle cx="910" cy="830" r="2.8" />
          <circle cx="340" cy="880" r="2.8" />
          <circle cx="520" cy="880" r="2.8" />

          <circle cx="1650" cy="830" r="3" />
          <circle cx="1560" cy="920" r="3" />
          <circle cx="1220" cy="920" r="3" />
          <circle cx="1150" cy="850" r="2.8" />
          <circle cx="960" cy="850" r="2.8" />
          <circle cx="1570" cy="880" r="2.8" />
          <circle cx="1380" cy="880" r="2.8" />
        </g>

        {/* 8. Акцентные ромбовидные коннекторы */}
        <g fill="#14161c" stroke="rgba(59,130,246,0.42)" strokeWidth="1.2">
          <rect x="277.5" y="117.5" width="5" height="5" transform="rotate(45 280 120)" />
          <rect x="1597.5" y="127.5" width="5" height="5" transform="rotate(45 1600 130)" />
          <rect x="317.5" y="767.5" width="5" height="5" transform="rotate(45 320 770)" />
          <rect x="1557.5" y="917.5" width="5" height="5" transform="rotate(45 1560 920)" />
          <rect x="737.5" y="277.5" width="5" height="5" transform="rotate(45 740 280)" />
          <rect x="1177.5" y="277.5" width="5" height="5" transform="rotate(45 1180 280)" />
          <rect x="757.5" y="627.5" width="5" height="5" transform="rotate(45 760 630)" />
          <rect x="1137.5" y="627.5" width="5" height="5" transform="rotate(45 1140 630)" />
        </g>
      </svg>
    </div>
  );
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
    <header className="vl-topline sticky top-0 z-50 border-b border-mist/[0.06] bg-dusk/85 backdrop-blur-md">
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
