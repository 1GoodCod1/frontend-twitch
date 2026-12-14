/**
 * Разделы кабинета стримера — одна копия для лаунчера в «острове» (SectionLauncher) и плиток главной (StreamerHomePage).
 * Картинки: набор «obsidian mint» владельца сайта (обсидиан + золото + мятная подсветка) в public/art/cabinet/*.webp;
 * оригиналы PNG 1024px — art-src/cabinet-png (не отдаются сайту); WebP и маски перекраски <name>.tint.webp
 * собирает art-src/build-cabinet.cjs. Мятные детали перекрашиваются в акцент темы — компонент CabinetArt.
 * Новый раздел: строка здесь + маршрут в App.tsx + плитка на главной кабинета.
 */
export type StreamerSectionId =
  | 'giveaways'
  | 'winners'
  | 'payouts'
  | 'auction'
  | 'skins'
  | 'airdrop'
  | 'bot'
  | 'commands'
  | 'blocklist'
  | 'page'
  | 'assistant'
  | 'admin';

export interface StreamerSection {
  id: StreamerSectionId;
  /** Внутренний путь кабинета */
  path?: string;
  /** Внешняя ссылка (новая вкладка); login — ник канала */
  href?: (login: string) => string;
  /** Действие вместо перехода */
  action?: 'assistant';
  /** Картинка из public/art/cabinet */
  icon: string;
  adminOnly?: boolean;
}

export const STREAMER_SECTIONS: StreamerSection[] = [
  { id: 'giveaways', path: '/streamer/giveaways', icon: 'giveaways-box' },
  { id: 'winners', path: '/streamer/winners', icon: 'winners-trophy' },
  { id: 'payouts', path: '/streamer/deposits', icon: 'payouts-wallet' },
  { id: 'auction', href: () => '/auction', icon: 'auction-gavel' },
  { id: 'skins', path: '/streamer/skin-drops', icon: 'skins-karambit' },
  { id: 'airdrop', path: '/streamer/airdrop', icon: 'airdrop-crate' },
  { id: 'bot', path: '/streamer/bot', icon: 'channel-bot' },
  { id: 'commands', path: '/streamer/commands', icon: 'chat-commands' },
  { id: 'blocklist', path: '/streamer/blocklist', icon: 'blacklist-shield' },
  { id: 'page', href: (login) => `/c/${encodeURIComponent(login)}`, icon: 'my-page-phone' },
  { id: 'assistant', action: 'assistant', icon: 'assistant-headset' },
  { id: 'admin', path: '/streamer/admin', icon: 'admin-computer', adminOnly: true },
];

export const sectionIcon = (icon: string) => `/art/cabinet/${icon}.webp`;

/** Раздел по адресу (для «острова»: «Кабинет / Команды») */
export function sectionByPath(pathname: string): StreamerSection | null {
  return STREAMER_SECTIONS.find((s) => s.path && pathname.startsWith(s.path)) ?? null;
}
