import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { leaderboardApi, type StreamerProfile } from '../api/leaderboard.api';
import { publicApi } from '../api/public.api';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { InfoTip } from '../components/ui/InfoTip';
import { getTwitchAvatarUrl } from '../utils/avatar';

const rub = new Intl.NumberFormat('ru-RU');

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

function ago(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return 'только что';
  if (min < 60) return `${min} мин назад`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} ч назад`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} ${plural(d, 'день', 'дня', 'дней')} назад`;
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

function Stat({ label, value, sub, info }: { label: string; value: ReactNode; sub?: ReactNode; info?: string }) {
  return (
    <div className="rounded-2xl bg-[var(--hud-bg-solid)] px-4 py-3.5">
      <div className="flex items-center gap-1.5 text-xs font-medium text-shade">
        {label}
        {info && <InfoTip title={label}>{info}</InfoTip>}
      </div>
      <div className="mt-1 font-num text-2xl font-extrabold tracking-tight text-mist">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-haze">{sub}</div>}
    </div>
  );
}

/** Публичная страница стримера: сколько раздал, кому, и насколько это честно */
export default function StreamerPublicPage() {
  const { login = '' } = useParams<{ login: string }>();
  const [data, setData] = useState<StreamerProfile | null>(null);
  const [missing, setMissing] = useState(false);
  const [live, setLive] = useState<{ live: boolean; viewerCount?: number } | null>(null);
  const [filter, setFilter] = useState<'all' | 'skins' | 'giveaways'>('all');

  useEffect(() => {
    const ctrl = new AbortController();
    setData(null);
    setMissing(false);
    leaderboardApi
      .profile(login, ctrl.signal)
      .then((p) => {
        setData(p);
        document.title = `${p.name} — розыгрыши и раздачи · STROGO TV`;
      })
      .catch((err: unknown) => {
        if ((err as Error)?.name !== 'AbortError') setMissing(true);
      });
    return () => ctrl.abort();
  }, [login]);

  useEffect(() => {
    if (!data?.channelId) return;
    let alive = true;
    void publicApi
      .getStreamsLiveBatch([data.channelId])
      .then((r) => alive && setLive(r[data.channelId] ?? null))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [data?.channelId]);

  const recent = useMemo(() => {
    if (!data) return [];
    if (filter === 'skins') return data.recent.filter((r) => r.source === 'SKIN_DROP');
    if (filter === 'giveaways') return data.recent.filter((r) => r.source === 'STREAMER');
    return data.recent;
  }, [data, filter]);

  return (
    <PublicPage>
      <PublicNav width="xl" logoSize="sm">
        <Link to="/" className="text-xs font-medium text-haze transition-colors hover:text-mist sm:text-sm">
          ← На главную
        </Link>
        <PublicNavAuth />
      </PublicNav>
      <main className="flex-1">
        <Container width="xl" className="py-7 sm:py-10">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-3 font-sans">
            {missing && (
              <div className="rounded-2xl bg-[var(--hud-bg-solid)] px-6 py-16 text-center">
                <div className="text-lg font-bold text-mist">Стример не найден</div>
                <p className="mt-1 text-sm text-haze">Проверьте ник или найдите канал на главной.</p>
                <Link to="/" className="mt-4 inline-block text-sm font-semibold text-peach hover:underline">
                  На главную →
                </Link>
              </div>
            )}

            {!missing && !data && (
              <div className="flex items-center justify-center py-24">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-kick" />
              </div>
            )}

            {data && (
              <>
                {/* Шапка */}
                <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-[var(--hud-bg-solid)] p-5 sm:p-6">
                  <span
                    className={`relative block h-20 w-20 shrink-0 overflow-hidden rounded-full bg-[var(--hud-bg-3)] ${
                      live?.live ? 'ring-[3px] ring-mint ring-offset-[3px] ring-offset-[var(--hud-bg-solid)]' : ''
                    }`}
                  >
                    {data.avatar ? (
                      <img src={getTwitchAvatarUrl(data.avatar, 150) || data.avatar} alt={data.name} className="h-full w-full object-cover" />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-2xl font-bold text-mist">{data.name.charAt(0).toUpperCase()}</span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="truncate text-2xl font-extrabold tracking-tight text-mist sm:text-3xl">{data.name}</h1>
                      {live?.live && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-mint-soft px-2 py-0.5 text-xs font-bold text-mint">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-mint" aria-hidden />
                          в эфире{live.viewerCount != null ? ` · ${rub.format(live.viewerCount)}` : ''}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-sm text-haze">
                      На STROGO TV с {new Date(data.since).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}
                      {data.stats.lastDrawAt ? ` · последний розыгрыш ${ago(data.stats.lastDrawAt)}` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`https://twitch.tv/${data.login}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#9146FF] px-4 text-sm font-bold text-white transition-opacity hover:opacity-90"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                        <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />
                      </svg>
                      Смотреть
                    </a>
                    <Link
                      to={`/fairness?channel=${encodeURIComponent(data.login)}`}
                      className="inline-flex h-10 items-center rounded-xl bg-[var(--hud-bg-3)] px-4 text-sm font-semibold text-mist transition-colors hover:bg-white/[0.1]"
                    >
                      Все проверки
                    </Link>
                  </div>
                </section>

                {/* Цифры */}
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <Stat
                    label="Розыгрышей"
                    value={rub.format(data.stats.giveaways + data.stats.skinDrops)}
                    sub={data.stats.skinDrops > 0 ? `из них раздач скинов: ${data.stats.skinDrops}` : undefined}
                    info="Сколько розыгрышей и раздач скинов завершились выбором победителя."
                  />
                  <Stat
                    label="Победителей"
                    value={rub.format(data.stats.winners)}
                    sub={`разных людей: ${rub.format(data.stats.uniqueWinners)}`}
                  />
                  <Stat
                    label="Скинов разыграно"
                    value={rub.format(data.stats.skinsWon)}
                    sub={data.stats.valueWon > 0 ? `на ${rub.format(data.stats.valueWon)} ₽` : undefined}
                    info="Сколько скинов нашли победителя в раздачах. Сумма — по ценам, которые стример указал при создании раздачи."
                  />
                  <Stat
                    label="Выдано"
                    value={rub.format(data.stats.skinsDelivered)}
                    sub={data.stats.valueDelivered > 0 ? `на ${rub.format(data.stats.valueDelivered)} ₽` : 'отмечает стример'}
                    info="Сколько скинов стример отметил отправленными победителям."
                  />
                </div>

                {/* Честность */}
                <section className="rounded-2xl bg-[var(--hud-bg-solid)] p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-mint-soft text-mint" aria-hidden>
                      <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3zm-3 9l2 2 4-4" />
                      </svg>
                    </span>
                    <h2 className="text-[17px] font-bold tracking-tight text-mist">Честность</h2>
                    <Link to="/fairness/how" className="ml-auto text-xs font-medium text-haze transition-colors hover:text-peach">
                      Как это работает →
                    </Link>
                  </div>
                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    <div className="rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-3">
                      <div className="text-xs text-shade">Проверяемых бросков</div>
                      <div className="mt-0.5 font-num text-xl font-extrabold text-mist">
                        {rub.format(data.stats.drandVerified)}
                        <span className="text-sm font-semibold text-shade"> / {rub.format(data.stats.winners)}</span>
                      </div>
                      <div className="text-xs text-haze">случайное число от drand, есть сертификат</div>
                    </div>
                    {data.fairness ? (
                      <>
                        <div className="rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-3">
                          <div className="flex items-center gap-1.5 text-xs text-shade">
                            Побед: факт / по шансам
                            <InfoTip title="Факт и шансы">
                              Сколько побед было на самом деле и сколько полагалось по шансам участников за {data.fairness.days}{' '}
                              дней. При честном выборе цифры почти совпадают.
                            </InfoTip>
                          </div>
                          <div className="mt-0.5 font-num text-xl font-extrabold text-mist">
                            {data.fairness.wins} / {data.fairness.expectedWins.toFixed(1)}
                          </div>
                          <div className="text-xs text-haze">за {data.fairness.days} дней</div>
                        </div>
                        <div className="rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-3">
                          <div className="text-xs text-shade">Подозрительных серий</div>
                          <div className={`mt-0.5 font-num text-xl font-extrabold ${data.fairness.anomalies === 0 ? 'text-mint' : 'text-rose'}`}>
                            {data.fairness.anomalies}
                          </div>
                          <div className="text-xs text-haze">
                            {data.fairness.anomalies === 0 ? 'никому не везёт сверх нормы' : 'кому-то везёт сверх нормы'}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-3 text-sm text-haze sm:col-span-2">
                        Статистика появится после первых розыгрышей за последние 90 дней.
                      </div>
                    )}
                  </div>
                  {data.fairness && data.fairness.topWinners.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="mr-1 text-shade">Чаще всех выигрывали:</span>
                      {data.fairness.topWinners.map((w) => (
                        <Link
                          key={w.username}
                          to={`/user/${encodeURIComponent(w.username)}/history`}
                          className="rounded-lg bg-[var(--hud-bg-3)] px-2.5 py-1 font-semibold text-mist transition-colors hover:text-peach"
                          title={`Побед ${w.wins}, по шансам ${w.expected.toFixed(1)}`}
                        >
                          {w.username} <span className="font-num text-shade">{w.wins}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>

                {/* Последние победители */}
                <section className="rounded-2xl bg-[var(--hud-bg-solid)] p-5">
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <h2 className="text-[17px] font-bold tracking-tight text-mist">Последние победители</h2>
                    <div className="ml-auto inline-flex gap-1 rounded-xl bg-[var(--hud-bg-3)] p-1">
                      {(
                        [
                          { id: 'all', label: 'Все' },
                          { id: 'giveaways', label: 'Розыгрыши' },
                          { id: 'skins', label: 'Скины' },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFilter(f.id)}
                          className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors ${
                            filter === f.id ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:text-mist'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {recent.length === 0 ? (
                    <div className="rounded-xl bg-[var(--hud-bg-3)] py-10 text-center text-sm text-haze">Пока пусто</div>
                  ) : (
                    <ul className="flex flex-col gap-1.5">
                      {recent.map((r) => (
                        <li key={`${r.giveawayId}-${r.rollIndex}`}>
                          <Link
                            to={`/fairness/${encodeURIComponent(r.giveawayId)}?roll=${r.rollIndex}`}
                            className="flex items-center gap-3 rounded-xl bg-[var(--hud-bg-3)] px-3 py-2.5 transition-colors hover:bg-white/[0.09]"
                          >
                            {r.skin ? (
                              <span
                                className="grid h-11 w-14 shrink-0 place-items-center overflow-hidden rounded-lg"
                                style={{ background: `linear-gradient(135deg, ${r.skin.rarityColor}33, transparent)` }}
                              >
                                <img src={r.skin.image} alt="" loading="lazy" className="max-h-10 max-w-[52px] object-contain" />
                              </span>
                            ) : (
                              <span className="grid h-11 w-14 shrink-0 place-items-center rounded-lg bg-[var(--hud-bg-solid)] text-peach" aria-hidden>
                                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                                  <path d="M5 3h14v2h2a1 1 0 011 1v3a5 5 0 01-4.1 4.92A6 6 0 0113 17.92V20h4v2H7v-2h4v-2.08a6 6 0 01-4.9-4A5 5 0 012 9V6a1 1 0 011-1h2V3zm-1 4v2a3 3 0 002.1 2.86A6 6 0 016 11V7H4zm16 0h-2v4a6 6 0 01-.1.86A3 3 0 0020 9V7z" />
                                </svg>
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-bold text-mist">{r.username}</span>
                              <span className="block truncate text-xs text-haze">
                                {r.skin ? r.skin.name : r.title} · билет #{r.ticket} из {r.pool}
                              </span>
                            </span>
                            <span className="hidden shrink-0 flex-col items-end text-right sm:flex">
                              {r.skin?.price ? <span className="font-num text-sm font-bold text-mist">{rub.format(r.skin.price)} ₽</span> : null}
                              {r.skin ? (
                                <span className={`text-[11px] font-semibold ${r.skin.delivered ? 'text-mint' : 'text-shade'}`}>
                                  {r.skin.delivered ? 'выдан' : 'ждёт выдачи'}
                                </span>
                              ) : null}
                            </span>
                            <span className="w-24 shrink-0 text-right text-xs text-shade">{ago(r.drawnAt)}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}
          </div>
        </Container>
      </main>
      <PublicFooter width="xl">
        <span className="text-xs text-shade">© 2026 1MP Studio</span>
      </PublicFooter>
    </PublicPage>
  );
}
