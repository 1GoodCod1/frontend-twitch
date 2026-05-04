/** Короткая подпись для бейджа без i18n (fallback, если нет ключа в словаре). */
export function twitchBadgeAbbrev(name: string): string {
  const n = name.toLowerCase();
  if (n.length <= 5) return n.toUpperCase();
  return `${n.slice(0, 4).toUpperCase()}…`;
}
