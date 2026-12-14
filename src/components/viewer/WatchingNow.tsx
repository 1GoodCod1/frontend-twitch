import { useEffect, useRef, useState } from 'react';
import { viewerWatchingApi, type ViewerWatchingItem } from '../../api/viewerAuth.api';
import { Avatar } from '../admin/adminUi';

const POLL_MS = 60_000;

/** Где зритель сейчас на стриме: опрос раз в минуту (как часто сервер сверяет чат) */
export function useWatchingNow(enabled = true) {
  const [items, setItems] = useState<ViewerWatchingItem[]>([]);
  const [offset, setOffset] = useState(0);
  const [fetchedAt, setFetchedAt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () =>
      viewerWatchingApi
        .get()
        .then((r) => {
          if (!alive) return;
          setItems(r.items);
          setOffset(r.serverNow - Date.now());
          setFetchedAt(Date.now());
        })
        .catch(() => {});
    void load();
    const id = window.setInterval(load, POLL_MS);
    const onVis = () => document.visibilityState === 'visible' && void load();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [enabled]);
  return { items, offset, fetchedAt };
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

function clock(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${h}:${pad(m)}:${pad(s % 60)}`;
}

/** Плашка «На стриме» — красная точка эфира */
export function OnStreamBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-rose/12 px-2 py-0.5 text-[11px] font-bold text-rose">
      <span className="relative flex h-1.5 w-1.5" aria-hidden>
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose opacity-70 motion-reduce:animate-none" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-rose" />
      </span>
      На стриме
    </span>
  );
}

/** Сейчас на стриме: общее время на канале и эта сессия идут в реальном времени */
export function WatchingNowCard({ items, offset, fetchedAt }: ReturnType<typeof useWatchingNow>) {
  const now = useNow(items.length > 0);
  // Счётчик не прыгает назад, когда сервер присылает свежие цифры
  const shown = useRef(new Map<string, number>());
  if (items.length === 0) return null;
  return (
    <section className="rounded-[22px] bg-[var(--hud-bg-solid)] p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[16px] font-bold text-mist">Сейчас на стриме</h2>
        <span className="text-[12px] text-shade">Время идёт, пока вы в чате эфира — писать не обязательно</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((w) => {
          const elapsed = fetchedAt ? (now - fetchedAt) / 1000 : 0;
          const total = Math.max(w.totalSec + elapsed, shown.current.get(w.channelId) ?? 0);
          shown.current.set(w.channelId, total);
          const session = (now + offset - w.since) / 1000;
          return (
            <div key={w.channelId} className="flex min-w-0 flex-wrap items-center gap-3 rounded-[16px] bg-[var(--hud-bg-3)] p-3">
              <Avatar url={w.avatar} name={w.name} size={48} />
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-center gap-2">
                  <a
                    href={`https://twitch.tv/${w.login}`}
                    target="_blank"
                    rel="noreferrer"
                    className="truncate text-[15px] font-bold text-mist hover:text-peach"
                  >
                    {w.name}
                  </a>
                  <OnStreamBadge />
                </div>
                {w.title && <div className="truncate text-[12px] text-shade">{w.title}</div>}
                <div className="mt-1 text-[12px] text-haze">
                  Эта сессия <span className="font-num font-bold tabular-nums text-mist">{clock(session)}</span>
                  {w.streak > 0 && <span className="ml-2 text-amber-300">серия {w.streak}</span>}
                </div>
              </div>
              <div className="flex w-full items-baseline justify-between gap-2 border-t border-white/[0.06] pt-2 sm:block sm:w-auto sm:shrink-0 sm:border-0 sm:pt-0 sm:text-right">
                <div className="font-num text-[22px] font-extrabold leading-none tabular-nums text-mist">{clock(total)}</div>
                <div className="mt-1 text-[11px] text-shade">всего на канале</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
