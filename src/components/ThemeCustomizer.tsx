import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ACCENT_SWATCHES, BLOCK_PALETTES, DEFAULT_APPEARANCE, useAppearanceStore } from '../store/appearanceStore';
import { BackdropSections } from './maps/BackdropSections';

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
  variant = 'default',
}: {
  className?: string;
  showLabel?: boolean;
  /** hud — вид для шапки панели стримера, bare — значок без подложки (публичная шапка) */
  variant?: 'default' | 'hud' | 'bare';
}) {
  const { t } = useTranslation();
  const openModal = useAppearanceStore((s) => s.openModal);
  const accentColor = useAppearanceStore((s) => s.accentColor);
  const secondaryColor = useAppearanceStore((s) => s.secondaryColor);

  const badgeGradient =
    secondaryColor === 'auto' ? accentColor : `linear-gradient(135deg, ${accentColor}, ${secondaryColor})`;

  if (variant === 'bare') {
    return (
      <button
        type="button"
        onClick={openModal}
        title={t('hud.colorTitle')}
        aria-label={t('hud.colorTitle')}
        className={`flex h-9 shrink-0 items-center gap-2 rounded-xl px-2.5 text-haze transition-colors hover:bg-white/[0.06] hover:text-mist ${className}`}
      >
        <PaletteTriggerIcon className="h-4 w-4 shrink-0" />
        <span className="hidden text-[13px] font-medium lg:inline">{t('hud.colorShort')}</span>
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/20"
          style={{ background: accentColor }}
          aria-hidden
        />
      </button>
    );
  }

  if (variant === 'hud') {
    return (
      <button
        type="button"
        onClick={openModal}
        title={t('hud.colorTitle')}
        aria-label={t('hud.colorTitle')}
        className={`flex h-9 shrink-0 items-center gap-2 rounded-xl bg-[var(--hud-bg-3)] px-3 text-haze transition-opacity hover:opacity-90 hover:text-mist ${className}`}
      >
        <span className="h-3.5 w-3.5 shrink-0 rounded-md" style={{ background: accentColor }} aria-hidden />
        {showLabel && <span className="hidden text-[13px] font-semibold sm:inline">{t('hud.colorShort')}</span>}
      </button>
    );
  }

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

/** «Оформление»: цвет блоков (5 палитр) и цвет акцента. Остальное задаёт HUD-тема. */
export function ThemeCustomizerModal() {
  const { t } = useTranslation();
  const { isModalOpen, closeModal, accentColor, setAccentColor, blockColor, setBlockColor } = useAppearanceStore();
  const [hexDraft, setHexDraft] = useState(accentColor);
  const colorInputRef = useRef<HTMLInputElement>(null);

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
    accentColor.toUpperCase() === DEFAULT_APPEARANCE.accentColor.toUpperCase() &&
    blockColor === DEFAULT_APPEARANCE.blockColor;

  const commitHexDraft = (val: string) => {
    setHexDraft(val);
    const cleaned = val.startsWith('#') ? val : `#${val}`;
    if (/^#[0-9a-fA-F]{6}$/.test(cleaned) || /^#[0-9a-fA-F]{3}$/.test(cleaned)) {
      setAccentColor(cleaned);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={closeModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('hud.colorTitle')}
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-[var(--hud-bg-solid)] font-sans shadow-[0_40px_90px_-25px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 px-6 pt-5 pb-2">
          <div className="flex items-center gap-2.5">
            <PaletteTriggerIcon className="h-4 w-4 text-peach" />
            <h2 className="text-lg font-bold tracking-tight text-mist">{t('hud.colorTitle')}</h2>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--hud-bg-3)] text-haze transition-colors hover:text-mist"
            aria-label={t('common.close')}
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="vl-scroll flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-4">
          {/* Цвет блоков — ровная сетка 3×2 */}
          <section>
            <div className="mb-2.5 text-xs font-medium text-haze">{t('hud.blockTitle')}</div>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t('hud.blockTitle')}>
              {BLOCK_PALETTES.map((p) => {
                const active = blockColor === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setBlockColor(p.id)}
                    className={`group flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all ${
                      active ? 'ring-2 ring-[var(--color-kick)]' : 'opacity-85 hover:opacity-100'
                    }`}
                    style={{ background: p.canvas }}
                  >
                    <span
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                      style={{ background: p.solid }}
                      aria-hidden
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          background: active ? 'var(--color-kick)' : p.line,
                        }}
                      />
                    </span>
                    <span className={`truncate text-xs font-semibold ${active ? 'text-mist' : 'text-haze'}`}>
                      {t(`hud.block_${p.id}`)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Акцент — 2 ровных ряда по 7 (13 пресетов + свой цвет) */}
          <section>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-haze">{t('hud.accentTitle')}</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={hexDraft}
                  maxLength={7}
                  onChange={(e) => commitHexDraft(e.target.value)}
                  onBlur={() => setHexDraft(accentColor)}
                  aria-label="HEX"
                  className="h-7 w-22 rounded-lg bg-[var(--hud-bg-3)] px-2 text-center font-mono text-xs uppercase text-mist outline-none"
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

            <div className="grid grid-cols-7 gap-2">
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
                    className={`relative h-10 rounded-xl transition-transform hover:scale-105 ${
                      active ? 'ring-2 ring-mist ring-offset-2 ring-offset-[var(--hud-bg-solid)]' : ''
                    }`}
                    style={{ backgroundColor: sw.color }}
                  >
                    {active && (
                      <svg
                        className="absolute inset-0 m-auto h-4 w-4 text-black/75"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={3}
                        aria-hidden
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => colorInputRef.current?.click()}
                title={t('appearance.customColor')}
                aria-label={t('appearance.customColor')}
                className="grid h-10 place-items-center rounded-xl bg-[var(--hud-bg-3)] text-sm font-bold text-haze transition-colors hover:text-mist"
              >
                +
              </button>
            </div>
          </section>

          {/* Фон: чистый или кадры карт CS2 — то же, что кнопка «Фон» на публичных страницах */}
          <section>
            <BackdropSections />
          </section>

          {/* Превью */}
          <div className="flex items-center gap-3 rounded-xl bg-[var(--hud-bg-3)] p-3">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-kick font-num text-xs font-bold text-[var(--stv-on-accent)]">
              01
            </span>
            <span className="rounded-lg bg-kick-soft px-2.5 py-1 text-xs font-medium text-peach">
              {t('hud.colorSample')}
            </span>
            <span className="ml-auto rounded-xl bg-kick px-4 py-2 text-xs font-semibold text-[var(--stv-on-accent)]">
              {t('hud.launch')}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 pb-5 pt-2">
          {!isDefault && (
            <button
              type="button"
              onClick={() => {
                setAccentColor(DEFAULT_APPEARANCE.accentColor);
                setBlockColor(DEFAULT_APPEARANCE.blockColor);
              }}
              className="h-10 rounded-xl bg-[var(--hud-bg-3)] px-4 text-xs font-semibold text-haze transition-colors hover:text-mist"
            >
              {t('hud.colorReset')}
            </button>
          )}
          <button
            type="button"
            onClick={closeModal}
            className="h-10 rounded-xl bg-kick px-6 text-sm font-semibold text-[var(--stv-on-accent)] transition-opacity hover:opacity-90"
          >
            {t('hud.done')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
