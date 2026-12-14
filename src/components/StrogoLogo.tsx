import { Link } from 'react-router-dom';

/**
 * Знак сайта — 3D-имп (1MP → imp), Microsoft Fluent Emoji «Smiling face with horns», MIT
 * (public/art/LICENSE-fluent-emoji.txt) — тот же набор, что картинки на главной.
 * Копии знака: public/art/smiling_face_with_horns_3d.png (логотип), public/favicon.png,
 * frontend-admin/public/favicon.png — при смене логотипа менять все три.
 */
export const LOGO_SRC = '/art/smiling_face_with_horns_3d.png';

const MARK_SIZES = { sm: 'h-9 w-9', md: 'h-10 w-10', lg: 'h-12 w-12' } as const;

export type LogoTone = 'violet' | 'soft';

type Size = keyof typeof MARK_SIZES;

export interface StrogoLogoProps {
  className?: string;
  /** Оставлено для совместимости: логотип теперь только знак, без надписи */
  showText?: boolean;
  size?: Size;
  /** Если задан — обёртка Link (react-router) */
  to?: string;
  tone?: LogoTone;
}

function LogoMark({ size }: { size: Size }) {
  return (
    <img
      src={LOGO_SRC}
      alt=""
      draggable={false}
      className={`${MARK_SIZES[size]} shrink-0 select-none object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.55)] transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover/logo:-rotate-8 group-hover/logo:scale-110`}
    />
  );
}

export function StrogoLogo({ className = '', size = 'md', to }: StrogoLogoProps) {
  const wrapClass = `group/logo inline-flex items-center leading-none ${className}`;

  if (to) {
    return (
      <Link to={to} className={`${wrapClass} outline-none`} aria-label="1mpstudio">
        <LogoMark size={size} />
      </Link>
    );
  }

  return (
    <span className={wrapClass} role="img" aria-label="1mpstudio">
      <LogoMark size={size} />
    </span>
  );
}
