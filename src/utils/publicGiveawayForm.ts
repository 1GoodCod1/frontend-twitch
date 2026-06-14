/** Лимиты публичного розыгрыша (синхрон с api-twitch public-giveaway.constants). */
export const PUBLIC_GIVEAWAY_MAX_WINNERS = 2;

export function clampPublicWinnersCount(raw: number): number {
  return Math.min(PUBLIC_GIVEAWAY_MAX_WINNERS, Math.max(1, Number.isFinite(raw) ? raw : 1));
}

/** Пустое поле = без таймера (как duration в форме стримера). */
export function parsePublicDurationMin(value: string): number | undefined {
  const v = value.trim();
  if (!v) return undefined;
  const n = parseInt(v, 10);
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return n;
}

export function durationMinToSec(min: number | undefined): number {
  return min != null && min > 0 ? min * 60 : 0;
}
