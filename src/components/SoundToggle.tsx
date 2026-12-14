import { useTranslation } from 'react-i18next';
import { useHudSoundEnabled } from '../utils/hudSound';

/** Кнопка звука интерфейса в шапке панели. */
export function SoundToggle() {
  const { t } = useTranslation();
  const [soundOn, setSoundOn] = useHudSoundEnabled();
  const label = soundOn ? t('hud.soundOn') : t('hud.soundOff');

  return (
    <button
      type="button"
      onClick={() => setSoundOn(!soundOn)}
      aria-pressed={soundOn}
      title={label}
      aria-label={label}
      className={`hud-cut-sm flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--hud-bg-3)] transition-colors hover:bg-[rgba(var(--stv-accent-rgb),0.16)] ${
        soundOn ? 'text-peach' : 'text-shade'
      }`}
    >
      <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="square" d="M4 9h4l5-4v14l-5-4H4z" />
        {soundOn ? (
          <path strokeLinecap="square" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />
        ) : (
          <path strokeLinecap="square" d="m16 9 6 6m0-6-6 6" />
        )}
      </svg>
    </button>
  );
}
