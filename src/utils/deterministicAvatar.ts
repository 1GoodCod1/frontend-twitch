import type { CSSProperties } from 'react';

/**
 * Детерминированная плашка по нику: пастельная заливка, тёмная литера поверх.
 * Насыщенность держим низкой, чтобы список не спорил с темой «мягкого вечера».
 */
export function avatarStyle(username: string): CSSProperties {
  let h = 0;
  for (let i = 0; i < username.length; i++) h = (h * 31 + username.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  const light = 72 + ((h >>> 9) % 8);
  return { background: `hsl(${hue} 62% ${light}%)` };
}

export function initialOf(username?: string | null): string {
  const safe = typeof username === 'string' ? username.trim() : '';
  return (safe[0] ?? '?').toUpperCase();
}
