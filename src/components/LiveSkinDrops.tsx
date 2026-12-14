import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { skinDropsApi, type LiveDrop } from '../api/skinDrops.api';
import { avatarStyle, initialOf } from '../utils/deterministicAvatar';

function left(endsAt: string, now: number): string {
  const s = Math.max(0, Math.round((new Date(endsAt).getTime() - now) / 1000));
  if (s === 0) return 'итоги';
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} ч ${m % 60} мин` : `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** «★ Karambit | Fade» → «Fade» и «Karambit» */
function split(full: string) {
  const [w, ...rest] = full.replace(/^★\s*/, '').split(' | ');
  return { weapon: w ?? full, skin: rest.join(' | ') || w || full };
}

/** Идущие раздачи всех стримеров — публично, на главной. Пусто — блока нет. */
export function LiveSkinDrops() {
  const [items, setItems] = useState<LiveDrop[]>([]);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const load = () =>
      void skinDropsApi
        .live()
        .then(setItems)
        .catch(() => undefined);
    load();
    const a = setInterval(load, 15000);
    const b = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(a);
      clearInterval(b);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="mx-auto mt-10 w-full max-w-3xl">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="relative flex h-2.5 w-2.5" aria-hidden>
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose" />
        </span>
        <h2 className="text-[17px] font-bold text-mist">Раздачи скинов сейчас</h2>
        <span className="font-num text-[13px] text-shade">{items.length}</span>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((d) => {
          const color = d.rarityColor || '#4B7BFF';
          const n = split(d.skinName);
          return (
            <Link
              key={d.slug}
              to={`/drop/${d.slug}`}
              className="group relative overflow-hidden rounded-[20px] bg-[var(--hud-bg-solid)] p-4 transition-colors hover:bg-[var(--hud-bg-3)]"
              style={{ boxShadow: `inset 0 1px 0 ${color}44` }}
            >
              <div className="flex items-center gap-2">
                {d.streamer.avatar ? (
                  <img src={d.streamer.avatar} alt="" className="h-6 w-6 rounded-full object-cover" />
                ) : (
                  <span className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold text-dusk" style={avatarStyle(d.streamer.name)}>
                    {initialOf(d.streamer.name)}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-haze">{d.streamer.name}</span>
                <span
                  className={`rounded-md px-2 py-0.5 font-num text-[12px] font-bold tabular-nums ${
                    d.status === 'DRAWING' ? 'bg-amber-300/15 text-amber-300' : 'bg-white/[0.06] text-mist'
                  }`}
                >
                  {d.status === 'DRAWING' ? 'розыгрыш' : d.noTimer ? 'по кнопке' : left(d.endsAt, now)}
                </span>
              </div>
              <div className="relative my-2 h-28">
                <div className="absolute inset-x-8 inset-y-2 rounded-full blur-2xl" style={{ background: `radial-gradient(closest-side, ${color}50, transparent)` }} aria-hidden />
                <img
                  src={d.skinImage}
                  alt=""
                  loading="lazy"
                  className="relative h-full w-full object-contain drop-shadow-[0_16px_20px_rgba(0,0,0,0.55)] transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="relative flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-[12px] text-shade">
                    {d.statTrak && <span className="text-amber-300">ST™ </span>}
                    {n.weapon}
                  </div>
                  <div className="truncate text-[15px] font-bold text-mist">{n.skin}</div>
                </div>
                <div className="shrink-0 text-right">
                  {d.price ? (
                    <div className="font-num text-[15px] font-extrabold" style={{ color }}>
                      {d.price.toLocaleString('ru-RU')} ₽
                    </div>
                  ) : null}
                  <div className="font-num text-[11px] text-shade">
                    {d.entriesCount.toLocaleString('ru-RU')} уч.{d.copies > 1 ? ` · ×${d.copies}` : ''}
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
