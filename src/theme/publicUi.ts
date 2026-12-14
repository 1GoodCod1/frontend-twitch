/**
 * Классы публичных страниц: те же HUD-классы, что и в панели стримера (index.css, .hud-*).
 * Цвет акцента берётся из «Оформления».
 */

/** Корень страницы: тема, фон, базовый цвет текста. */
export const page = 'vl relative min-h-screen overflow-x-hidden';

/** Основная карточка. */
export const panel =
  'hud-panel';

/** Вложенный блок внутри карточки. */
export const panelInset =
  'hud-cell';

/** Служебная метка над значением. */
export const labelCls =
  'hud-label';

/** Надзаголовок секции. */
export const kicker =
  'hud-label !text-peach';

/** Поле ввода. */
export const field =
  'hud-input !h-12 px-4 font-ui text-[15px] disabled:opacity-50';

/** То же поле, но пониже — для поиска в шапках списков. */
export const fieldBoxed =
  'hud-input px-4 font-ui text-sm disabled:opacity-50';

/** Главная кнопка — динамический стиль пользователя (Glow / Solid / Outline / Arcade). */
export const btnPrimary =
  'hud-btn text-[15px]';

export const btnPrimaryStatic =
  'hud-btn text-[15px]';

/** Кнопка действия / успеха (старт, запуск, подтверждение). */
export const btnSuccess =
  'hud-btn text-[15px]';

export const btnSuccessGhost =
  'hud-btn hud-btn-ghost text-[15px] !text-[var(--hud-win)]';

/** Фирменная кнопка входа через Twitch */
export const btnTwitch =
  'hud-btn !bg-[#9146FF] text-[15px] !text-white hover:!bg-[#772CE8]';

/** Второстепенная кнопка: контур + акцентный hover. */
export const btnGhost =
  'hud-btn hud-btn-ghost text-[15px]';

/** Акцентная кнопка — мягкая заливка текущего акцента. */
export const btnLilac =
  'hud-btn hud-btn-ghost px-5 py-2.5 text-[15px]';

/** Опасное действие. */
export const btnDanger =
  'hud-btn hud-btn-danger text-[15px]';

/** Спокойная текстовая ссылка. */
export const linkQuiet =
  'text-haze underline decoration-line underline-offset-[6px] transition-colors hover:text-peach hover:decoration-peach/50';

export const chip =
  'inline-flex items-center gap-1.5 rounded-lg bg-kick-soft px-2.5 py-1 text-xs font-medium text-peach';

export const chipPeach =
  'inline-flex items-center gap-1.5 rounded-lg bg-kick-soft px-2.5 py-1 text-xs font-medium text-peach';

export const chipMint =
  'inline-flex items-center gap-1.5 rounded-lg bg-mint-soft px-2.5 py-1 text-xs font-medium text-mint';

export const ledgerValue =
  'font-num text-[2.4rem] font-bold text-mist';

export const cardTitle =
  'font-sans text-lg font-bold tracking-tight text-mist';

export const CONFETTI_COLORS = ['#ff8a33', '#ffa65c', '#fbbf24', '#2ee59d', '#a855f7', '#ff5c77'];
