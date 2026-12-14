import { useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { viewerStatsApi, type ViewerStats } from '../../api/viewerAuth.api';
import { Avatar, Empty, Loading, Seg, fmtAgo, fmtNum, fmtWatch } from '../admin/adminUi';
import { parseTelegramCommand } from '../../utils/telegramMask';
import { HiddenTelegramBadge } from '../common/HiddenTelegramBadge';
import { OnStreamBadge } from './WatchingNow';

type Metric = 'entries' | 'messages' | 'wins';
type Sort = 'watch' | 'messages' | 'entries' | 'wins';

const METRIC_LABEL: Record<Metric, string> = { entries: 'Участия', messages: 'Сообщения', wins: 'Победы' };

function Tile({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: string }) {
  return (
    <div className="min-w-0 rounded-[16px] bg-[var(--hud-bg-solid)] px-4 py-3.5">
      <div className="truncate text-[12px] font-semibold text-shade">{label}</div>
      <div className={`mt-0.5 truncate font-num text-[22px] font-extrabold leading-tight tabular-nums ${tone ?? 'text-mist'}`}>{value}</div>
      {sub != null && <div className="truncate text-[11px] text-haze">{sub}</div>}
    </div>
  );
}

/** Активность за 30 дней: одна метрика за раз, один цвет, подсказка на каждом дне */
function ActivityChart({ days, metric }: { days: ViewerStats['days']; metric: Metric }) {
  const [hover, setHover] = useState<number | null>(null);
  const values = days.map((d) => d[metric]);
  const max = Math.max(1, ...values);
  const total = values.reduce((s, v) => s + v, 0);
  const H = 120;
  const active = hover != null ? days[hover] : null;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-[12px] text-haze">
          {METRIC_LABEL[metric]} за 30 дней: <span className="font-num font-bold text-mist">{fmtNum(total)}</span>
        </span>
        <span className="font-num text-[11px] text-shade">макс. {fmtNum(max)} в день</span>
      </div>
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <div className="flex items-end gap-[2px]" style={{ height: H }} role="img" aria-label={`${METRIC_LABEL[metric]} по дням`}>
          {days.map((d, i) => {
            const v = d[metric];
            const h = v === 0 ? 2 : Math.max(4, Math.round((v / max) * H));
            return (
              <div
                key={d.day}
                className="flex h-full flex-1 cursor-default items-end"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                tabIndex={0}
                aria-label={`${format(new Date(d.day), 'd MMM', { locale: ru })}: ${v}`}
              >
                <div
                  className="w-full transition-opacity"
                  style={{
                    height: h,
                    borderRadius: v === 0 ? 1 : '4px 4px 0 0',
                    background: v === 0 ? 'rgba(255,255,255,0.07)' : 'rgb(var(--stv-accent-rgb))',
                    opacity: hover == null || hover === i ? 1 : 0.45,
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-1.5 h-px bg-white/[0.08]" />
        <div className="mt-1 flex justify-between font-num text-[11px] text-shade">
          <span>{format(new Date(days[0].day), 'd MMM', { locale: ru })}</span>
          <span>сегодня</span>
        </div>
        {active && hover != null && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl bg-[var(--hud-bg-solid)] px-3 py-2 text-[12px] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.9)] ring-1 ring-white/[0.08]"
            style={{ left: `${Math.min(88, Math.max(12, ((hover + 0.5) / days.length) * 100))}%` }}
          >
            <div className="mb-1 font-semibold text-mist">{format(new Date(active.day), 'd MMMM', { locale: ru })}</div>
            <div className="flex flex-col gap-0.5 font-num text-haze">
              <span>
                Участия <span className="text-mist">{active.entries}</span>
              </span>
              <span>
                Победы <span className="text-mist">{active.wins}</span>
              </span>
              <span>
                Сообщения <span className="text-mist">{active.messages}</span>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ViewerStatsTab({ live }: { live?: Set<string> }) {
  const [data, setData] = useState<ViewerStats | null>(null);
  const [error, setError] = useState(false);
  const [metric, setMetric] = useState<Metric>('entries');
  const [sort, setSort] = useState<Sort>('watch');

  useEffect(() => {
    viewerStatsApi
      .get()
      .then(setData)
      .catch(() => setError(true));
  }, []);

  const channels = useMemo(() => {
    const list = (data?.channels ?? []).slice();
    const val = (c: ViewerStats['channels'][number]) =>
      sort === 'watch' ? c.watchMinutes : sort === 'messages' ? Math.max(c.messages, c.archivedMessages) : sort === 'entries' ? c.entries : c.wins;
    return list.sort((a, b) => val(b) - val(a) || b.entries - a.entries);
  }, [data, sort]);

  if (error)
    return (
      <div className="rounded-[18px] bg-[var(--hud-bg-solid)]">
        <Empty>Не удалось загрузить статистику</Empty>
      </div>
    );
  if (!data)
    return (
      <div className="rounded-[18px] bg-[var(--hud-bg-solid)]">
        <Loading />
      </div>
    );

  const t = data.totals;
  const src = data.bySource;
  const maxWatch = Math.max(1, ...data.channels.map((c) => c.watchMinutes));

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Tile label="Участий" value={fmtNum(t.entries)} sub={`${t.channels} каналов`} tone="text-peach" />
        <Tile label="Побед" value={fmtNum(t.wins)} sub={t.rerolls ? `рероллов ${t.rerolls}` : 'без рероллов'} tone="text-mint" />
        <Tile label="Процент побед" value={`${t.winRate}%`} sub="побед от участий" />
        <Tile label="Время на каналах" value={t.watchMinutes >= 60 ? `${fmtNum(Math.round(t.watchMinutes / 60))} ч` : `${t.watchMinutes} мин`} sub="только пока стример в эфире" />
        <Tile label="Сообщений" value={fmtNum(t.messages)} sub="в чатах каналов" />
        <Tile label="Лучшая серия" value={t.bestStreak} sub="стримов подряд" tone="text-amber-300" />
      </div>

      <section className="rounded-[18px] bg-[var(--hud-bg-solid)] p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[15px] font-bold text-mist">Активность</h3>
          <Seg
            value={metric}
            onChange={setMetric}
            options={[
              { id: 'entries', label: 'Участия' },
              { id: 'messages', label: 'Сообщения' },
              { id: 'wins', label: 'Победы' },
            ]}
          />
        </div>
        <ActivityChart days={data.days} metric={metric} />
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {(
            [
              ['STREAMER', 'Розыгрыши стримеров'],
              ['PUBLIC_DRAW', 'Быстрый отбор'],
              ['SKIN_DROP', 'Раздачи скинов'],
            ] as const
          ).map(([k, label]) => (
            <div key={k} className="rounded-xl bg-[var(--hud-bg-3)] px-2 py-2.5">
              <div className="font-num text-[17px] font-extrabold text-mist">{fmtNum(src[k] ?? 0)}</div>
              <div className="truncate text-[11px] text-haze">{label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-4">
          <h3 className="text-[15px] font-bold text-mist">По стримерам</h3>
          <Seg
            value={sort}
            onChange={setSort}
            options={[
              { id: 'watch', label: 'Время' },
              { id: 'messages', label: 'Сообщения' },
              { id: 'entries', label: 'Участия' },
              { id: 'wins', label: 'Победы' },
            ]}
          />
        </div>
        {channels.length === 0 ? (
          <Empty>Пока пусто — участвуйте в розыгрышах и смотрите стримы с ботом 1MP Studio</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead>
                <tr className="text-[11px] font-semibold text-shade">
                  <th className="px-5 pb-2 font-semibold">Канал</th>
                  <th className="px-2 pb-2 text-right font-semibold">Время</th>
                  <th className="px-2 pb-2 text-right font-semibold">Сообщ.</th>
                  <th className="px-2 pb-2 text-right font-semibold">Участий</th>
                  <th className="px-2 pb-2 text-right font-semibold">Побед</th>
                  <th className="px-2 pb-2 text-right font-semibold">Серия</th>
                  <th className="px-5 pb-2 text-right font-semibold">Был</th>
                </tr>
              </thead>
              <tbody>
                {channels.map((c) => {
                  const msgs = Math.max(c.messages, c.archivedMessages);
                  return (
                    <tr key={c.login} className="border-t border-white/[0.05] hover:bg-white/[0.02]">
                      <td className="px-5 py-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar url={c.avatar} name={c.name} size={28} />
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-2">
                              <a href={`https://twitch.tv/${c.login}`} target="_blank" rel="noreferrer" className="truncate font-bold text-mist hover:text-peach">
                                {c.name}
                              </a>
                              {live?.has(c.login.toLowerCase()) && <OnStreamBadge />}
                            </div>
                            <div className="mt-1 h-1 w-28 overflow-hidden rounded-full bg-white/[0.06]">
                              <div className="h-full rounded-full bg-peach" style={{ width: `${(c.watchMinutes / maxWatch) * 100}%` }} />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2.5 text-right font-num text-mist">{c.watchMinutes ? fmtWatch(c.watchMinutes) : '—'}</td>
                      <td className="px-2 py-2.5 text-right font-num text-mist">{msgs ? fmtNum(msgs) : '—'}</td>
                      <td className="px-2 py-2.5 text-right font-num text-mist">{c.entries ? fmtNum(c.entries) : '—'}</td>
                      <td className="px-2 py-2.5 text-right font-num">
                        {c.wins ? (
                          <span className="font-bold text-mint">
                            {c.wins}
                            {c.entries ? <span className="ml-1 text-[11px] font-normal text-shade">{Math.round((c.wins / c.entries) * 100)}%</span> : null}
                          </span>
                        ) : (
                          <span className="text-shade">—</span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-right font-num text-mist">
                        {c.currentStreak || c.bestStreak ? (
                          <>
                            <span className="text-amber-300">{c.currentStreak}</span>
                            <span className="text-shade"> / {c.bestStreak}</span>
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-right text-[12px] text-shade">{c.lastSeen ? fmtAgo(c.lastSeen) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]">
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <h3 className="text-[15px] font-bold text-mist">Мои сообщения</h3>
          <span className="text-[12px] text-shade">сохраняются во время розыгрышей</span>
        </div>
        {data.recentMessages.length === 0 ? (
          <Empty>Сообщений пока нет</Empty>
        ) : (
          <ul className="vl-scroll max-h-[420px] overflow-y-auto px-3 pb-3">
            {data.recentMessages.map((m) => {
              const tg = parseTelegramCommand(m.message);
              return (
                <li key={m.id} className="flex items-start gap-2.5 rounded-xl px-2 py-2 hover:bg-white/[0.025]">
                  <Avatar url={m.channel?.avatar} name={m.channel?.name ?? '?'} size={24} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2 text-[11px] text-shade">
                      <span className="font-semibold text-haze">{m.channel?.name ?? 'канал'}</span>
                      <span className="font-num">{format(new Date(m.timestamp), 'd MMM, HH:mm', { locale: ru })}</span>
                    </div>
                    <div className="break-words text-[13px] text-mist">{tg ? <HiddenTelegramBadge parsed={tg} canReveal bare /> : m.message}</div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
