import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAppearanceStore } from '../../store/appearanceStore';
import { hudSound } from '../../utils/hudSound';
import { cleanBackdropClass } from './backdrops';
import { CS2_MAPS, shotThumb } from './cs2Maps';
import { clearOwnBackdrop } from './ownBackdrop';

function Tile({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      onClick={onClick}
      className={`group relative h-16 overflow-hidden rounded-xl text-left outline-none transition-all ${
        active
          ? 'ring-2 ring-[var(--color-kick)]'
          : 'opacity-85 hover:opacity-100'
      }`}
    >
      {children}
      <span className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-black/85 to-transparent" />
      <span className="absolute bottom-1.5 left-2 right-2 truncate font-sans text-xs font-semibold text-white">
        {label}
      </span>
      {active && (
        <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[var(--color-kick)]" aria-hidden />
      )}
    </button>
  );
}

/** Выбор фона: только дефолтная чистая тема, карты CS2 и сброс. */
export function BackdropSections({ onPicked }: { onPicked?: () => void }) {
  const { t } = useTranslation();
  const kind = useAppearanceStore((s) => s.backdropKind);
  const cleanId = useAppearanceStore((s) => s.cleanId);
  const mapId = useAppearanceStore((s) => s.mapId);
  const chooseBackdrop = useAppearanceStore((s) => s.chooseBackdrop);

  const isDefault = kind === 'clean' && cleanId === 'plain';

  const pickDefault = () => {
    clearOwnBackdrop();
    chooseBackdrop({ backdropKind: 'clean', cleanId: 'plain' });
    hudSound.click();
    onPicked?.();
  };

  const pickMap = (id: (typeof CS2_MAPS)[number]['id']) => {
    chooseBackdrop({ backdropKind: 'map', mapId: id });
    hudSound.click();
    onPicked?.();
  };

  return (
    <div className="flex flex-col gap-3.5 font-sans">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-haze">{t('appearance.backdropMaps')}</span>
        {!isDefault && (
          <button
            type="button"
            onClick={pickDefault}
            className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 text-xs font-medium text-peach transition-opacity hover:opacity-85"
          >
            Сбросить
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Tile
          active={isDefault}
          label={t('appearance.clean_plain')}
          onClick={pickDefault}
        >
          <span className={`absolute inset-0 ${cleanBackdropClass('plain')}`} />
        </Tile>

        {CS2_MAPS.map((map) => (
          <Tile
            key={map.id}
            active={kind === 'map' && map.id === mapId}
            label={map.name}
            onClick={() => pickMap(map.id)}
          >
            <img
              src={shotThumb(map.shots[0])}
              alt=""
              width={400}
              height={225}
              loading="lazy"
              decoding="async"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
          </Tile>
        ))}
      </div>
    </div>
  );
}
