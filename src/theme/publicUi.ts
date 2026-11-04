/**
 * Классы публичной темы — Kick gamma (canvas + kick accent).
 * Панель стримера использует те же токены через streamer-dashboard/dashboardUi.
 */

/** Корень страницы: тема, фон, базовый цвет текста. */
export const page = 'vl relative min-h-screen overflow-x-hidden';

/** Основная карточка. */
export const panel = 'rounded-lg border border-line/80 bg-plum/75';

/** Вложенный блок внутри карточки. */
export const panelInset = 'rounded-md border border-line-soft bg-veil/60';

/** Служебная метка над значением. */
export const labelCls = 'font-num text-[10px] uppercase tracking-[0.18em] text-shade';

/** Надзаголовок секции. */
export const kicker = 'font-num text-[11px] uppercase tracking-[0.2em] text-peach';

/** Поле ввода. */
export const field =
  'w-full rounded-md border border-line/80 bg-veil/70 px-4 py-3 font-ui text-[15px] text-mist outline-none transition-all placeholder:text-shade hover:border-mist/25 focus:border-kick/75 focus:bg-veil focus:shadow-[0_0_0_3px_rgba(255,138,51,0.14)] disabled:opacity-50';

/** То же поле, но пониже — для поиска в шапках списков. */
export const fieldBoxed =
  'w-full rounded-md border border-line/80 bg-veil/70 px-4 py-2.5 font-ui text-sm text-mist outline-none transition-all placeholder:text-shade hover:border-mist/25 focus:border-kick/75 focus:bg-veil focus:shadow-[0_0_0_3px_rgba(255,138,51,0.14)] disabled:opacity-50';

/** Главная кнопка — сочный огненно-янтарный акцент (#ff8a33 -> hover #ffa65c) с тёплым свечением. */
export const btnPrimary =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md bg-gradient-to-b from-[#ff9848] to-[#ff8024] font-ui text-sm font-bold text-[#141414] shadow-[0_4px_18px_rgba(255,138,51,0.3)] hover:from-[#ffaa64] hover:to-[#ff8e38] hover:shadow-[0_6px_24px_rgba(255,152,72,0.45)] disabled:pointer-events-none disabled:opacity-40';

export const btnPrimaryStatic =
  'inline-flex items-center justify-center gap-2 rounded-md bg-gradient-to-b from-[#ff9848] to-[#ff8024] font-ui text-sm font-bold text-[#141414] shadow-[0_4px_16px_rgba(255,138,51,0.28)] transition-all hover:from-[#ffaa64] hover:to-[#ff8e38] hover:shadow-[0_6px_22px_rgba(255,152,72,0.42)] disabled:opacity-40';

/** Изумрудно-мятная кнопка действия / успеха (старт, запуск, подтверждение) с неоновым свечением. */
export const btnSuccess =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md bg-gradient-to-b from-[#22c55e] to-[#16a34a] font-ui text-sm font-bold text-white shadow-[0_4px_18px_rgba(34,197,94,0.32)] hover:from-[#2ade74] hover:to-[#1ea750] hover:shadow-[0_6px_24px_rgba(34,197,94,0.48)] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40';

export const btnSuccessGhost =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md border border-mint/40 bg-mint/10 font-ui text-sm font-semibold text-mint transition-all hover:border-mint/75 hover:bg-mint/20 hover:text-white hover:shadow-[0_4px_16px_rgba(34,197,94,0.25)] disabled:pointer-events-none disabled:opacity-40';

/** Фирменная кнопка входа через Twitch */
export const btnTwitch =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-lg bg-[#9146FF] font-ui text-sm font-semibold text-white shadow-[0_4px_14px_rgba(145,70,255,0.35)] transition-all hover:bg-[#772CE8] active:scale-95 disabled:pointer-events-none disabled:opacity-40';

/** Второстепенная кнопка: контур + тёплый янтарный hover. */
export const btnGhost =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md border border-line bg-transparent font-ui text-sm font-medium text-mist hover:border-kick/65 hover:bg-kick-soft hover:text-peach hover:shadow-[0_4px_16px_rgba(255,138,51,0.16)] disabled:pointer-events-none disabled:opacity-40';

/** Акцентная кнопка — мягкая заливка kick. */
export const btnLilac =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md border border-kick/30 bg-kick-soft px-5 py-2.5 font-ui text-sm font-semibold text-peach hover:border-kick/60 hover:bg-kick/22 hover:shadow-[0_4px_16px_rgba(255,138,51,0.2)] disabled:pointer-events-none disabled:opacity-40';

/** Опасное действие. */
export const btnDanger =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md bg-rose/14 font-ui text-sm font-medium text-rose hover:bg-rose/24 disabled:pointer-events-none disabled:opacity-40';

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
