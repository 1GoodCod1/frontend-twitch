/**
 * Общие классы UI панели стримера — Kick gamma (см. @theme в src/index.css).
 */

export const glassPanel = 'rounded-3xl border border-line/60 bg-plum';

export const glassPanelEmeraldAccent = 'rounded-3xl border border-mint/25 bg-kick-soft';

export const glassPanelAmberAccent = 'rounded-3xl border border-peach/25 bg-kick-soft';

export const glassNested = 'rounded-2xl border border-line-soft bg-veil/60';

export const inputDashboard =
  'w-full rounded-xl border border-line/70 bg-veil/70 px-4 py-2.5 font-ui text-sm text-mist placeholder:text-shade outline-none transition-colors focus:border-kick/45 focus:bg-veil disabled:opacity-50';

export const inputDashboardSm =
  'w-full rounded-lg border border-line/70 bg-veil/70 px-3 py-1.5 font-ui text-xs text-mist placeholder:text-shade outline-none transition-colors focus:border-kick/45 focus:bg-veil disabled:opacity-50';

export const btnLaunch =
  'vl-hover w-full rounded-full bg-peach px-6 py-3 font-ui text-sm font-semibold text-dusk shadow-[0_0_20px_-6px_var(--color-kick-glow)] outline-none transition-colors hover:bg-kick-hover disabled:pointer-events-none disabled:opacity-40';

export const btnQuiet =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-full border border-line font-ui text-sm font-medium text-mist transition-colors hover:border-kick/40 hover:bg-kick-soft disabled:pointer-events-none disabled:opacity-40';

export const btnStop =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-full bg-rose/12 font-ui text-sm font-medium text-rose transition-colors hover:bg-rose/22 disabled:pointer-events-none disabled:opacity-40';

/** Пункты шапки дашборда: текст, без плашки. */
export const dockButton =
  'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm text-haze transition-colors hover:bg-mist/[0.06] hover:text-mist';

export const sectionTitleEmerald = 'font-num text-[10px] uppercase tracking-[0.16em] text-mint';

export const sectionTitleMuted = 'font-num text-[10px] uppercase tracking-[0.16em] text-shade';

export const sectionTitleAmber = 'font-num text-[10px] uppercase tracking-[0.16em] text-peach';
