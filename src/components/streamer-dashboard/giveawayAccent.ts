/**
 * Цвет-акцент для розыгрыша. Стабильно вычисляется из giveawayId, чтобы при
 * двух одновременных розыгрышах стример визуально не путал карточки и
 * соответствующие модалки победителей (одинаковые цвета у пары карточка ↔ модалка).
 */

export type GiveawayAccent = {
  /** Tailwind-классы для рамки карточки и аутлайнов модалки. */
  border: string;
  /** Лёгкий бэкграунд-tint для шапок/полос. */
  bgSoft: string;
  /** Цвет акцентного текста (заголовок, прогрессбар-заполнитель). */
  text: string;
  /** Класс для прогресс-бара (заполненная часть). */
  progressFill: string;
  /** Hex-цвет для inline-стилей (если нужен ring/shadow). */
  hex: string;
  /** Имя для отладки и aria-label. */
  name: string;
};

const PALETTE: readonly GiveawayAccent[] = [
  {
    name: 'emerald',
    border: 'border-emerald-500/40',
    bgSoft: 'bg-emerald-500/10',
    text: 'text-emerald-300',
    progressFill: 'bg-emerald-500',
    hex: '#10b981',
  },
  {
    name: 'violet',
    border: 'border-violet-500/40',
    bgSoft: 'bg-violet-500/10',
    text: 'text-violet-300',
    progressFill: 'bg-violet-500',
    hex: '#8b5cf6',
  },
  {
    name: 'amber',
    border: 'border-amber-500/40',
    bgSoft: 'bg-amber-500/10',
    text: 'text-amber-300',
    progressFill: 'bg-amber-500',
    hex: '#f59e0b',
  },
  {
    name: 'sky',
    border: 'border-sky-500/40',
    bgSoft: 'bg-sky-500/10',
    text: 'text-sky-300',
    progressFill: 'bg-sky-500',
    hex: '#0ea5e9',
  },
  {
    name: 'rose',
    border: 'border-rose-500/40',
    bgSoft: 'bg-rose-500/10',
    text: 'text-rose-300',
    progressFill: 'bg-rose-500',
    hex: '#f43f5e',
  },
] as const;

/** djb2-hash — детерминированный, без коллизий важных для распределения по 5 цветам. */
function hash(str: string): number {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = (h * 33) ^ str.charCodeAt(i);
  }
  return h >>> 0;
}

export function getGiveawayAccent(giveawayId: string | undefined): GiveawayAccent {
  if (!giveawayId) return PALETTE[0];
  return PALETTE[hash(giveawayId) % PALETTE.length];
}
