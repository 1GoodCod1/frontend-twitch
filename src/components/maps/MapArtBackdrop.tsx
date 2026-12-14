import { useEffect, useRef, useState } from 'react';
import { cleanBackdropClass, sceneBackdropClass } from './backdrops';
import { cs2MapById, shotImgProps } from './cs2Maps';
import { useOwnBackdrop } from './ownBackdrop';
import { PatternBackdrop } from './PatternBackdrop';
import { useAppearanceStore } from '../../store/appearanceStore';

const SHOT_MS = 14000;
/** Длительность проявления кадра — совпадает с .stv-shot-in в index.css */
const FADE_MS = 1600;

/** Загрузить и декодировать кадр заранее, чтобы смена не дёргала главный поток. */
async function preloadShot(shot: string): Promise<void> {
  const p = shotImgProps(shot);
  const img = new Image();
  img.sizes = p.sizes;
  img.srcset = p.srcSet;
  img.src = p.src;
  try {
    await img.decode();
  } catch {
    /* кадр не загрузился — покажем как есть */
  }
}

/**
 * Кадры карты по очереди. В DOM максимум два кадра (текущий и уходящий на время проявления),
 * следующий декодируется заранее, во фоновой вкладке смена стоит.
 */
function MapFly({ shots }: { shots: readonly string[] }) {
  const [index, setIndex] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);
  const indexRef = useRef(0);

  useEffect(() => {
    indexRef.current = 0;
    setIndex(0);
    setPrev(null);
    if (shots.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(advance, SHOT_MS);
    };
    const advance = async () => {
      if (document.hidden) {
        schedule();
        return;
      }
      const next = (indexRef.current + 1) % shots.length;
      await preloadShot(shots[next]);
      if (cancelled) return;
      setPrev(indexRef.current);
      indexRef.current = next;
      setIndex(next);
      schedule();
    };
    schedule();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [shots]);

  // Уходящий кадр убираем из DOM, как только новый проявился
  useEffect(() => {
    if (prev === null) return;
    const timer = window.setTimeout(() => setPrev(null), FADE_MS + 150);
    return () => window.clearTimeout(timer);
  }, [prev, index]);

  const layers = prev === null || prev === index ? [index] : [prev, index];

  return (
    <>
      {layers.map((i) => (
        <div key={shots[i]} className={`absolute inset-0 ${i === index && prev !== null ? 'stv-shot-in' : ''}`}>
          <img
            {...shotImgProps(shots[i])}
            alt=""
            draggable={false}
            decoding="async"
            fetchPriority={i === 0 ? 'high' : 'auto'}
            className="stv-map-fly absolute inset-0 h-full w-full object-cover"
          />
        </div>
      ))}
    </>
  );
}

/** Фон панели: кастомные темы (линии, точки, аура и др.), кадры карты, своя картинка или доп. сцены. */
export function MapArtBackdrop() {
  const kind = useAppearanceStore((s) => s.backdropKind);
  const patternId = useAppearanceStore((s) => s.patternId);
  const cleanId = useAppearanceStore((s) => s.cleanId);
  const sceneId = useAppearanceStore((s) => s.sceneId);
  const mapId = useAppearanceStore((s) => s.mapId);
  const own = useOwnBackdrop();
  const map = cs2MapById(mapId);
  const photo = kind === 'map' || (kind === 'own' && !!own);

  if (kind === 'clean' && cleanId === 'plain') return null;
  if (kind === 'own' && !own) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
      {kind === 'pattern' && <PatternBackdrop id={patternId} />}
      {kind === 'map' && <MapFly key={map.id} shots={map.shots} />}
      {kind === 'scene' && <div className={`absolute inset-0 ${sceneBackdropClass(sceneId)}`} />}
      {kind === 'clean' && <div className={`absolute inset-0 ${cleanBackdropClass(cleanId)}`} />}
      {kind === 'own' && own && (
        <img src={own} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      )}
      {photo && (
        <div className="absolute inset-0 bg-gradient-to-b from-[rgba(var(--hud-shade-rgb),0.55)] via-[rgba(var(--hud-shade-rgb),0.15)] to-[rgba(var(--hud-shade-rgb),0.5)]" />
      )}
    </div>
  );
}
