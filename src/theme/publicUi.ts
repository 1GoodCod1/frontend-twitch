/**
 * Классы публичной темы — Kick gamma (canvas + kick accent).
 * Панель стримера использует те же токены через streamer-dashboard/dashboardUi.
 */

/** Корень страницы: тема, фон, базовый цвет текста. */
export const page = 'vl relative min-h-screen overflow-x-hidden';

/** Основная карточка. */
export const panel = 'rounded-3xl border border-line/60 bg-plum';

/** Вложенный блок внутри карточки. */
export const panelInset = 'rounded-2xl border border-line-soft bg-veil/60';

/** Служебная метка над значением. */
export const labelCls = 'font-num text-[10px] uppercase tracking-[0.18em] text-shade';

/** Надзаголовок секции. */
export const kicker = 'font-num text-[11px] uppercase tracking-[0.2em] text-peach';

/** Поле ввода. */
export const field =
  'w-full rounded-xl border border-line/70 bg-veil/70 px-4 py-3 font-ui text-[15px] text-mist outline-none transition-colors placeholder:text-shade focus:border-kick/45 focus:bg-veil disabled:opacity-50';

/** То же поле, но пониже — для поиска в шапках списков. */
export const fieldBoxed =
  'w-full rounded-xl border border-line/70 bg-veil/70 px-4 py-2.5 font-ui text-sm text-mist outline-none transition-colors placeholder:text-shade focus:border-kick/45 focus:bg-veil disabled:opacity-50';

/** Главная кнопка — неон Kick. */
export const btnPrimary =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-full bg-peach font-ui text-sm font-semibold text-dusk shadow-[0_0_20px_-6px_var(--color-kick-glow)] hover:bg-kick-hover hover:shadow-[0_0_24px_-4px_var(--color-kick-glow)] disabled:pointer-events-none disabled:opacity-40';

export const btnPrimaryStatic =
  'inline-flex items-center justify-center gap-2 rounded-full bg-peach font-ui text-sm font-semibold text-dusk transition-colors hover:bg-kick-hover disabled:opacity-40';

/** Второстепенная кнопка: контур. */
export const btnGhost =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-full border border-line bg-transparent font-ui text-sm font-medium text-mist hover:border-kick/40 hover:bg-kick-soft disabled:pointer-events-none disabled:opacity-40';

/** Акцентная кнопка — мягкая заливка kick. */
export const btnLilac =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-full bg-kick-soft px-5 py-2.5 font-ui text-sm font-medium text-peach hover:bg-kick/20 disabled:pointer-events-none disabled:opacity-40';

/** Опасное действие. */
export const btnDanger =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-full bg-rose/12 font-ui text-sm font-medium text-rose hover:bg-rose/22 disabled:pointer-events-none disabled:opacity-40';

/** Спокойная текстовая ссылка. */
export const linkQuiet =
  'text-haze underline decoration-line underline-offset-[6px] transition-colors hover:text-peach hover:decoration-peach/50';

export const chip =
  'inline-flex items-center gap-1.5 rounded-full bg-kick-soft px-3 py-1 font-num text-[10px] uppercase tracking-[0.14em] text-peach';

export const chipPeach =
  'inline-flex items-center gap-1.5 rounded-full bg-kick-soft px-3 py-1 font-num text-[10px] uppercase tracking-[0.14em] text-peach';

export const chipMint =
  'inline-flex items-center gap-1.5 rounded-full bg-kick-soft px-3 py-1 font-num text-[10px] uppercase tracking-[0.14em] text-mint';

export const ledgerValue = 'vl-display text-[2rem] font-semibold text-mist';

export const cardTitle = 'vl-display text-[1.35rem] font-semibold text-mist';

export const CONFETTI_COLORS = ['#ff3b30', '#e02218', '#ff8a84', '#ef6b6b', '#ececef', '#9494a0'];
