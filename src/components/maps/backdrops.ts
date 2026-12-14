/** Виды фона: кастомные темы (линии, точки, аура и др.), карты CS2, свой файл и доп. чистые/сцены. */

export const PATTERN_BACKDROPS = [
  'aura',
  'dots',
  'grid',
  'lines',
  'plexus',
  'radar',
  'waves',
  'hex',
] as const;

export const CLEAN_BACKDROPS = ['plain', 'quiet', 'lift'] as const;
export const SCENE_BACKDROPS = ['night', 'ember', 'mist', 'depth'] as const;

export type PatternBackdropId = (typeof PATTERN_BACKDROPS)[number];
export type CleanBackdropId = (typeof CLEAN_BACKDROPS)[number];
export type SceneBackdropId = (typeof SCENE_BACKDROPS)[number];
export type BackdropKind = 'pattern' | 'clean' | 'scene' | 'own' | 'map';

export function isBackdropKind(value: string): value is BackdropKind {
  return (
    value === 'pattern' ||
    value === 'clean' ||
    value === 'scene' ||
    value === 'own' ||
    value === 'map'
  );
}

export function isPatternBackdropId(value: string): value is PatternBackdropId {
  return (PATTERN_BACKDROPS as readonly string[]).includes(value);
}

export function isCleanBackdropId(value: string): value is CleanBackdropId {
  return (CLEAN_BACKDROPS as readonly string[]).includes(value);
}

export function isSceneBackdropId(value: string): value is SceneBackdropId {
  return (SCENE_BACKDROPS as readonly string[]).includes(value);
}

export function cleanBackdropClass(id: CleanBackdropId): string {
  return `stv-clean stv-clean-${id}`;
}

export function sceneBackdropClass(id: SceneBackdropId): string {
  return `stv-scene stv-scene-${id}`;
}
