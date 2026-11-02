/**
 * Классы публичной темы — Kick gamma (canvas + kick accent).
 * Панель стримера использует те же токены через streamer-dashboard/dashboardUi.
 */

/** Корень страницы: тема, фон, базовый цвет текста. */
export const page = 'vl relative min-h-screen overflow-x-hidden';

/** Основная карточка. */
export const panel = 'rounded-xl border border-line/80 bg-plum';

/** Вложенный блок внутри карточки. */
export const panelInset = 'rounded-lg border border-line-soft bg-veil/60';

/** Служебная метка над значением. */
export const labelCls = 'font-num text-[10px] uppercase tracking-[0.18em] text-shade';

/** Надзаголовок секции. */
export const kicker = 'font-num text-[11px] uppercase tracking-[0.2em] text-peach';

/** Поле ввода. */
export const field =
  'w-full rounded-lg border border-line/80 bg-veil/70 px-4 py-3 font-ui text-[15px] text-mist outline-none transition-colors placeholder:text-shade focus:border-kick/55 focus:bg-veil disabled:opacity-50';

/** То же поле, но пониже — для поиска в шапках списков. */
export const fieldBoxed =
  'w-full rounded-lg border border-line/80 bg-veil/70 px-4 py-2.5 font-ui text-sm text-mist outline-none transition-colors placeholder:text-shade focus:border-kick/55 focus:bg-veil disabled:opacity-50';

/** Главная кнопка — неон Kick. */
export const btnPrimary =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md bg-peach font-ui text-sm font-semibold text-white hover:bg-kick-hover disabled:pointer-events-none disabled:opacity-40';

export const btnPrimaryStatic =
  'inline-flex items-center justify-center gap-2 rounded-md bg-peach font-ui text-sm font-semibold text-white transition-colors hover:bg-kick-hover disabled:opacity-40';

/** Фирменная кнопка входа через Twitch */
export const btnTwitch =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-xl bg-[#9146FF] font-ui text-sm font-semibold text-white shadow-[0_4px_14px_rgba(145,70,255,0.35)] transition-all hover:bg-[#772CE8] active:scale-95 disabled:pointer-events-none disabled:opacity-40';

/** Второстепенная кнопка: контур. */
export const btnGhost =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md border border-line bg-transparent font-ui text-sm font-medium text-mist hover:border-kick/50 hover:bg-kick-soft disabled:pointer-events-none disabled:opacity-40';

/** Акцентная кнопка — мягкая заливка kick. */
export const btnLilac =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md bg-kick-soft px-5 py-2.5 font-ui text-sm font-medium text-peach hover:bg-kick/20 disabled:pointer-events-none disabled:opacity-40';

/** Опасное действие. */
export const btnDanger =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md bg-rose/12 font-ui text-sm font-medium text-rose hover:bg-rose/22 disabled:pointer-events-none disabled:opacity-40';

/** Спокойная текстовая ссылка. */
export const linkQuiet =
  'text-haze underline decoration-line underline-offset-[6px] transition-colors hover:text-peach hover:decoration-peach/50';

export const chip =
  'inline-flex items-center gap-1.5 rounded-md bg-kick-soft px-2.5 py-1 font-num text-[10px] uppercase tracking-[0.12em] text-peach';

export const chipPeach =
  'inline-flex items-center gap-1.5 rounded-md bg-kick-soft px-2.5 py-1 font-num text-[10px] uppercase tracking-[0.12em] text-peach';

export const chipMint =
  'inline-flex items-center gap-1.5 rounded-md bg-kick-soft px-2.5 py-1 font-num text-[10px] uppercase tracking-[0.12em] text-mint';

export const ledgerValue = 'vl-display text-[2rem] font-semibold text-mist';

export const cardTitle = 'vl-display text-[1.35rem] font-semibold text-mist';

export const CONFETTI_COLORS = ['#2565ff', '#1b52e0', '#598bff', '#ef6b6b', '#f4f6f8', '#7e8794'];
