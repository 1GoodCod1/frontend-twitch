/** «1 лот / 2 лота / 5 лотов» (и lot/lots по-английски) */
export function lotsWord(n: number, lang?: string): string {
  if (lang && !lang.startsWith('ru')) return n === 1 ? 'lot' : 'lots';
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return 'лотов';
  if (b === 1) return 'лот';
  if (b >= 2 && b <= 4) return 'лота';
  return 'лотов';
}
