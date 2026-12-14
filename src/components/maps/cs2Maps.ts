/**
 * Кадры карт из клиента CS2: то, что видно в игре, не радар.
 * Файлы в public/maps/shots: <кадр>.webp (1920), <кадр>-1280.webp, <кадр>-thumb.webp (400, превью в выборе фона).
 * Оригиналы PNG лежат в art-src/maps-png (не отдаются сайту); новые кадры перегонять в эти три WebP.
 */
const shots = (id: string, count: number) =>
  Array.from({ length: count }, (_, i) => `/maps/shots/${id}-${i + 1}`);

export const CS2_MAPS = [
  { id: 'dust2', name: 'Dust II', shots: shots('dust2', 3) },
  { id: 'mirage', name: 'Mirage', shots: shots('mirage', 3) },
  { id: 'ancient', name: 'Ancient', shots: shots('ancient', 3) },
  { id: 'nuke', name: 'Nuke', shots: shots('nuke', 3) },
  { id: 'inferno', name: 'Inferno', shots: shots('inferno', 3) },
  { id: 'cache', name: 'Cache', shots: shots('cache', 3) },
  { id: 'anubis', name: 'Anubis', shots: shots('anubis', 3) },
  { id: 'overpass', name: 'Overpass', shots: shots('overpass', 3) },
  { id: 'train', name: 'Train', shots: shots('train', 3) },
  { id: 'cobblestone', name: 'Cobblestone', shots: shots('cobblestone', 1) },
] as const;

export type Cs2MapId = (typeof CS2_MAPS)[number]['id'];

const MAP_IDS = new Set<string>(CS2_MAPS.map((map) => map.id));

export function isCs2MapId(value: string): value is Cs2MapId {
  return MAP_IDS.has(value);
}

export function cs2MapById(id: string) {
  return CS2_MAPS.find((map) => map.id === id) ?? CS2_MAPS[0];
}

/** Полноэкранный кадр: браузер сам берёт 1280 или 1920 по ширине экрана. */
export function shotImgProps(shot: string) {
  return {
    src: `${shot}-1280.webp`,
    srcSet: `${shot}-1280.webp 1280w, ${shot}.webp 1920w`,
    sizes: '100vw',
  };
}

/** Маленькое превью (400px) — для плиток выбора фона и полос. */
export function shotThumb(shot: string): string {
  return `${shot}-thumb.webp`;
}
