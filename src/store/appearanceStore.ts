import { create } from 'zustand';
import {
  isBackdropKind,
  isCleanBackdropId,
  isPatternBackdropId,
  isSceneBackdropId,
  type BackdropKind,
  type CleanBackdropId,
  type PatternBackdropId,
  type SceneBackdropId,
} from '../components/maps/backdrops';
import { type Cs2MapId, isCs2MapId } from '../components/maps/cs2Maps';
/** v2 — тема Carbon по умолчанию (2026-12-08): старые сохранённые цвета и фон сбрасываются один раз */
export const APPEARANCE_STORAGE_KEY = 'strogo-tv-appearance-v2';

export type ThemePresetId =
  | 'classic'
  | 'midnight'
  | 'nord'
  | 'twilight'
  | 'sage'
  | 'espresso'
  | 'onyx'
  | 'daylight';

export type SurfaceStyleId = 'standard' | 'glass' | 'neon' | 'flat';
export type GlowLevelId = 'soft' | 'normal' | 'vivid';
export type ButtonStyleId = 'glow' | 'solid' | 'outline' | 'arcade';
export type RadiusPresetId = 'sharp' | 'modern' | 'pill';
export type ButtonSizeId = 'compact' | 'normal' | 'large';
export type FontStyleId = 'sans' | 'mono';

export interface ThemePreset {
  id: ThemePresetId;
  scheme: 'dark' | 'light';
  canvas: string;
  elevated: string;
  raised: string;
  line: string;
  lineSoft: string;
  ink: string;
  inkMuted: string;
  inkFaint: string;
  mint: string;
  mintHover: string;
  danger: string;
  defaultAccent: string;
  defaultSecondary: string;
  previewSecondary: string;
  plexusRgb: string;
  backdropCenter: string;
  backdropGlow?: string;
  backdropGlowAlt: string;
}

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'classic',
    scheme: 'dark',
    // Сине-графитовая гамма HUD (как панели в index.css): единственная тема панели и сайта
    canvas: '#121A24',
    elevated: '#1A2431',
    raised: '#223042',
    line: '#30415A',
    lineSoft: '#253448',
    ink: '#F2F5F9',
    inkMuted: '#B7C3D2',
    inkFaint: '#7F8DA0',
    mint: '#22C55E',
    mintHover: '#16A34A',
    danger: '#FF5C77',
    defaultAccent: '#4B7BFF',
    defaultSecondary: 'auto',
    previewSecondary: '#7DA0FF',
    plexusRgb: '255, 255, 255',
    backdropCenter: '#16202C',
    backdropGlow: 'rgba(20, 40, 64, 0.35)',
    backdropGlowAlt: 'rgba(255, 138, 51, 0.06)',
  },
  {
    id: 'midnight',
    scheme: 'dark',
    canvas: '#0F1117',
    elevated: '#171A23',
    raised: '#202431',
    line: '#2E3446',
    lineSoft: '#232837',
    ink: '#F1F5F9',
    inkMuted: '#9AA5BC',
    inkFaint: '#6B768F',
    mint: '#34D399',
    mintHover: '#10B981',
    danger: '#F87171',
    defaultAccent: '#5B9CF6',
    defaultSecondary: '#818CF8',
    previewSecondary: '#818CF8',
    plexusRgb: '203, 213, 225',
    backdropCenter: '#141824',
    backdropGlowAlt: 'rgba(129, 140, 248, 0.08)',
  },
  {
    id: 'nord',
    scheme: 'dark',
    canvas: '#191E28',
    elevated: '#222936',
    raised: '#2B3444',
    line: '#3B4659',
    lineSoft: '#2F3849',
    ink: '#ECEFF4',
    inkMuted: '#B4C0D3',
    inkFaint: '#7D8A9F',
    mint: '#4ADE9A',
    mintHover: '#22C580',
    danger: '#E57373',
    defaultAccent: '#6EC4DB',
    defaultSecondary: '#81A1C1',
    previewSecondary: '#81A1C1',
    plexusRgb: '216, 222, 233',
    backdropCenter: '#202736',
    backdropGlowAlt: 'rgba(129, 161, 193, 0.08)',
  },
  {
    id: 'twilight',
    scheme: 'dark',
    canvas: '#161724',
    elevated: '#1F2133',
    raised: '#292B42',
    line: '#3D405E',
    lineSoft: '#2E314A',
    ink: '#EAEAF4',
    inkMuted: '#ACB0CE',
    inkFaint: '#767B9C',
    mint: '#34D399',
    mintHover: '#10B981',
    danger: '#F87171',
    defaultAccent: '#9D8DF1',
    defaultSecondary: '#7AA2F7',
    previewSecondary: '#7AA2F7',
    plexusRgb: '214, 218, 245',
    backdropCenter: '#1D1E30',
    backdropGlowAlt: 'rgba(122, 162, 247, 0.08)',
  },
  {
    id: 'sage',
    scheme: 'dark',
    canvas: '#111917',
    elevated: '#182421',
    raised: '#21312D',
    line: '#314741',
    lineSoft: '#253632',
    ink: '#ECF3F0',
    inkMuted: '#9FB8B0',
    inkFaint: '#6B857D',
    mint: '#4ADE9A',
    mintHover: '#2AC77E',
    danger: '#F87171',
    defaultAccent: '#4ADE9A',
    defaultSecondary: '#5EEAD4',
    previewSecondary: '#5EEAD4',
    plexusRgb: '209, 232, 224',
    backdropCenter: '#16211E',
    backdropGlowAlt: 'rgba(94, 234, 212, 0.08)',
  },
  {
    id: 'espresso',
    scheme: 'dark',
    canvas: '#171513',
    elevated: '#211E1B',
    raised: '#2C2824',
    line: '#403A34',
    lineSoft: '#312C27',
    ink: '#F5F2EE',
    inkMuted: '#BDB5AC',
    inkFaint: '#857E76',
    mint: '#4ADE80',
    mintHover: '#22C55E',
    danger: '#F87171',
    defaultAccent: '#E5A449',
    defaultSecondary: '#F3C677',
    previewSecondary: '#F3C677',
    plexusRgb: '235, 228, 220',
    backdropCenter: '#1E1B18',
    backdropGlowAlt: 'rgba(243, 198, 119, 0.07)',
  },
  {
    id: 'onyx',
    scheme: 'dark',
    canvas: '#0A0B0E',
    elevated: '#12141A',
    raised: '#1B1E27',
    line: '#2B303D',
    lineSoft: '#1F232D',
    ink: '#F8FAFC',
    inkMuted: '#9EA7B8',
    inkFaint: '#6D7688',
    mint: '#34D399',
    mintHover: '#10B981',
    danger: '#F87171',
    defaultAccent: '#7DD3FC',
    defaultSecondary: '#A5B4FC',
    previewSecondary: '#A5B4FC',
    plexusRgb: '226, 232, 240',
    backdropCenter: '#101218',
    backdropGlowAlt: 'rgba(165, 180, 252, 0.07)',
  },
  {
    id: 'daylight',
    scheme: 'light',
    canvas: '#F2F1EC',
    elevated: '#FFFFFF',
    raised: '#E6E4DC',
    line: '#CFCBC0',
    lineSoft: '#DFDCD2',
    ink: '#1F2329',
    inkMuted: '#575C66',
    inkFaint: '#7E848E',
    mint: '#059669',
    mintHover: '#047857',
    danger: '#DC2626',
    defaultAccent: '#3B82F6',
    defaultSecondary: '#0EA5E9',
    previewSecondary: '#0EA5E9',
    plexusRgb: '51, 65, 85',
    backdropCenter: '#F8F7F3',
    backdropGlowAlt: 'rgba(14, 165, 233, 0.06)',
  },
] as const;

export const ACCENT_SWATCHES = [
  { id: 'blue', color: '#4B7BFF' },
  { id: 'classic', color: '#FF8A33' },
  { id: 'amber', color: '#E5A449' },
  { id: 'mint', color: '#4ADE9A' },
  { id: 'teal', color: '#5EEAD4' },
  { id: 'nord', color: '#6EC4DB' },
  { id: 'sky', color: '#5B9CF6' },
  { id: 'lavender', color: '#9D8DF1' },
  { id: 'indigo', color: '#7C6AF2' },
  { id: 'ice', color: '#7DD3FC' },
  { id: 'pearl', color: '#CBD5E1' },
  { id: 'red', color: '#FF4655' },
  { id: 'gold', color: '#F5C542' },
] as const;

export const SECONDARY_SWATCHES = [
  { id: 'auto', value: 'auto' },
  { id: 'champagne', value: '#F3C677' },
  { id: 'mint', value: '#4ADE9A' },
  { id: 'teal', value: '#5EEAD4' },
  { id: 'ice', value: '#7DD3FC' },
  { id: 'sky', value: '#7AA2F7' },
  { id: 'indigo', value: '#A5B4FC' },
] as const;

/** Палитры блоков HUD: панели, шапка, поля, линии. Акцент задаётся отдельно. */
export const BLOCK_PALETTES = [
  // Carbon — нейтральный графит без оттенка: ровный тёмный фон, сплошные блоки (по умолчанию)
  { id: 'carbon', panel: [28, 29, 33], solid: '#1C1D21', head: [24, 25, 29], tint: [255, 255, 255], canvas: '#141517', raised: '#26272C', line: '#2E3035', lineSoft: '#232428', inkMuted: '#A4A6AD', inkFaint: '#74767D' },
  { id: 'graphite', panel: [27, 37, 50], solid: '#1A2431', head: [20, 28, 39], tint: [150, 185, 225], canvas: '#121A24', raised: '#223042', line: '#30415A', lineSoft: '#253448', inkMuted: '#B7C3D2', inkFaint: '#7F8DA0' },
  { id: 'black', panel: [21, 22, 25], solid: '#16171A', head: [14, 15, 17], tint: [200, 205, 215], canvas: '#0E0F11', raised: '#1F2125', line: '#33363C', lineSoft: '#26282D', inkMuted: '#BDC1C8', inkFaint: '#868B94' },
  { id: 'slate', panel: [26, 36, 48], solid: '#1E2834', head: [24, 32, 42], tint: [176, 198, 220], canvas: '#151C26', raised: '#283444', line: '#3E5166', lineSoft: '#2C3C4E', inkMuted: '#C9D3DE', inkFaint: '#8E9CAF' },
  { id: 'sand', panel: [38, 32, 26], solid: '#28231E', head: [34, 29, 24], tint: [216, 196, 168], canvas: '#1C1814', raised: '#342E28', line: '#514840', lineSoft: '#3C342E', inkMuted: '#D6CDC2', inkFaint: '#9C9286' },
  { id: 'iris', panel: [34, 30, 46], solid: '#24202E', head: [30, 26, 40], tint: [198, 186, 224], canvas: '#17151E', raised: '#302B3C', line: '#4A445C', lineSoft: '#383246', inkMuted: '#D2CADC', inkFaint: '#988EAA' },
] as const;

export type BlockPaletteId = (typeof BLOCK_PALETTES)[number]['id'];

function blockPaletteById(id: string) {
  const legacy: Record<string, string> = { navy: 'slate', olive: 'sand', wine: 'iris' };
  const mapped = legacy[id] ?? id;
  return BLOCK_PALETTES.find((p) => p.id === mapped) ?? BLOCK_PALETTES[0];
}

export interface AppearancePrefs {
  themeId: ThemePresetId;
  accentColor: string;
  secondaryColor: string;
  surfaceStyle: SurfaceStyleId;
  glowLevel: GlowLevelId;
  buttonStyle: ButtonStyleId;
  radius: RadiusPresetId;
  buttonSize: ButtonSizeId;
  buttonCaps: boolean;
  fontStyle: FontStyleId;
  mapId: Cs2MapId;
  blockColor: BlockPaletteId;
  backdropKind: BackdropKind;
  patternId: PatternBackdropId;
  cleanId: CleanBackdropId;
  sceneId: SceneBackdropId;
}

export const DEFAULT_APPEARANCE: AppearancePrefs = {
  themeId: 'classic',
  accentColor: '#4B7BFF',
  secondaryColor: 'auto',
  surfaceStyle: 'flat',
  glowLevel: 'soft',
  buttonStyle: 'solid',
  radius: 'modern',
  buttonSize: 'normal',
  buttonCaps: false,
  fontStyle: 'sans',
  mapId: 'dust2',
  blockColor: 'carbon',
  backdropKind: 'clean',
  patternId: 'aura',
  cleanId: 'plain',
  sceneId: 'night',
};


const RADIUS_MAPS: Record<
  RadiusPresetId,
  { xs: string; sm: string; md: string; lg: string; xl: string; '2xl': string; '3xl': string; btn: string }
> = {
  sharp: { xs: '0px', sm: '0px', md: '1px', lg: '2px', xl: '2px', '2xl': '3px', '3xl': '4px', btn: '0px' },
  modern: { xs: '4px', sm: '6px', md: '8px', lg: '12px', xl: '14px', '2xl': '16px', '3xl': '18px', btn: '12px' },
  pill: { xs: '4px', sm: '6px', md: '12px', lg: '16px', xl: '20px', '2xl': '24px', '3xl': '28px', btn: '9999px' },
};

export function normalizeHex(hex: string, fallback = '#FF8A33'): string {
  const trimmed = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed.toUpperCase();
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHex(hex).slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(r1 + (r2 - r1) * w, g1 + (g2 - g1) * w, b1 + (b2 - b1) * w);
}

export function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function contrastOnAccent(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.34 ? '#111216' : '#FFFFFF';
}

export function getPresetById(id: ThemePresetId): ThemePreset {
  return THEME_PRESETS.find((t) => t.id === id) ?? THEME_PRESETS[0];
}

function loadSavedAppearance(): AppearancePrefs {
  if (typeof window === 'undefined') return DEFAULT_APPEARANCE;
  try {
    const raw = window.localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<AppearancePrefs>;
    // В «Оформлении» остался только цвет: тема, кнопки, углы и шрифт больше не настраиваются,
    // поэтому старые сохранённые значения этих полей игнорируем. Карта выбирается в шапке.
    return {
      ...DEFAULT_APPEARANCE,
      accentColor: parsed.accentColor
        ? normalizeHex(parsed.accentColor, DEFAULT_APPEARANCE.accentColor)
        : DEFAULT_APPEARANCE.accentColor,
      mapId: parsed.mapId && isCs2MapId(parsed.mapId) ? parsed.mapId : DEFAULT_APPEARANCE.mapId,
      blockColor: blockPaletteById(parsed.blockColor ?? DEFAULT_APPEARANCE.blockColor).id,
      backdropKind: parsed.backdropKind && isBackdropKind(parsed.backdropKind) ? parsed.backdropKind : DEFAULT_APPEARANCE.backdropKind,
      patternId: parsed.patternId && isPatternBackdropId(parsed.patternId) ? parsed.patternId : DEFAULT_APPEARANCE.patternId,
      cleanId: parsed.cleanId && isCleanBackdropId(parsed.cleanId) ? parsed.cleanId : DEFAULT_APPEARANCE.cleanId,
      sceneId: parsed.sceneId && isSceneBackdropId(parsed.sceneId) ? parsed.sceneId : DEFAULT_APPEARANCE.sceneId,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

function saveAppearance(prefs: AppearancePrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore storage quota errors */
  }
}

export function applyAppearanceToDom(prefs: AppearancePrefs): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const theme = getPresetById(prefs.themeId);
  const accent = normalizeHex(prefs.accentColor, theme.defaultAccent);
  const isDual = prefs.secondaryColor !== 'auto';
  const secondaryHex = isDual ? normalizeHex(prefs.secondaryColor, accent) : mixHex(accent, '#000000', 0.24);
  const accentHover = mixHex(accent, theme.scheme === 'light' ? '#000000' : '#FFFFFF', 0.16);
  const accentLight = isDual ? mixHex(accent, secondaryHex, 0.35) : mixHex(accent, '#FFFFFF', 0.45);
  const accentDeep = isDual ? mixHex(secondaryHex, '#000000', 0.14) : mixHex(accent, '#000000', 0.26);
  const btnMid = isDual ? accent : mixHex(accent, '#FFFFFF', 0.16);
  const btnEnd = isDual ? secondaryHex : mixHex(accent, '#000000', 0.2);
  const onAccent = contrastOnAccent(accent);

  const [ar, ag, ab] = hexToRgb(accent);
  const [sr, sg, sb] = hexToRgb(secondaryHex);
  const [mr, mg, mb] = hexToRgb(theme.mint);
  const radii = RADIUS_MAPS[prefs.radius];

  const glowMult = prefs.glowLevel === 'soft' ? 0.52 : prefs.glowLevel === 'vivid' ? 1.5 : 1;
  const kickGlowAlpha = Math.min(0.58, (theme.scheme === 'light' ? 0.24 : 0.3) * glowMult);
  const mintGlowAlpha = Math.min(0.55, 0.3 * glowMult);
  const bgAlpha = Math.min(0.24, (theme.scheme === 'light' ? 0.08 : 0.11) * glowMult);
  const bgAltAlpha = Math.min(0.18, (theme.scheme === 'light' ? 0.06 : 0.08) * glowMult);

  const isUntouchedClassicGlow =
    theme.id === 'classic' &&
    accent === theme.defaultAccent &&
    !isDual &&
    prefs.glowLevel === 'normal' &&
    Boolean(theme.backdropGlow);

  root.dataset.stvTheme = theme.id;
  root.dataset.stvScheme = theme.scheme;
  root.dataset.stvSurface = prefs.surfaceStyle;
  root.dataset.stvGlow = prefs.glowLevel;
  root.dataset.stvBtn = prefs.buttonStyle;
  root.dataset.stvRadius = prefs.radius;
  root.dataset.stvBtnSize = prefs.buttonSize;
  root.dataset.stvCaps = prefs.buttonCaps ? 'on' : 'off';
  root.dataset.stvFont = prefs.fontStyle;
  root.dataset.stvMap = prefs.mapId;
  root.style.colorScheme = theme.scheme;

  const fontStack =
    prefs.fontStyle === 'mono'
      ? "'JetBrains Mono', ui-monospace, monospace"
      : "'Manrope', system-ui, -apple-system, 'Segoe UI', sans-serif";

  const vars: Record<string, string> = {
    '--color-canvas': theme.canvas,
    '--color-dusk': theme.canvas,
    '--color-elevated': theme.elevated,
    '--color-plum': theme.elevated,
    '--color-raised': theme.raised,
    '--color-veil': theme.raised,
    '--color-line': theme.line,
    '--color-line-soft': theme.lineSoft,
    '--color-ink': theme.ink,
    '--color-mist': theme.ink,
    '--color-ink-muted': theme.inkMuted,
    '--color-haze': theme.inkMuted,
    '--color-ink-faint': theme.inkFaint,
    '--color-shade': theme.inkFaint,
    '--color-mint': theme.mint,
    '--color-mint-hover': theme.mintHover,
    '--color-mint-soft': `rgba(${mr}, ${mg}, ${mb}, 0.14)`,
    '--color-mint-glow': `rgba(${mr}, ${mg}, ${mb}, ${mintGlowAlpha.toFixed(2)})`,
    '--color-danger': theme.danger,
    '--color-rose': theme.danger,
    '--color-danger-soft': rgba(theme.danger, 0.14),
    '--color-kick': accent,
    '--color-peach': accent,
    '--color-kick-hover': accentHover,
    '--color-kick-soft': `rgba(${ar}, ${ag}, ${ab}, ${theme.scheme === 'light' ? '0.13' : '0.15'})`,
    '--color-kick-glow': `rgba(${ar}, ${ag}, ${ab}, ${kickGlowAlpha.toFixed(2)})`,
    '--stv-accent-rgb': `${ar}, ${ag}, ${ab}`,
    '--stv-secondary-rgb': `${sr}, ${sg}, ${sb}`,
    '--stv-accent-light': accentLight,
    '--stv-accent-mid': btnMid,
    '--stv-accent-end': btnEnd,
    '--stv-accent-deep': accentDeep,
    '--stv-btn-grad': `linear-gradient(135deg, ${btnMid} 0%, ${accent} 52%, ${btnEnd} 100%)`,
    '--stv-on-accent': onAccent,
    '--stv-backdrop-center': theme.backdropCenter,
    '--stv-backdrop-glow': isUntouchedClassicGlow
      ? (theme.backdropGlow as string)
      : `rgba(${ar}, ${ag}, ${ab}, ${bgAlpha.toFixed(2)})`,
    '--stv-backdrop-glow-alt': isUntouchedClassicGlow
      ? theme.backdropGlowAlt
      : `rgba(${sr}, ${sg}, ${sb}, ${bgAltAlpha.toFixed(2)})`,
    '--stv-plexus-rgb': theme.plexusRgb,
    '--font-sans': fontStack,
    '--font-display': fontStack,
    '--font-ui': fontStack,
    '--font-num': prefs.fontStyle === 'mono' ? fontStack : "'Manrope', system-ui, -apple-system, 'Segoe UI', sans-serif",
    '--radius-xs': radii.xs,
    '--radius-sm': radii.sm,
    '--radius-md': radii.md,
    '--radius-lg': radii.lg,
    '--radius-xl': radii.xl,
    '--radius-2xl': radii['2xl'],
    '--radius-3xl': radii['3xl'],
    '--stv-btn-radius': radii.btn,
  };

  // Палитра блоков перекрывает поверхности темы и HUD-переменные из index.css
  const block = blockPaletteById(prefs.blockColor);
  const tint = block.tint.join(', ');
  const canvasRgb = hexToRgb(block.canvas).join(', ');
  Object.assign(vars, {
    '--color-canvas': block.canvas,
    '--color-dusk': block.canvas,
    '--color-elevated': block.solid,
    '--color-plum': block.solid,
    '--color-raised': block.raised,
    '--color-veil': block.raised,
    '--color-line': block.line,
    '--color-line-soft': block.lineSoft,
    '--color-ink-muted': block.inkMuted,
    '--color-haze': block.inkMuted,
    '--color-ink-faint': block.inkFaint,
    '--color-shade': block.inkFaint,
    '--hud-bg': `rgba(${block.panel.join(', ')}, 0.84)`,
    '--hud-bg-solid': block.solid,
    '--hud-bg-head': `rgba(${block.head.join(', ')}, 0.92)`,
    '--hud-bg-2': `rgba(${tint}, 0.055)`,
    '--hud-bg-3': `rgba(${tint}, 0.1)`,
    '--hud-field': `rgba(${canvasRgb}, 0.5)`,
    '--hud-line': `rgba(${tint}, 0.13)`,
    '--hud-line-strong': `rgba(${tint}, 0.28)`,
    '--hud-shade-rgb': canvasRgb,
  });
  root.dataset.stvBlock = block.id;

  for (const [key, val] of Object.entries(vars)) {
    root.style.setProperty(key, val);
  }

  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', block.canvas);
  }
}

export function hydrateAppearanceFromStorage(): AppearancePrefs {
  const initial = loadSavedAppearance();
  applyAppearanceToDom(initial);
  return initial;
}

interface AppearanceStore extends AppearancePrefs {
  isModalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  applyThemePreset: (themeId: ThemePresetId) => void;
  setAccentColor: (color: string) => void;
  setSecondaryColor: (color: string) => void;
  setSurfaceStyle: (surfaceStyle: SurfaceStyleId) => void;
  setGlowLevel: (glowLevel: GlowLevelId) => void;
  setButtonStyle: (buttonStyle: ButtonStyleId) => void;
  setRadius: (radius: RadiusPresetId) => void;
  setButtonSize: (buttonSize: ButtonSizeId) => void;
  setButtonCaps: (buttonCaps: boolean) => void;
  setFontStyle: (fontStyle: FontStyleId) => void;
  setMapId: (mapId: Cs2MapId) => void;
  setBlockColor: (blockColor: BlockPaletteId) => void;
  chooseBackdrop: (
    patch: Partial<
      Pick<AppearancePrefs, 'backdropKind' | 'patternId' | 'cleanId' | 'sceneId' | 'mapId'>
    >,
  ) => void;
  resetAppearance: () => void;
}

const initialPrefs = loadSavedAppearance();

function commitPrefs(next: AppearancePrefs): AppearancePrefs {
  saveAppearance(next);
  applyAppearanceToDom(next);
  return next;
}

function extractPrefs(s: AppearanceStore): AppearancePrefs {
  return {
    themeId: s.themeId,
    accentColor: s.accentColor,
    secondaryColor: s.secondaryColor,
    surfaceStyle: s.surfaceStyle,
    glowLevel: s.glowLevel,
    buttonStyle: s.buttonStyle,
    radius: s.radius,
    buttonSize: s.buttonSize,
    buttonCaps: s.buttonCaps,
    fontStyle: s.fontStyle,
    mapId: s.mapId,
    blockColor: s.blockColor,
    backdropKind: s.backdropKind,
    patternId: s.patternId,
    cleanId: s.cleanId,
    sceneId: s.sceneId,
  };
}

export const useAppearanceStore = create<AppearanceStore>((set, get) => ({
  ...initialPrefs,
  isModalOpen: false,
  openModal: () => set({ isModalOpen: true }),
  closeModal: () => set({ isModalOpen: false }),
  applyThemePreset: (themeId) => {
    const preset = getPresetById(themeId);
    const cur = extractPrefs(get());
    set(
      commitPrefs({
        ...cur,
        themeId,
        accentColor: preset.defaultAccent,
        secondaryColor: preset.defaultSecondary,
      }),
    );
  },
  setAccentColor: (accentColor) => {
    const cur = extractPrefs(get());
    const normalized = normalizeHex(accentColor, getPresetById(cur.themeId).defaultAccent);
    set(commitPrefs({ ...cur, accentColor: normalized }));
  },
  setSecondaryColor: (secondaryColor) => {
    const cur = extractPrefs(get());
    const next = secondaryColor === 'auto' ? 'auto' : normalizeHex(secondaryColor, cur.accentColor);
    set(commitPrefs({ ...cur, secondaryColor: next }));
  },
  setSurfaceStyle: (surfaceStyle) => {
    set(commitPrefs({ ...extractPrefs(get()), surfaceStyle }));
  },
  setGlowLevel: (glowLevel) => {
    set(commitPrefs({ ...extractPrefs(get()), glowLevel }));
  },
  setButtonStyle: (buttonStyle) => {
    set(commitPrefs({ ...extractPrefs(get()), buttonStyle }));
  },
  setRadius: (radius) => {
    set(commitPrefs({ ...extractPrefs(get()), radius }));
  },
  setButtonSize: (buttonSize) => {
    set(commitPrefs({ ...extractPrefs(get()), buttonSize }));
  },
  setButtonCaps: (buttonCaps) => {
    set(commitPrefs({ ...extractPrefs(get()), buttonCaps }));
  },
  setFontStyle: (fontStyle) => {
    set(commitPrefs({ ...extractPrefs(get()), fontStyle }));
  },
  setMapId: (mapId) => {
    set(commitPrefs({ ...extractPrefs(get()), mapId, backdropKind: 'map' }));
  },
  chooseBackdrop: (patch) => {
    set(commitPrefs({ ...extractPrefs(get()), ...patch }));
  },
  setBlockColor: (blockColor) => {
    set(commitPrefs({ ...extractPrefs(get()), blockColor }));
  },
  resetAppearance: () => {
    set(commitPrefs(DEFAULT_APPEARANCE));
  },
}));
