import { sectionIcon } from './streamerSections';

/** Картинки без мятных деталей (маски .tint.webp нет) — их не перекрашиваем */
const NO_TINT = new Set(['admin-computer', 'blacklist-shield']);

/**
 * Картинка раздела кабинета, мятные детали которой перекрашены в акцент темы.
 * Поверх картинки — слой var(--color-kick) по маске <icon>.tint.webp в режиме «color»:
 * берёт оттенок акцента, а яркость (блики, свечение) — с картинки. Золото и чёрный не трогает.
 * Высоту задаёт className (h-…), ширина — по пропорциям картинки.
 * Картинки и маски собирает art-src/build-cabinet.cjs из оригиналов art-src/cabinet-png.
 */
export function CabinetArt({ icon, className = 'h-12', shadow = true }: { icon: string; className?: string; shadow?: boolean }) {
  const tint = `url(/art/cabinet/${icon}.tint.webp)`;
  return (
    <span className={`relative isolate inline-block ${className}`}>
      <img
        src={sectionIcon(icon)}
        alt=""
        loading="lazy"
        draggable={false}
        className={`block h-full w-auto max-w-none select-none ${shadow ? 'drop-shadow-[0_24px_30px_rgba(0,0,0,0.6)]' : ''}`}
      />
      {!NO_TINT.has(icon) && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background: 'var(--color-kick)',
            mixBlendMode: 'color',
            maskImage: tint,
            WebkitMaskImage: tint,
            maskSize: '100% 100%',
            WebkitMaskSize: '100% 100%',
          }}
        />
      )}
    </span>
  );
}
