import type { CSSProperties } from 'react';

/** Детерминированный градиент-аватар по нику (даёт «живой» список вместо голого текста). */
export function avatarStyle(username: string): CSSProperties {
  let h = 0;
  for (let i = 0; i < username.length; i++) h = (h * 31 + username.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return { background: `linear-gradient(135deg, hsl(${hue} 65% 56%), hsl(${(hue + 42) % 360} 70% 42%))` };
}

export function initialOf(username: string): string {
  return (username.trim()[0] ?? '?').toUpperCase();
}
