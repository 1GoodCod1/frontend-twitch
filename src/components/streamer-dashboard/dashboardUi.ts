/**
 * Общие классы UI панели стримера — Kick gamma (см. @theme в src/index.css).
 */

export const glassPanel = 'rounded-lg border border-line/80 bg-plum/75';

export const glassPanelEmeraldAccent = 'rounded-lg border border-mint/40 bg-mint-soft shadow-[0_4px_20px_-8px_rgba(46,229,157,0.25)]';

export const glassPanelAmberAccent = 'rounded-lg border border-peach/30 bg-kick-soft';

export const glassNested = 'rounded-md border border-line-soft bg-veil/60';

export const inputDashboard =
  'w-full rounded-md border border-line/80 bg-veil/70 px-4 py-2.5 font-ui text-sm text-mist placeholder:text-shade outline-none transition-all hover:border-mist/25 focus:border-kick/75 focus:bg-veil focus:shadow-[0_0_0_3px_rgba(255,138,51,0.14)] disabled:opacity-50';

export const inputDashboardSm =
  'w-full rounded-md border border-line/70 bg-veil/70 px-3 py-1.5 font-ui text-xs text-mist placeholder:text-shade outline-none transition-all hover:border-mist/25 focus:border-kick/65 focus:bg-veil focus:shadow-[0_0_0_3px_rgba(255,138,51,0.12)] disabled:opacity-50';

export const btnLaunch =
  'vl-hover w-full rounded-md bg-gradient-to-b from-[#22c55e] to-[#16a34a] px-6 py-3 font-ui text-sm font-bold text-white shadow-[0_4px_18px_rgba(34,197,94,0.32)] outline-none transition-all hover:from-[#2ade74] hover:to-[#1ea750] hover:shadow-[0_6px_26px_rgba(34,197,94,0.48)] active:scale-[0.99] disabled:pointer-events-none disabled:opacity-40';

export const btnPrimary = btnLaunch;

export const btnQuiet =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md border border-line font-ui text-sm font-medium text-mist transition-all hover:border-kick/65 hover:bg-kick-soft hover:text-peach hover:shadow-[0_4px_16px_rgba(255,138,51,0.16)] disabled:pointer-events-none disabled:opacity-40';

export const btnGhost = btnQuiet;

export const btnStop =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md border border-rose/40 bg-rose/14 font-ui text-sm font-semibold !text-rose transition-all hover:!border-rose/70 hover:!bg-rose/25 hover:!text-rose hover:!shadow-[0_4px_18px_rgba(255,92,119,0.28)] disabled:pointer-events-none disabled:opacity-40';

export const btnCancel =
  'vl-hover inline-flex items-center justify-center gap-2 rounded-md border border-line bg-transparent font-ui text-sm font-medium text-haze transition-all hover:border-mist/30 hover:bg-mist/[0.06] hover:text-mist disabled:pointer-events-none disabled:opacity-40';

/** Пункты шапки дашборда: текст, без плашки. */
export const dockButton =
  'inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-haze transition-colors hover:bg-kick-soft hover:text-mist';

export const sectionTitleEmerald = 'font-num text-[10px] uppercase tracking-[0.16em] text-mint';

export const sectionTitleMuted = 'font-num text-[10px] uppercase tracking-[0.16em] text-shade';

export const sectionTitleAmber = 'font-num text-[10px] uppercase tracking-[0.16em] text-peach';
