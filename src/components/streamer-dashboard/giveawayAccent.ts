/**
 * Цвет-акцент для розыгрыша. Стабильно вычисляется из giveawayId, чтобы при
 * двух одновременных розыгрышах стример визуально не путал карточки и
 * соответствующие модалки победителей (одинаковые цвета у пары карточка ↔ модалка).
 */

export type GiveawayAccent = {
  border: string;
  bgSoft: string;
  text: string;
  progressFill: string;
  hex: string;
  name: string;
};

const PALETTE: readonly GiveawayAccent[] = [
  {
    name: 'kick',
    border: 'border-peach/40',
    bgSoft: 'bg-kick-soft',
    text: 'text-peach',
    progressFill: 'bg-peach',
    hex: '#53fc18',
  },
  {
    name: 'kick-hover',
    border: 'border-mint/40',
    bgSoft: 'bg-kick-soft',
    text: 'text-mint',
    progressFill: 'bg-mint',
    hex: '#45e010',
  },
  {
    name: 'kick-bright',
    border: 'border-lilac/40',
    bgSoft: 'bg-kick-soft',
    text: 'text-lilac',
    progressFill: 'bg-lilac',
    hex: '#6fd64a',
  },
  {
    name: 'ink-muted',
    border: 'border-haze/40',
    bgSoft: 'bg-veil/80',
    text: 'text-haze',
    progressFill: 'bg-haze',
    hex: '#9494a0',
  },
  {
    name: 'danger',
    border: 'border-rose/40',
    bgSoft: 'bg-rose/10',
    text: 'text-rose',
    progressFill: 'bg-rose',
    hex: '#ef6b6b',
  },
] as const;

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
