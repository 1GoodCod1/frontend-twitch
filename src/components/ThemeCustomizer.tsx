import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  ACCENT_SWATCHES,
  DEFAULT_APPEARANCE,
  SECONDARY_SWATCHES,
  THEME_PRESETS,
  useAppearanceStore,
  type ButtonSizeId,
  type ButtonStyleId,
  type FontStyleId,
  type GlowLevelId,
  type RadiusPresetId,
  type SurfaceStyleId,
} from '../store/appearanceStore';
import { StrogoLogo } from './StrogoLogo';

function PaletteTriggerIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3a9 9 0 0 0 0 18c1.1 0 1.85-.72 1.85-1.65 0-.45-.18-.85-.48-1.15-.3-.3-.44-.7-.38-1.12.14-.88.94-1.48 1.86-1.48H16.5A4.5 4.5 0 0 0 21 11.1C21 6.45 16.97 3 12 3Z"
      />
      <circle cx="8" cy="10.5" r="1.15" fill="var(--color-kick)" stroke="none" />
      <circle cx="11.5" cy="7.5" r="1.15" fill="var(--stv-accent-end)" stroke="none" />
      <circle cx="15.5" cy="9.5" r="1.15" fill="var(--color-mint)" stroke="none" />
    </svg>
  );
}

export function ThemeCustomizerButton({
  className = '',
  showLabel = true,
}: {
  className?: string;
  showLabel?: boolean;
}) {
  const { t } = useTranslation();
  const openModal = useAppearanceStore((s) => s.openModal);
  const accentColor = useAppearanceStore((s) => s.accentColor);
  const secondaryColor = useAppearanceStore((s) => s.secondaryColor);

  const badgeGradient =
    secondaryColor === 'auto'
      ? accentColor
      : `linear-gradient(135deg, ${accentColor}, ${secondaryColor})`;

  return (
    <button
      type="button"
      onClick={openModal}
      title={t('appearance.buttonTitle')}
      aria-label={t('appearance.buttonTitle')}
      className={`group inline-flex h-8 shrink-0 items-center justify-center gap-2 rounded-[8px] border border-line bg-elevated/95 px-2.5 sm:px-3 text-xs font-semibold text-ink shadow-sm transition-all hover:border-kick/75 hover:bg-raised hover:shadow-[0_0_16px_-4px_var(--color-kick-glow)] active:scale-95 ${className}`}
    >
      <PaletteTriggerIcon className="h-4 w-4 shrink-0 text-ink transition-colors group-hover:text-kick" />
      {showLabel && (
        <>
          <span className="hidden sm:inline whitespace-nowrap">{t('appearance.buttonFull')}</span>
          <span className="sm:hidden whitespace-nowrap">{t('appearance.buttonShort')}</span>
        </>
      )}
      <span
        className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/30"
        style={{ background: badgeGradient }}
        aria-hidden
      />
    </button>
  );
}

const CORNER_SHAPES: readonly { id: RadiusPresetId; labelKey: string; path: string }[] = [
  { id: 'sharp', labelKey: 'appearance.radiusSharp', path: 'M4 16V4h12' },
  { id: 'modern', labelKey: 'appearance.radiusModern', path: 'M4 16V9a5 5 0 0 1 5-5h7' },
  { id: 'pill', labelKey: 'appearance.radiusPill', path: 'M4 16v-2a10 10 0 0 1 10-10h2' },
];

const BUTTON_STYLES: readonly { id: ButtonStyleId; labelKey: string }[] = [
  { id: 'glow', labelKey: 'appearance.btnGlow' },
  { id: 'solid', labelKey: 'appearance.btnSolid' },
  { id: 'outline', labelKey: 'appearance.btnOutline' },
  { id: 'arcade', labelKey: 'appearance.btnArcade' },
];

const BUTTON_SIZES: readonly { id: ButtonSizeId; labelKey: string }[] = [
  { id: 'compact', labelKey: 'appearance.sizeCompact' },
  { id: 'normal', labelKey: 'appearance.sizeNormal' },
  { id: 'large', labelKey: 'appearance.sizeLarge' },
];

const SURFACE_STYLES: readonly { id: SurfaceStyleId; labelKey: string }[] = [
  { id: 'standard', labelKey: 'appearance.surface_standard' },
  { id: 'glass', labelKey: 'appearance.surface_glass' },
  { id: 'neon', labelKey: 'appearance.surface_neon' },
  { id: 'flat', labelKey: 'appearance.surface_flat' },
];

const GLOW_LEVELS: readonly { id: GlowLevelId; labelKey: string }[] = [
  { id: 'soft', labelKey: 'appearance.glow_soft' },
  { id: 'normal', labelKey: 'appearance.glow_normal' },
  { id: 'vivid', labelKey: 'appearance.glow_vivid' },
];

const FONT_STYLES: readonly { id: FontStyleId; labelKey: string }[] = [
  { id: 'sans', labelKey: 'appearance.font_sans' },
  { id: 'mono', labelKey: 'appearance.font_mono' },
];

/* Uses fixed pixel corner radii (rounded-[8px]) so user's Pill corner setting never squishes settings controls */
function SegChoiceButton({
  active,
  onClick,
  children,
  className = '',
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-[8px] border px-2.5 py-2 text-xs font-semibold transition-all ${
        active
          ? 'border-kick bg-elevated text-ink ring-1 ring-kick/60 shadow-[0_4px_14px_-6px_var(--color-kick-glow)]'
          : 'border-line bg-raised/75 text-ink-muted hover:border-ink-faint hover:text-ink'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function ThemeCustomizerModal() {
  const { t } = useTranslation();
  const {
    isModalOpen,
    closeModal,
    themeId,
    accentColor,
    secondaryColor,
    surfaceStyle,
    glowLevel,
    buttonStyle,
    radius,
    buttonSize,
    buttonCaps,
    fontStyle,
    applyThemePreset,
    setAccentColor,
    setSecondaryColor,
    setSurfaceStyle,
    setGlowLevel,
    setButtonStyle,
    setRadius,
    setButtonSize,
    setButtonCaps,
    setFontStyle,
    resetAppearance,
  } = useAppearanceStore();

  const [hexDraft, setHexDraft] = useState(accentColor);
  const colorInputRef = useRef<HTMLInputElement>(null);
  const secondaryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setHexDraft(accentColor);
  }, [accentColor]);

  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, closeModal]);

  if (!isModalOpen) return null;

  const isDefault =
    themeId === DEFAULT_APPEARANCE.themeId &&
    accentColor === DEFAULT_APPEARANCE.accentColor &&
    secondaryColor === DEFAULT_APPEARANCE.secondaryColor &&
    surfaceStyle === DEFAULT_APPEARANCE.surfaceStyle &&
    glowLevel === DEFAULT_APPEARANCE.glowLevel &&
    buttonStyle === DEFAULT_APPEARANCE.buttonStyle &&
    radius === DEFAULT_APPEARANCE.radius &&
    buttonSize === DEFAULT_APPEARANCE.buttonSize &&
    buttonCaps === DEFAULT_APPEARANCE.buttonCaps &&
    fontStyle === DEFAULT_APPEARANCE.fontStyle;

  const commitHexDraft = (val: string) => {
    setHexDraft(val);
    const cleaned = val.startsWith('#') ? val : `#${val}`;
    if (/^#[0-9a-fA-F]{6}$/.test(cleaned) || /^#[0-9a-fA-F]{3}$/.test(cleaned)) {
      setAccentColor(cleaned);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[140] flex justify-end">
      <button
        type="button"
        aria-label={t('common.close')}
        onClick={closeModal}
        className="fixed inset-0 bg-black/30 backdrop-blur-[1px] transition-opacity"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t('appearance.title')}
        className="relative z-10 flex h-full w-full md:max-w-[720px] xl:max-w-[800px] flex-col border-l border-line bg-elevated/[0.97] text-ink shadow-[-28px_0_72px_-20px_rgba(0,0,0,0.68)] backdrop-blur-xl"
      >
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6"
          style={{
            backgroundImage: 'linear-gradient(90deg, rgba(var(--stv-accent-rgb), 0.1) 0%, transparent 55%)',
          }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <PaletteTriggerIcon className="h-4 w-4 text-kick" />
              <p className="font-num text-[11px] font-bold uppercase tracking-[0.16em] text-kick">
                {t('appearance.kicker')}
              </p>
            </div>
            <h2 className="mt-0.5 truncate text-lg font-bold tracking-tight text-ink">
              {t('appearance.title')}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-[7px] border border-line bg-raised/90 px-2.5 py-1 font-num text-[11px] font-semibold text-ink-muted">
              <span className="h-2 w-2 rounded-full" style={{ background: 'var(--stv-btn-grad)' }} />
              {t(`appearance.themeShort_${themeId}`)}
            </span>

            {!isDefault && (
              <button
                type="button"
                onClick={resetAppearance}
                className="rounded-[8px] border border-line bg-raised px-3 py-1.5 text-xs font-semibold text-ink-muted transition-colors hover:border-kick/60 hover:text-ink"
              >
                {t('appearance.reset')}
              </button>
            )}

            <button
              type="button"
              onClick={closeModal}
              aria-label={t('common.close')}
              className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-line bg-raised/85 text-ink-muted transition-colors hover:border-kick/60 hover:text-ink"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="vl-scroll flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* 1. Eye-friendly curated themes (4x2) */}
          <section>
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-ink">
                {t('appearance.sectionTheme')}
              </span>
              <span className="font-num text-xs font-medium text-ink-muted">
                {t(`appearance.theme_${themeId}`)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {THEME_PRESETS.map((preset) => {
                const active = themeId === preset.id;
                const spotLeft = preset.backdropGlow ?? `${preset.defaultAccent}2e`;
                const gradCss = `linear-gradient(135deg, ${preset.defaultAccent} 0%, ${preset.previewSecondary} 100%)`;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyThemePreset(preset.id)}
                    aria-pressed={active}
                    className={`group flex flex-col overflow-hidden rounded-[12px] border text-left transition-all ${
                      active
                        ? 'border-kick ring-2 ring-kick/65 shadow-[0_6px_20px_-6px_var(--color-kick-glow)]'
                        : 'border-line hover:border-ink-faint'
                    }`}
                  >
                    <div
                      className="relative flex h-[62px] w-full flex-col justify-between p-2"
                      style={{
                        backgroundColor: preset.canvas,
                        backgroundImage: `radial-gradient(circle at 18% 15%, ${spotLeft}, transparent 68%), radial-gradient(circle at 86% 88%, ${preset.backdropGlowAlt}, transparent 68%)`,
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="h-1.5 w-8 rounded-full"
                          style={{ backgroundColor: preset.ink, opacity: 0.72 }}
                        />
                        <span className="flex items-center gap-1">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: preset.defaultAccent }} />
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: preset.previewSecondary }} />
                        </span>
                      </div>

                      <div
                        className="flex items-center justify-between rounded-[6px] border px-2 py-1.5"
                        style={{
                          backgroundColor: preset.elevated,
                          borderColor: preset.line,
                        }}
                      >
                        <div className="space-y-1">
                          <div className="h-1.5 w-10 rounded-full" style={{ background: gradCss }} />
                          <div
                            className="h-1 w-7 rounded-full"
                            style={{ backgroundColor: preset.inkMuted, opacity: 0.55 }}
                          />
                        </div>
                        <span className="h-3 w-5 rounded-[3px]" style={{ background: gradCss }} />
                      </div>
                    </div>

                    <div
                      className={`flex items-center justify-between px-2.5 py-2 text-[11px] font-semibold ${
                        active ? 'bg-raised text-ink' : 'bg-raised/65 text-ink-muted group-hover:text-ink'
                      }`}
                    >
                      <span className="truncate">{t(`appearance.themeShort_${preset.id}`)}</span>
                      {active && (
                        <span className="ml-1.5 h-2 w-2 shrink-0 rounded-full bg-kick shadow-[0_0_8px_var(--color-kick)]" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Two-Column Studio Workspace */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.08fr_0.92fr]">
            {/* LEFT COLUMN: Colors + Button Customization */}
            <div className="space-y-4">
              <section className="space-y-4 rounded-[12px] border border-line bg-raised/55 p-4">
                <div>
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-[0.1em] text-ink">
                      {t('appearance.sectionAccent')}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={hexDraft}
                        maxLength={7}
                        onChange={(e) => commitHexDraft(e.target.value)}
                        onBlur={() => setHexDraft(accentColor)}
                        aria-label="HEX"
                        className="w-[82px] rounded-[7px] border border-line bg-elevated px-2 py-1 text-center font-num text-xs font-semibold uppercase text-ink outline-none focus:border-kick"
                      />
                      <input
                        ref={colorInputRef}
                        type="color"
                        value={accentColor}
                        onChange={(e) => setAccentColor(e.target.value)}
                        className="sr-only"
                        tabIndex={-1}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-6 gap-2">
                    {ACCENT_SWATCHES.map((sw) => {
                      const active = accentColor.toUpperCase() === sw.color.toUpperCase();
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => setAccentColor(sw.color)}
                          title={sw.color}
                          aria-label={sw.color}
                          aria-pressed={active}
                          className={`h-8 rounded-[8px] border transition-transform hover:scale-105 ${
                            active
                              ? 'scale-105 border-ink ring-2 ring-ink/60 shadow-md'
                              : 'border-black/25'
                          }`}
                          style={{ backgroundColor: sw.color }}
                        />
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => colorInputRef.current?.click()}
                      title={t('appearance.customColor')}
                      aria-label={t('appearance.customColor')}
                      className="flex h-8 items-center justify-center rounded-[8px] border border-line bg-elevated text-ink transition-colors hover:border-kick"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9}>
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                        />
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="border-t border-line-soft pt-3.5">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-ink-muted">
                      {t('appearance.sectionSecondary')}
                    </span>
                    <span
                      className="h-2.5 w-16 rounded-full border border-white/15"
                      style={{ background: 'var(--stv-btn-grad)' }}
                      aria-hidden
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {SECONDARY_SWATCHES.map((sw) => {
                      const isAuto = sw.value === 'auto';
                      const active = isAuto
                        ? secondaryColor === 'auto'
                        : secondaryColor.toUpperCase() === sw.value.toUpperCase();
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => setSecondaryColor(sw.value)}
                          aria-pressed={active}
                          title={sw.value}
                          className={`h-7 rounded-[7px] border text-[11px] font-semibold transition-all ${
                            isAuto ? 'px-2.5' : 'w-7'
                          } ${
                            active
                              ? 'border-kick bg-elevated text-ink ring-1 ring-kick/60'
                              : 'border-line bg-elevated/60 text-ink-muted hover:text-ink'
                          }`}
                          style={isAuto ? undefined : { backgroundColor: sw.value }}
                        >
                          {isAuto ? t('appearance.secondaryAuto') : null}
                        </button>
                      );
                    })}
                    <input
                      ref={secondaryInputRef}
                      type="color"
                      value={secondaryColor === 'auto' ? accentColor : secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="sr-only"
                      tabIndex={-1}
                    />
                    <button
                      type="button"
                      onClick={() => secondaryInputRef.current?.click()}
                      title={t('appearance.customSecondary')}
                      aria-label={t('appearance.customSecondary')}
                      className="flex h-7 w-7 items-center justify-center rounded-[7px] border border-line bg-elevated text-ink-muted transition-colors hover:border-kick hover:text-ink"
                    >
                      +
                    </button>
                  </div>
                </div>
              </section>

              <section className="space-y-4 rounded-[12px] border border-line bg-raised/55 p-4">
                <div>
                  <span className="mb-2.5 block text-xs font-bold uppercase tracking-[0.1em] text-ink">
                    {t('appearance.sectionButtons')}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {BUTTON_STYLES.map((st) => (
                      <SegChoiceButton
                        key={st.id}
                        active={buttonStyle === st.id}
                        onClick={() => setButtonStyle(st.id)}
                        className="flex items-center justify-between gap-2 text-left"
                      >
                        <span className="truncate">{t(st.labelKey)}</span>
                        <span
                          className="h-4 w-7 shrink-0 rounded-[4px]"
                          style={
                            st.id === 'glow'
                              ? {
                                  background: 'var(--stv-btn-grad)',
                                  boxShadow: '0 0 10px var(--color-kick-glow)',
                                }
                              : st.id === 'solid'
                                ? { backgroundColor: 'var(--color-kick)' }
                                : st.id === 'outline'
                                  ? {
                                      border: '1.5px solid var(--color-kick)',
                                      backgroundColor: 'var(--color-kick-soft)',
                                    }
                                  : {
                                      backgroundColor: 'var(--color-kick)',
                                      borderBottom: '3px solid var(--stv-accent-deep)',
                                    }
                          }
                          aria-hidden
                        />
                      </SegChoiceButton>
                    ))}
                  </div>
                </div>

                {/* Spacious Corner Row + Separate Size & Case Row so labels never collide */}
                <div className="space-y-3 border-t border-line-soft pt-3.5">
                  <div>
                    <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                      {t('appearance.sectionRadius')}
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {CORNER_SHAPES.map((c) => (
                        <SegChoiceButton
                          key={c.id}
                          active={radius === c.id}
                          onClick={() => setRadius(c.id)}
                          className="flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs"
                        >
                          <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" d={c.path} />
                          </svg>
                          <span className="truncate">{t(c.labelKey)}</span>
                        </SegChoiceButton>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                        {t('appearance.sectionSize')}
                      </span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {BUTTON_SIZES.map((sz) => (
                          <SegChoiceButton
                            key={sz.id}
                            active={buttonSize === sz.id}
                            onClick={() => setButtonSize(sz.id)}
                            className="flex h-[38px] items-center justify-center font-num text-xs font-bold"
                          >
                            {t(sz.labelKey)}
                          </SegChoiceButton>
                        ))}
                      </div>
                    </div>

                    <div>
                      <span className="mb-1.5 block text-[11px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                        {t('appearance.sectionCaps')}
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <SegChoiceButton
                          active={!buttonCaps}
                          onClick={() => setButtonCaps(false)}
                          className="flex h-[38px] items-center justify-center text-xs"
                        >
                          {t('appearance.capsNormal')}
                        </SegChoiceButton>
                        <SegChoiceButton
                          active={buttonCaps}
                          onClick={() => setButtonCaps(true)}
                          className="flex h-[38px] items-center justify-center text-xs tracking-wider"
                        >
                          {t('appearance.capsUpper')}
                        </SegChoiceButton>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            </div>

            {/* RIGHT COLUMN: Live Preview + Materials + Glow + Font */}
            <div className="space-y-4">
              <section
                className="relative overflow-hidden rounded-[12px] border border-line p-4"
                style={{
                  backgroundColor: 'var(--color-canvas)',
                  backgroundImage: [
                    'radial-gradient(ellipse 65% 55% at 15% 0%, var(--stv-backdrop-glow) 0%, transparent 72%)',
                    'radial-gradient(ellipse 60% 50% at 90% 100%, var(--stv-backdrop-glow-alt) 0%, transparent 72%)',
                  ].join(', '),
                }}
              >
                <div className="relative z-10">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="font-num text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                      {t('appearance.liveCheck')}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-mint-soft px-2 py-0.5 font-num text-[10px] font-bold uppercase text-mint">
                      <span className="h-1.5 w-1.5 rounded-full bg-mint" />
                      {t('appearance.sampleLive')}
                    </span>
                  </div>

                  {/* Preview Card uses themed .stv-card & rounded-lg */}
                  <div className="stv-card space-y-3 rounded-lg border border-line/80 bg-plum/85 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <StrogoLogo size="sm" />
                      <span className="text-xs font-semibold text-ink">{t('appearance.sampleTitle')}</span>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-raised">
                      <div className="h-full w-2/3 rounded-full" style={{ background: 'var(--stv-btn-grad)' }} />
                    </div>

                    <input
                      type="text"
                      readOnly
                      value={t('appearance.sampleInput')}
                      tabIndex={-1}
                      className="stv-field w-full rounded-md border border-line bg-veil/80 px-3 py-1.5 text-xs text-ink-muted outline-none"
                    />

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button type="button" className="stv-btn-primary px-3.5 py-2 text-xs font-bold">
                        {t('appearance.samplePrimary')}
                      </button>
                      <button type="button" className="stv-btn-ghost px-3 py-2 text-xs font-medium">
                        {t('appearance.sampleSecondary')}
                      </button>
                      <button type="button" className="stv-btn-success px-3.5 py-2 text-xs font-bold">
                        {t('appearance.sampleSuccess')}
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              <section className="space-y-3.5 rounded-[12px] border border-line bg-raised/55 p-4">
                <div>
                  <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.09em] text-ink">
                    {t('appearance.sectionSurface')}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SURFACE_STYLES.map((sf) => (
                      <SegChoiceButton
                        key={sf.id}
                        active={surfaceStyle === sf.id}
                        onClick={() => setSurfaceStyle(sf.id)}
                      >
                        {t(sf.labelKey)}
                      </SegChoiceButton>
                    ))}
                  </div>
                </div>

                <div className="border-t border-line-soft pt-3">
                  <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.09em] text-ink">
                    {t('appearance.sectionGlow')}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {GLOW_LEVELS.map((gl) => (
                      <SegChoiceButton
                        key={gl.id}
                        active={glowLevel === gl.id}
                        onClick={() => setGlowLevel(gl.id)}
                      >
                        {t(gl.labelKey)}
                      </SegChoiceButton>
                    ))}
                  </div>
                </div>

                <div className="border-t border-line-soft pt-3">
                  <span className="mb-2 block text-[11px] font-bold uppercase tracking-[0.09em] text-ink">
                    {t('appearance.sectionFont')}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {FONT_STYLES.map((ft) => (
                      <SegChoiceButton
                        key={ft.id}
                        active={fontStyle === ft.id}
                        onClick={() => setFontStyle(ft.id)}
                        className={`py-2 text-xs ${ft.id === 'mono' ? 'font-mono' : ''}`}
                      >
                        {t(ft.labelKey)}
                      </SegChoiceButton>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>
      </aside>
    </div>,
    document.body,
  );
}
