import type { ActivePublicGiveaway, EntryMode } from '../types/public-giveaway';
import { clampPublicWinnersCount } from './publicGiveawayForm';

export const PUBG_STORAGE_KEY = 'pubg-active';
export const PUBG_FORM_KEY = 'pubg-form';
export const PUBG_DRAW_STYLE_KEY = 'pubg-draw-style';

/** Как показать уже выбранного сервером победителя. На сам выбор не влияет. */
export type PublicDrawStyle = 'countdown' | 'grid' | 'plinko' | 'case' | 'ticket' | 'lotto';

const DRAW_STYLES: readonly PublicDrawStyle[] = ['countdown', 'grid', 'plinko', 'case', 'ticket', 'lotto'];

export function loadDrawStyle(): PublicDrawStyle {
  try {
    const s = localStorage.getItem(PUBG_DRAW_STYLE_KEY);
    if (s && (DRAW_STYLES as readonly string[]).includes(s)) return s as PublicDrawStyle;
    return 'countdown';
  } catch {
    return 'countdown';
  }
}

export function persistDrawStyle(style: PublicDrawStyle): void {
  try {
    localStorage.setItem(PUBG_DRAW_STYLE_KEY, style);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent<PublicDrawStyle>('pubg-draw-style', { detail: style }));
}

export interface PublicGiveawayFormPrefs {
  channel: string;
  entryMode: EntryMode;
  keyword: string;
  keyword2: string;
  doubleMode: boolean;
  durationMin: string;
  winnersCount: number;
}

export function loadFormPrefs(): PublicGiveawayFormPrefs | null {
  try {
    const raw = localStorage.getItem(PUBG_FORM_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<PublicGiveawayFormPrefs>;
    return {
      channel: typeof data.channel === 'string' ? data.channel : '',
      entryMode: data.entryMode === 'any' ? 'any' : 'keyword',
      keyword: typeof data.keyword === 'string' ? data.keyword : '',
      keyword2: typeof data.keyword2 === 'string' ? data.keyword2 : '',
      doubleMode: !!data.doubleMode,
      durationMin: typeof data.durationMin === 'string' ? data.durationMin : '',
      winnersCount: clampPublicWinnersCount(data.winnersCount ?? 1),
    };
  } catch {
    return null;
  }
}

export function persistFormPrefs(prefs: PublicGiveawayFormPrefs): void {
  try {
    localStorage.setItem(PUBG_FORM_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

export function loadStoredGiveaways(): ActivePublicGiveaway[] {
  try {
    const raw = localStorage.getItem(PUBG_STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as ActivePublicGiveaway[];
    return Array.isArray(arr) ? arr.filter((g) => g?.id && g?.ownerToken) : [];
  } catch {
    return [];
  }
}

export function persistGiveaways(list: ActivePublicGiveaway[]): void {
  try {
    localStorage.setItem(PUBG_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
}
