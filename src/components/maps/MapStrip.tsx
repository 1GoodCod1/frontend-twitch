import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useAppearanceStore } from '../../store/appearanceStore';
import { hudSound } from '../../utils/hudSound';
import { cleanBackdropClass, sceneBackdropClass } from './backdrops';
import { BackdropSections } from './BackdropSections';
import { cs2MapById, shotThumb } from './cs2Maps';
import { useOwnBackdrop } from './ownBackdrop';
import { PatternBackdrop } from './PatternBackdrop';

/** Выбор фона: компактная кнопка в шапке + выпадающий список с превью кастомных тем, карт и доп. заливок. */
export function MapStrip({
  compact = false,
  bare = false,
}: {
  compact?: boolean;
  /** Без подложки, значок + подпись на широком экране — для публичной шапки */
  bare?: boolean;
}) {
  const { t } = useTranslation();
  const kind = useAppearanceStore((s) => s.backdropKind);
  const patternId = useAppearanceStore((s) => s.patternId);
  const cleanId = useAppearanceStore((s) => s.cleanId);
  const sceneId = useAppearanceStore((s) => s.sceneId);
  const mapId = useAppearanceStore((s) => s.mapId);
  const own = useOwnBackdrop();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (rect)
        setPos({
          top: rect.bottom + 8,
          right: Math.max(8, window.innerWidth - rect.right),
        });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open]);

  const current = cs2MapById(mapId);
  const caption =
    kind === 'pattern'
      ? t(`appearance.pattern_${patternId}`)
      : kind === 'map'
        ? current.name
        : kind === 'clean'
          ? t(`appearance.clean_${cleanId}`)
          : kind === 'scene'
            ? t(`appearance.scene_${sceneId}`)
            : own
              ? t('appearance.backdropOwn')
              : t('appearance.ownEmpty');

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          hudSound.click();
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`${t('appearance.backdropTitle')}: ${caption}`}
        className={`flex h-9 shrink-0 items-center gap-2 rounded-xl text-haze transition-colors hover:text-mist ${
          bare ? 'px-2.5 hover:bg-white/[0.06]' : 'bg-[var(--hud-bg-3)] px-3 hover:opacity-90'
        }`}
      >
        {bare && (
          <svg
            className="h-4 w-4 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
            aria-hidden
          >
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16l5-5 4 4 3-3 6 6" />
            <circle cx="15.5" cy="8.5" r="1.5" />
          </svg>
        )}
        {bare && <span className="hidden text-[13px] font-medium lg:inline">{t('appearance.backdropTitle')}</span>}
        <span
          className={`relative shrink-0 overflow-hidden ${bare ? 'h-2.5 w-2.5 rounded-full ring-1 ring-white/20' : 'h-3.5 w-3.5 rounded-md'}`}
          aria-hidden
        >
          {kind === 'pattern' ? (
            <PatternBackdrop id={patternId} preview />
          ) : kind === 'map' ? (
            <img
              src={shotThumb(current.shots[0])}
              alt=""
              decoding="async"
              className="h-full w-full object-cover"
              draggable={false}
            />
          ) : kind === 'own' && own ? (
            <img src={own} alt="" className="h-full w-full object-cover" draggable={false} />
          ) : (
            <span
              className={`absolute inset-0 ${
                kind === 'scene'
                  ? sceneBackdropClass(sceneId)
                  : cleanBackdropClass(kind === 'clean' ? cleanId : 'plain')
              }`}
            />
          )}
        </span>
        {!compact && !bare && <span className="text-[13px] font-semibold">{t('appearance.backdropTitle')}</span>}
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{ top: pos.top, right: pos.right }}
            aria-label={t('appearance.backdropTitle')}
            className="vl-scroll fixed z-[200] max-h-[min(75vh,600px)] w-[min(92vw,520px)] overflow-y-auto rounded-2xl bg-[var(--hud-bg-solid)] p-4 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.9)]"
          >
            <BackdropSections onPicked={() => setOpen(false)} />
          </div>,
          document.body,
        )}
    </div>
  );
}
