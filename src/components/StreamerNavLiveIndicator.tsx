import { useTranslation } from 'react-i18next';
import type { StreamerLiveState } from '../types/streamer-dashboard';

type Props = {
  /** null — первый запрос; иначе известен онлайн/офлайн */
  streamerLive: StreamerLiveState | null;
};

export function StreamerNavLiveIndicator({ streamerLive }: Props) {
  const { t } = useTranslation();
  const loading = streamerLive === null;
  const live = streamerLive?.live === true;

  const title = loading ? t('streamerNav.streamStatus') : live ? t('streamerNav.online') : t('streamerNav.offline');
  const aria = loading
    ? t('streamerNav.ariaChecking')
    : live
      ? t('streamerNav.ariaLive')
      : t('streamerNav.ariaOffline');

  return (
    <span
      className={[
        'h-2.5 w-2.5 shrink-0 rounded-full border-2 border-zinc-900',
        loading ? 'animate-pulse bg-zinc-600' : live ? 'animate-pulse bg-emerald-500' : 'bg-zinc-500',
      ].join(' ')}
      title={title}
      role="status"
      aria-label={aria}
    />
  );
}
