import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { publicApi } from '../api/public.api';
import type { StreamerLiveState } from '../types/streamer-dashboard';

/**
 * Статус стрима (онлайн/офлайн) для шапки панели стримера. Только внутри /streamer/* (кроме login).
 */
export function useStreamerLayoutLive() {
  const pathname = useLocation().pathname;
  const twitchChannelId = useAuthStore((s) => s.user?.twitchChannelId);
  const [streamerLive, setStreamerLive] = useState<StreamerLiveState | null>(null);

  const inStreamerShell =
    pathname.startsWith('/streamer') && pathname !== '/streamer/login';

  useEffect(() => {
    if (!inStreamerShell || !twitchChannelId) {
      setStreamerLive(null);
      return;
    }
    const fetchLive = () =>
      publicApi
        .getStreamLive(twitchChannelId)
        .then(setStreamerLive)
        .catch(() => setStreamerLive({ live: false }));
    fetchLive();
    const interval = setInterval(fetchLive, 30_000);
    return () => clearInterval(interval);
  }, [inStreamerShell, twitchChannelId]);

  const showInNav = Boolean(inStreamerShell && twitchChannelId);

  return { showInNav, streamerLive: showInNav ? streamerLive : null } as const;
}
