/**
 * Классы публичной темы — динамические токены STROGO TV (управляются Appearance Studio).
 * Панель стримера использует те же токены через streamer-dashboard/dashboardUi.
 */

/** Корень страницы: тема, фон, базовый цвет текста. */
export const page = 'vl relative min-h-screen overflow-x-hidden';

/** Основная карточка. */
export const panel = 'stv-card rounded-lg border border-line/80 bg-plum/80';

/** Вложенный блок внутри карточки. */
export const panelInset = 'rounded-md border border-line-soft bg-veil/60';

/** Служебная метка над значением. */
export const labelCls = 'font-num text-[10px] uppercase tracking-[0.18em] text-shade';

/** Надзаголовок секции. */
export const kicker = 'font-num text-[11px] uppercase tracking-[0.2em] text-peach';

/** Поле ввода. */
export const field =
  'stv-field w-full rounded-md border border-line/80 bg-veil/75 px-4 py-3 font-ui text-[15px] text-mist outline-none transition-all placeholder:text-shade hover:border-mist/25 focus:border-kick focus:bg-veil disabled:opacity-50';

/** То же поле, но пониже — для поиска в шапках списков. */
export const fieldBoxed =
  'stv-field w-full rounded-md border border-line/80 bg-veil/75 px-4 py-2.5 font-ui text-sm text-mist outline-none transition-all placeholder:text-shade hover:border-mist/25 focus:border-kick focus:bg-veil disabled:opacity-50';

/** Главная кнопка — динамический стиль пользователя (Glow / Solid / Outline / Arcade). */
export const btnPrimary =
  'vl-hover stv-btn-primary inline-flex items-center justify-center gap-2 font-ui text-sm font-bold disabled:pointer-events-none disabled:opacity-40';

export const btnPrimaryStatic =
  'stv-btn-primary inline-flex items-center justify-center gap-2 font-ui text-sm font-bold disabled:pointer-events-none disabled:opacity-40';

/** Кнопка действия / успеха (старт, запуск, подтверждение). */
export const btnSuccess =
  'vl-hover stv-btn-success inline-flex items-center justify-center gap-2 font-ui text-sm font-bold active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40';

export const btnSuccessGhost =
  'vl-hover stv-btn-ghost inline-flex items-center justify-center gap-2 border border-mint/45 bg-mint/10 font-ui text-sm font-semibold text-mint hover:border-mint/80 hover:bg-mint/20 disabled:pointer-events-none disabled:opacity-40';

/** Фирменная кнопка входа через Twitch */
export const btnTwitch =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-lg bg-[#9146FF] font-ui text-sm font-semibold text-white shadow-[0_4px_14px_rgba(145,70,255,0.35)] transition-all hover:bg-[#772CE8] active:scale-95 disabled:pointer-events-none disabled:opacity-40';

/** Второстепенная кнопка: контур + акцентный hover. */
export const btnGhost =
  'vl-hover stv-btn-ghost inline-flex items-center justify-center gap-2 font-ui text-sm font-medium disabled:pointer-events-none disabled:opacity-40';

/** Акцентная кнопка — мягкая заливка текущего акцента. */
export const btnLilac =
  'vl-hover stv-btn-accent-soft inline-flex items-center justify-center gap-2 px-5 py-2.5 font-ui text-sm font-semibold disabled:pointer-events-none disabled:opacity-40';

/** Опасное действие. */
export const btnDanger =
  'vl-hover stv-btn-danger inline-flex items-center justify-center gap-2 font-ui text-sm font-medium disabled:pointer-events-none disabled:opacity-40';

/** Спокойная текстовая ссылка. */
export const linkQuiet =
  'text-haze underline decoration-line underline-offset-[6px] transition-colors hover:text-peach hover:decoration-peach/50';

export const chip =
  'inline-flex items-center gap-1.5 rounded-md bg-kick-soft px-2.5 py-1 font-num text-[10px] uppercase tracking-[0.12em] text-peach';

export const chipPeach =
  'inline-flex items-center gap-1.5 rounded-md bg-kick-soft px-2.5 py-1 font-num text-[10px] uppercase tracking-[0.12em] text-peach';

export const chipMint =
  'inline-flex items-center gap-1.5 rounded-md bg-mint/14 px-2.5 py-1 font-num text-[10px] uppercase tracking-[0.12em] text-mint';

export const ledgerValue = 'vl-display text-[2rem] font-semibold text-mist';

export const cardTitle = 'vl-display text-[1.35rem] font-semibold text-mist';

export const CONFETTI_COLORS = ['#ff8a33', '#ffa65c', '#fbbf24', '#2ee59d', '#a855f7', '#ff5c77'];
