import { BADGE_SORT_ORDER, BADGE_UNKNOWN_RANK } from './constants';
import type { TwitchBadge } from './types';

const orderIndex = (name: string): number => {
  const idx = BADGE_SORT_ORDER.indexOf(name.toLowerCase() as (typeof BADGE_SORT_ORDER)[number]);
  return idx === -1 ? BADGE_UNKNOWN_RANK : idx;
};

export function sortBadges(badges: TwitchBadge[]): TwitchBadge[] {
  return [...badges].sort((a, b) => {
    const ia = orderIndex(a.name);
    const ib = orderIndex(b.name);
    if (ia !== BADGE_UNKNOWN_RANK || ib !== BADGE_UNKNOWN_RANK) return ia - ib;
    return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  });
}
