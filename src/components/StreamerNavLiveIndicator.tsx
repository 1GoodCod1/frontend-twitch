import type { StreamerLiveState } from '../types/streamer-dashboard';

type Props = {
  /** null — идёт первый запрос; иначе известен онлайн/офлайн */
  streamerLive: StreamerLiveState | null;
};

export function StreamerNavLiveIndicator({ streamerLive }: Props) {
  const loading = streamerLive === null;
  const live = streamerLive?.live === true;

  return (
    <span
      className={[
        'h-2.5 w-2.5 shrink-0 rounded-full border-2 border-zinc-900',
        loading ? 'animate-pulse bg-zinc-600' : live ? 'animate-pulse bg-emerald-500' : 'bg-zinc-500',
      ].join(' ')}
      title={loading ? 'Статус стрима…' : live ? 'Онлайн' : 'Офлайн'}
      role="status"
      aria-label={loading ? 'Проверка статуса стрима' : live ? 'Стрим онлайн' : 'Стрим офлайн'}
    />
  );
}
