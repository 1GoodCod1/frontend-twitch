import { Link } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { leaderboardApi, type PlatformStreamer } from '../../api/leaderboard.api';
import { publicApi } from '../../api/public.api';
import { getTwitchAvatarUrl } from '../../utils/avatar';

type Live = Record<string, { live: boolean; viewerCount?: number }>;

/** «Наши стримеры»: лаконичная Carbon-лента аватарок с live-индикатором и тултипом. */
export function StreamersShowcase() {
  const { t, i18n } = useTranslation();
  const [streamers, setStreamers] = useState<PlatformStreamer[] | null>(null);
  const [live, setLive] = useState<Live>({});

  useEffect(() => {
    const ctl = new AbortController();
    void leaderboardApi
      .streamers(ctl.signal)
      .then((r) => setStreamers(r.streamers))
      .catch(() => setStreamers([]));
    return () => ctl.abort();
  }, []);

  useEffect(() => {
    if (!streamers?.length) return;
    let cancel = false;
    const load = () =>
      void publicApi.getStreamsLiveBatch(streamers.map((s) => s.channelId)).then((r) => !cancel && setLive(r));
    load();
    const id = window.setInterval(load, 60_000);
    return () => {
      cancel = true;
      window.clearInterval(id);
    };
  }, [streamers]);

  const fmt = useMemo(() => new Intl.NumberFormat(i18n.language), [i18n.language]);
  const sorted = useMemo(
    () => [...(streamers ?? [])].sort((a, b) => Number(!!live[b.channelId]?.live) - Number(!!live[a.channelId]?.live)),
    [streamers, live],
  );
  const liveCount = useMemo(
    () => sorted.filter((s) => live[s.channelId]?.live).length,
    [sorted, live],
  );

  if (streamers && streamers.length === 0) return null;

  return (
    <section className="mx-auto mt-8 w-full max-w-3xl" aria-labelledby="our-streamers">
      {/* Только аватарки, без блока: название — для экранных читалок */}
      <h2 id="our-streamers" className="sr-only">
        {t('streamersShowcase.title')}
        {liveCount > 0 ? ` · ${liveCount} live` : ''}
      </h2>
      <div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {streamers
            ? sorted.map((s) => {
                const info = live[s.channelId];
                const on = !!info?.live;
                const avatar = s.avatar ? getTwitchAvatarUrl(s.avatar, 150) || s.avatar : undefined;
                return (
                  <Link
                    key={s.channelId}
                    to={`/c/${encodeURIComponent(s.login)}`}
                    aria-label={s.name}
                    className="group relative block transition-transform duration-200 hover:-translate-y-1 hover:scale-110 focus-visible:outline-none"
                  >
                    <span
                      className={`relative block h-11 w-11 overflow-hidden rounded-full bg-[var(--hud-bg-3)] transition-shadow duration-200 ${
                        on
                          ? 'ring-2 ring-mint ring-offset-2 ring-offset-[var(--color-canvas)]'
                          : 'ring-2 ring-transparent group-hover:ring-peach/60'
                      }`}
                    >
                      {avatar ? (
                        <img src={avatar} alt={s.name} loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <span className="grid h-full w-full place-items-center text-sm font-bold text-mist">
                          {s.name.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </span>

                    {on && (
                      <span
                        className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-mint ring-2 ring-[var(--color-canvas)]"
                        aria-hidden
                      />
                    )}

                    {/* Тултип при наведении */}
                    <span className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2.5 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-xl bg-[var(--hud-bg-3)] px-2.5 py-1 text-xs font-medium text-mist opacity-0 shadow-[0_12px_30px_-10px_rgba(0,0,0,0.9)] transition-all duration-150 group-hover:translate-y-0 group-hover:opacity-100">
                      {s.name}
                      {on && info?.viewerCount != null && (
                        <span className="ml-1.5 font-num text-mint">● {fmt.format(info.viewerCount)}</span>
                      )}
                    </span>
                  </Link>
                );
              })
            : Array.from({ length: 4 }, (_, i) => (
                <div
                  key={i}
                  className="h-11 w-11 animate-pulse rounded-full bg-[var(--hud-bg-3)]"
                />
              ))}
        </div>
      </div>
    </section>
  );
}
