import { api } from './axios';

export type SkinDropStatus = 'OPEN' | 'DRAWING' | 'FINISHED' | 'CANCELLED';
export type SkinDropDelivery = 'STEAM_TRADE' | 'SITE_LOGIN' | 'TWITCH';
export type Exterior = 'FN' | 'MW' | 'FT' | 'WW' | 'BS';

export const EXTERIOR_LABEL: Record<Exterior, string> = {
  FN: 'Прямо с завода',
  MW: 'Немного поношенное',
  FT: 'После полевых',
  WW: 'Поношенное',
  BS: 'Закалённое в боях',
};

export interface SkinDrop {
  id: string;
  slug: string;
  title: string | null;
  skinId: string;
  skinName: string;
  skinImage: string;
  rarityColor: string;
  exterior: Exterior | null;
  statTrak: boolean;
  price: number | null;
  copies: number;
  drawnCount: number;
  status: SkinDropStatus;
  durationSec: number;
  /** Без таймера — розыгрыш по кнопке стримера */
  noTimer: boolean;
  startedAt: string;
  endsAt: string;
  autoDraw: boolean;
  delivery: SkinDropDelivery;
  /** Что зритель указывает при входе (вход всегда через Twitch) */
  needTrade: boolean;
  needSiteLogin: boolean;
  deliverySite: string | null;
  /** Реферальная ссылка на сайт для условия «логин на сайте» */
  siteRefUrl: string | null;
  minAccountAgeDays: number;
  minWatchMinutes: number;
  minSteamLevel: number;
  maxPerIp: number;
  luckMode?: string;
  neverWonOnly?: boolean;
  entriesCount: number;
  drawnAt: string | null;
  createdAt: string;
}

export interface SkinDropListItem extends SkinDrop {
  winners: { username: string; avatar: string | null; copyIndex: number }[];
}

export interface SkinDropWinner {
  id: string;
  copyIndex: number;
  twitchUserId: string;
  username: string;
  avatar: string | null;
  /** Полная ссылка/логин — только для кнопок, на экран не выводить */
  deliveryValue: string | null;
  /** Маска для экрана: его могут видеть на стриме */
  deliveryMasked: string | null;
  /** Логин на сайте — для кнопки; на экран только маска */
  siteLogin: string | null;
  siteLoginMasked: string | null;
  rollIndex: number;
  status: 'WON' | 'REROLLED';
  drawnAt: string;
  delivered: boolean;
  deliveredAt: string | null;
}

export interface SkinDropDetail extends SkinDrop {
  winners: SkinDropWinner[];
  recent: { twitchUserId: string; username: string; avatar: string | null; joinedAt: string }[];
}

export interface CreateSkinDropBody {
  skinId: string;
  exterior: Exterior | null;
  statTrak: boolean;
  price: number | null;
  copies: number;
  durationMin: number;
  noTimer: boolean;
  autoDraw: boolean;
  needTrade: boolean;
  needSiteLogin: boolean;
  deliverySite: string;
  siteRefUrl: string;
  minAccountAgeDays: number;
  minWatchMinutes: number;
  minSteamLevel: number;
  maxPerIp: number;
  /** Баланс удачи: off | soft | standard | strict */
  luckMode?: 'off' | 'soft' | 'standard' | 'strict';
  /** Только кто ни разу не выигрывал на этом канале */
  neverWonOnly?: boolean;
  title: string;
}

/** Публичное состояние страницы раздачи */
export interface SkinDropPublic {
  slug: string;
  id: string;
  title: string | null;
  skin: { name: string; image: string; rarityColor: string; exterior: Exterior | null; statTrak: boolean; price: number | null };
  copies: number;
  drawnCount: number;
  status: SkinDropStatus;
  startedAt: string;
  endsAt: string;
  noTimer: boolean;
  autoDraw: boolean;
  delivery: SkinDropDelivery;
  needTrade: boolean;
  needSiteLogin: boolean;
  deliverySite: string | null;
  siteRefUrl: string | null;
  requirements: { minAccountAgeDays: number; minWatchMinutes: number; minSteamLevel: number; neverWonOnly?: boolean };
  streamer: { login: string; name: string; avatar: string | null } | null;
  count: number;
  recent: { u: string; a: string | null; t: number }[];
  winners: { id: string; copyIndex: number; username: string; avatar: string | null; status: 'WON' | 'REROLLED'; drawnAt: string; rollIndex: number }[];
  serverSeedHash: string | null;
  serverNow: number;
}

export type SkinDropViewer =
  | { loggedIn: false }
  | {
      loggedIn: true;
      username: string;
      avatar: string | null;
      /** Маска сохранённой трейд-ссылки («Steam ···6789») или null */
      trade: string | null;
      joined: boolean;
      won: { copyIndex: number } | null;
      blockers: string[];
    };

export interface ChannelDrop {
  slug: string;
  skinName: string;
  skinImage: string;
  rarityColor: string;
  exterior: Exterior | null;
  statTrak: boolean;
  price: number | null;
  copies: number;
  drawnCount: number;
  status: SkinDropStatus;
  entriesCount: number;
  endsAt: string;
  winner: { username: string; avatar: string | null } | null;
}

export interface LiveDrop {
  slug: string;
  skinName: string;
  skinImage: string;
  rarityColor: string;
  exterior: Exterior | null;
  statTrak: boolean;
  price: number | null;
  copies: number;
  status: SkinDropStatus;
  endsAt: string;
  noTimer?: boolean;
  entriesCount: number;
  streamer: { login: string; name: string; avatar: string | null };
}

export const skinDropsApi = {
  config: async () => (await api.get<{ steamLevelCheck: boolean }>('/skin-drops/config')).data,
  live: async () => (await api.get<LiveDrop[]>('/public/skin-drops/live')).data,
  list: async () => (await api.get<SkinDropListItem[]>('/skin-drops')).data,
  create: async (body: CreateSkinDropBody) => (await api.post<SkinDrop>('/skin-drops', body)).data,
  detail: async (id: string) => (await api.get<SkinDropDetail>(`/skin-drops/${encodeURIComponent(id)}`)).data,
  drawNow: async (id: string) => (await api.post(`/skin-drops/${encodeURIComponent(id)}/draw`, {})).data,
  extend: async (id: string, minutes: number) => (await api.post<SkinDrop>(`/skin-drops/${encodeURIComponent(id)}/extend`, { minutes })).data,
  cancel: async (id: string) => (await api.post<SkinDrop>(`/skin-drops/${encodeURIComponent(id)}/cancel`, {})).data,
  setDelivered: async (id: string, winnerId: string, delivered: boolean) =>
    (await api.patch<SkinDropWinner>(`/skin-drops/${encodeURIComponent(id)}/winners/${encodeURIComponent(winnerId)}`, { delivered })).data,
  reroll: async (id: string, winnerId: string) =>
    (await api.post<SkinDropWinner>(`/skin-drops/${encodeURIComponent(id)}/winners/${encodeURIComponent(winnerId)}/reroll`, {})).data,

  publicState: async (slug: string) => (await api.get<SkinDropPublic>(`/public/skin-drops/${encodeURIComponent(slug)}`)).data,
  publicEntries: async (slug: string, q: string, offset = 0) =>
    (
      await api.get<{ items: { username: string; avatar: string | null; joinedAt: string }[]; total: number }>(
        `/public/skin-drops/${encodeURIComponent(slug)}/entries`,
        { params: { q: q || undefined, offset } },
      )
    ).data,
  me: async (slug: string) => (await api.get<SkinDropViewer>(`/public/skin-drops/${encodeURIComponent(slug)}/me`)).data,
  join: async (slug: string, body: { tradeUrl?: string; siteLogin?: string }) =>
    (await api.post<{ joined: boolean; already: boolean }>(`/public/skin-drops/${encodeURIComponent(slug)}/join`, body)).data,
  channel: async (login: string) => (await api.get<ChannelDrop[]>(`/public/skin-drops/channel/${encodeURIComponent(login)}`)).data,

  setTradeUrl: async (url: string | null) =>
    (await api.put<{ steamTrade: string | null }>('/auth/viewer/trade-url', { url })).data,
};

/** Ссылка, по которой Steam показывает трейд-ссылку пользователя */
export const STEAM_TRADE_URL_HELP = 'https://steamcommunity.com/my/tradeoffers/privacy#trade_offer_access_url';

export function isTradeUrl(v: string): boolean {
  // То же правило, что на сервере (api-twitch/src/common/steam-trade-url.ts)
  return /^https?:\/\/(?:www\.)?steamcommunity\.com\/tradeoffer\/new\/?\?(?=(?:[^#]*&)?partner=\d{1,10}(?:[&#]|$))(?=(?:[^#]*&)?token=[A-Za-z0-9_-]{8}(?:[&#]|$))\S*$/.test(
    v.trim(),
  );
}
