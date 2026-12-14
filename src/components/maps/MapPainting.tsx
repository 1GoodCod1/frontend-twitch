import { type Cs2MapId, cs2MapById, shotThumb } from './cs2Maps';

/** Первый кадр карты из игры (превью 400px). Для превью в оформлении. */
export function MapPainting({
  id,
  className = 'block h-full w-full object-cover',
}: {
  id: Cs2MapId;
  className?: string;
}) {
  const map = cs2MapById(id);
  return (
    <img
      src={shotThumb(map.shots[0])}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      className={className}
    />
  );
}
