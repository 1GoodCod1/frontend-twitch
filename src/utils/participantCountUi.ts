/** Отображение числа участников: группировка (10 000) и размер шрифта под длину, без поломки вёрстки. */

export function formatParticipantCount(n: number, locale: 'en' | 'ru' = 'en'): string {
  if (!Number.isFinite(n)) return '0';
  const v = Math.max(0, Math.floor(n));
  try {
    return new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US').format(v);
  } catch {
    return String(v);
  }
}

/**
 * Меньше шрифт при большом количестве цифр.
 * Размер через clamp(...cqi): внутри @container узкий блок (зум/масштаб, узкая колонка) не ломает вёрстку.
 */
export function participantCountNumberClass(n: number): string {
  const digits = String(Math.max(0, Math.floor(Math.abs(Number.isFinite(n) ? n : 0)))).length;
  const base = 'block min-w-0 max-w-full font-bold tabular-nums leading-none text-emerald-100';
  if (digits >= 10) return `${base} text-[length:clamp(0.7rem,0.35rem+2.1cqi,1rem)] tracking-tight`;
  if (digits >= 7) return `${base} text-[length:clamp(0.8rem,0.38rem+2.5cqi,1.125rem)]`;
  if (digits >= 5) return `${base} text-[length:clamp(0.9rem,0.42rem+2.8cqi,1.25rem)]`;
  return `${base} text-[length:clamp(1rem,0.45rem+3.2cqi,1.5rem)]`;
}

/** Для светлого текста в шапке чата (не изумрудный). */
export function participantCountNumberClassChat(n: number): string {
  const digits = String(Math.max(0, Math.floor(Math.abs(Number.isFinite(n) ? n : 0)))).length;
  const base = 'block min-w-0 max-w-full font-bold tabular-nums leading-none text-white';
  if (digits >= 10) return `${base} text-[length:clamp(0.7rem,0.35rem+2.1cqi,1rem)] tracking-tight`;
  if (digits >= 7) return `${base} text-[length:clamp(0.8rem,0.38rem+2.5cqi,1.125rem)]`;
  if (digits >= 5) return `${base} text-[length:clamp(0.9rem,0.42rem+2.8cqi,1.25rem)]`;
  return `${base} text-[length:clamp(1rem,0.45rem+3.2cqi,1.5rem)]`;
}
