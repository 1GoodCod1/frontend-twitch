import { useSyncExternalStore } from 'react';
import { publicApi } from '../api/public.api';

/**
 * Ресурсы чата как в Twitch: значки (глобальные + канала) и сторонние эмоуты
 * 7TV / BTTV / FFZ (глобальные + канала). Грузятся один раз на канал и кэшируются в памяти.
 */

type Store = {
  badges: Record<string, string>; // «set/version» → url
  emotes: Map<string, string>; // код эмоута → url
};

const stores = new Map<string, Store>();
const loading = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

const notify = () => {
  version += 1;
  listeners.forEach((fn) => fn());
};

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

type SevenTvEmote = { name: string; data?: { host?: { url?: string } } };
type BttvEmote = { id: string; code: string };
type FfzEmote = { code: string; images?: Record<string, string | null> };

function addSevenTv(map: Map<string, string>, list: SevenTvEmote[] | undefined) {
  for (const e of list ?? []) {
    const host = e.data?.host?.url;
    if (e.name && host) map.set(e.name, `https:${host}/2x.webp`);
  }
}

function addBttv(map: Map<string, string>, list: BttvEmote[] | undefined) {
  for (const e of list ?? []) if (e.code && e.id) map.set(e.code, `https://cdn.betterttv.net/emote/${e.id}/2x`);
}

function addFfz(map: Map<string, string>, list: FfzEmote[] | undefined) {
  for (const e of list ?? []) {
    const url = e.images?.['2x'] ?? e.images?.['1x'];
    if (e.code && url) map.set(e.code, url);
  }
}

async function load(channelId: string) {
  const key = channelId || 'global';
  if (loading.has(key) || stores.has(key)) return;
  loading.add(key);

  const [badges, seGlobal, seChannel, bttvGlobal, bttvChannel, ffzGlobal, ffzChannel] = await Promise.all([
    publicApi.getChatBadges(channelId || undefined).catch(() => ({}) as Record<string, string>),
    getJson<{ emotes?: SevenTvEmote[] }>('https://7tv.io/v3/emote-sets/global'),
    channelId ? getJson<{ emote_set?: { emotes?: SevenTvEmote[] } }>(`https://7tv.io/v3/users/twitch/${channelId}`) : null,
    getJson<BttvEmote[]>('https://api.betterttv.net/3/cached/emotes/global'),
    channelId
      ? getJson<{ channelEmotes?: BttvEmote[]; sharedEmotes?: BttvEmote[] }>(
          `https://api.betterttv.net/3/cached/users/twitch/${channelId}`,
        )
      : null,
    getJson<FfzEmote[]>('https://api.betterttv.net/3/cached/frankerfacez/emotes/global'),
    channelId ? getJson<FfzEmote[]>(`https://api.betterttv.net/3/cached/frankerfacez/users/twitch/${channelId}`) : null,
  ]);

  // Порядок как у расширений: глобальные, потом канальные (канальные перекрывают)
  const emotes = new Map<string, string>();
  addFfz(emotes, ffzGlobal ?? undefined);
  addBttv(emotes, bttvGlobal ?? undefined);
  addSevenTv(emotes, seGlobal?.emotes);
  addFfz(emotes, ffzChannel ?? undefined);
  addBttv(emotes, [...(bttvChannel?.channelEmotes ?? []), ...(bttvChannel?.sharedEmotes ?? [])]);
  addSevenTv(emotes, seChannel?.emote_set?.emotes);

  stores.set(key, { badges, emotes });
  loading.delete(key);
  notify();
}

const EMPTY: Store = { badges: {}, emotes: new Map() };

/** Значки и сторонние эмоуты канала; пока грузятся — пусто. */
export function useChatAssets(channelId: string | undefined): Store {
  const key = channelId || 'global';
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => version,
    () => version,
  );
  if (!stores.has(key)) void load(channelId ?? '');
  return stores.get(key) ?? EMPTY;
}

/* ---------- Цвет ника как в Twitch ---------- */

const DEFAULT_COLORS = ['#FF0000', '#0000FF', '#008000', '#B22222', '#FF7F50', '#9ACD32', '#FF4500', '#2E8B57', '#DAA520', '#D2691E', '#5F9EA0', '#1E90FF', '#FF69B4', '#8A2BE2', '#00FF7F'];

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Цвет ника, читаемый на тёмном фоне: свой цвет зрителя или цвет по нику (как Twitch), тёмные осветляем. */
export function readableNickColor(color: string | undefined, username: string): string {
  let hex = color && /^#?[0-9a-f]{6}$/i.test(color.trim()) ? color.trim() : '';
  if (!hex) {
    let h = 0;
    for (let i = 0; i < username.length; i++) h = (h * 31 + username.charCodeAt(i)) >>> 0;
    hex = DEFAULT_COLORS[h % DEFAULT_COLORS.length];
  }
  if (!hex.startsWith('#')) hex = `#${hex}`;
  let [r, g, b] = hexToRgb(hex);
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum < 0.5) {
    const k = Math.min(0.75, (0.5 - lum) * 1.6);
    r = Math.round(r + (255 - r) * k);
    g = Math.round(g + (255 - g) * k);
    b = Math.round(b + (255 - b) * k);
  }
  return `rgb(${r}, ${g}, ${b})`;
}
