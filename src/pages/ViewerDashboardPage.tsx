import { MyTicketsCard } from '../components/fairness/MyTicketsCard';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { SteamTradeCard } from '../components/viewer/SteamTradeCard';
import { ViewerStatsTab } from '../components/viewer/ViewerStatsTab';
import { WatchingNowCard, useWatchingNow } from '../components/viewer/WatchingNow';
import { TradeUrlModal } from '../components/viewer/TradeUrl';
import { viewerAuthApi, viewerHubApi, type ViewerOverview, type ViewerSkinDropItem } from '../api/viewerAuth.api';
import { publicApi, type TwitchUserStats, type FollowedChannel } from '../api/public.api';
import { skinDropsApi, EXTERIOR_LABEL, type LiveDrop } from '../api/skinDrops.api';
import { fairnessApi, type ViewerParticipationItem, type ViewerParticipationOutcome, type ViewerParticipationsResponse } from '../api/fairness.api';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { FollowedChannelsGrid } from '../components/FollowedChannelsGrid';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { Avatar, Empty, Loading, Pill, Seg, fmtAgo, fmtNum, fmtWatch, type Tone } from '../components/admin/adminUi';
import { TicketPoolBar, type TicketMarker } from '../components/fairness';
import { giveawayTitle } from '../utils/giveawayTitle';

type Tab = 'stats' | 'participations' | 'skins' | 'wins' | 'channels';
type ParticipationFilter = 'all' | 'active' | 'won' | 'ended';

const OUTCOME: Record<ViewerParticipationOutcome, { label: string; tone: Tone }> = {
  WON: { label: 'Вы победили', tone: 'mint' },
  PENDING_DRAW: { label: 'Ждём розыгрыш', tone: 'accent' },
  NOT_SELECTED: { label: 'Выпал другой билет', tone: 'muted' },
  REROLLED: { label: 'Был реролл', tone: 'amber' },
  REJECTED_RULES: { label: 'Не прошёл правила', tone: 'amber' },
  BLOCKED: { label: 'Заблокирован', tone: 'rose' },
  CANCELLED: { label: 'Отменён', tone: 'muted' },
};

function entryModeLabel(mode: string, keywords: string[]): string {
  if (mode === 'channel_points') return 'Баллы канала';
  if (mode === 'any_message') return 'Любое сообщение';
  if (mode === 'skin_drop') return 'Раздача по ссылке';
  if (keywords.length > 0) return `Слово: ${keywords.join(', ')}`;
  return 'Ключевое слово';
}

function splitSkin(full: string) {
  const [w, ...rest] = full.replace(/^★\s*/, '').split(' | ');
  return { weapon: w ?? full, skin: rest.join(' | ') || w || full };
}

function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-[16px] font-bold text-mist">{children}</h2>
      {aside}
    </div>
  );
}

function Kpi({ label, value, sub, tone }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: string }) {
  return (
    <div className="min-w-0 rounded-[16px] bg-[var(--hud-bg-3)] px-4 py-3">
      <div className="truncate text-[12px] font-semibold text-shade">{label}</div>
      <div className={`mt-0.5 truncate font-num text-[22px] font-extrabold leading-tight tabular-nums ${tone ?? 'text-mist'}`}>{value}</div>
      {sub != null && <div className="truncate text-[11px] text-haze">{sub}</div>}
    </div>
  );
}

/* ═══════════════════ Страница ═══════════════════ */

export default function ViewerDashboardPage() {
  const { i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const navigate = useNavigate();

  const viewer = useViewerAuthStore((s) => s.viewer);
  const isAuthenticated = useViewerAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useViewerAuthStore((s) => s.sessionChecked);
  const fetchMe = useViewerAuthStore((s) => s.fetchMe);
  const watching = useWatchingNow(isAuthenticated);
  const liveLogins = useMemo(() => new Set(watching.items.map((w) => w.login.toLowerCase())), [watching.items]);
  const logout = useViewerAuthStore((s) => s.logout);

  const [tab, setTab] = useState<Tab>('stats');
  const [stats, setStats] = useState<TwitchUserStats | null>(null);
  const [hub, setHub] = useState<ViewerOverview | null>(null);
  const [live, setLive] = useState<LiveDrop[]>([]);
  const [tradeModal, setTradeModal] = useState(false);

  const [participationsData, setParticipationsData] = useState<ViewerParticipationsResponse | null>(null);
  const [loadingParticipations, setLoadingParticipations] = useState(false);
  const [participationsError, setParticipationsError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ParticipationFilter>('all');
  const [search, setSearch] = useState('');

  const [edges, setEdges] = useState<FollowedChannel[]>([]);
  const [loadingFollows, setLoadingFollows] = useState(false);
  const [followsError, setFollowsError] = useState<string | null>(null);
  const [channelSearch, setChannelSearch] = useState('');
  const [refreshingFollows, setRefreshingFollows] = useState(false);

  useEffect(() => {
    if (!sessionChecked) void fetchMe();
  }, [sessionChecked, fetchMe]);

  useEffect(() => {
    if (sessionChecked && !isAuthenticated) navigate('/', { replace: true });
  }, [sessionChecked, isAuthenticated, navigate]);

  const loadHub = useCallback(() => {
    void viewerHubApi
      .overview()
      .then(setHub)
      .catch(() => undefined);
  }, []);

  const loadParticipations = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingParticipations(true);
      setParticipationsError(null);
      try {
        setParticipationsData(await fairnessApi.getMyParticipations());
      } catch {
        try {
          if (!viewer?.twitchUserId) throw new Error();
          setParticipationsData(await fairnessApi.getPublicUserParticipations(viewer.twitchUserId));
        } catch {
          setParticipationsError('Не удалось загрузить историю участий');
        }
      } finally {
        if (!silent) setLoadingParticipations(false);
      }
    },
    [viewer?.twitchUserId],
  );

  useEffect(() => {
    if (!viewer) return;
    void loadParticipations(false);
    loadHub();
    publicApi
      .getTwitchUserStats(viewer.twitchUserId)
      .then(setStats)
      .catch(() => setStats(null));
    setLoadingFollows(true);
    publicApi
      .getTwitchUserFollows(viewer.twitchUserId)
      .then(setEdges)
      .catch(() => setFollowsError('Не удалось загрузить подписки'))
      .finally(() => setLoadingFollows(false));
  }, [viewer, loadParticipations, loadHub]);

  // Идущие раздачи — живой список сбоку
  useEffect(() => {
    const load = () =>
      void skinDropsApi
        .live()
        .then(setLive)
        .catch(() => undefined);
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, []);

  const refreshFollows = async () => {
    if (!viewer || refreshingFollows) return;
    setRefreshingFollows(true);
    setFollowsError(null);
    try {
      setEdges(await publicApi.getTwitchUserFollows(viewer.twitchUserId, true));
      toast.success('Список каналов обновлён');
    } catch {
      toast.error('Не удалось обновить подписки');
    } finally {
      setRefreshingFollows(false);
    }
  };

  const wins = useMemo(() => stats?.giveawayEvents ?? stats?.winsHistory ?? [], [stats]);
  const participations = useMemo(() => participationsData?.items ?? [], [participationsData]);
  const giveawayWins = Math.max(wins.filter((w) => !('status' in w) || w.status === 'WON').length, participationsData?.wonCount ?? 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participations.filter((item) => {
      if (filter === 'active' && item.status !== 'ACTIVE') return false;
      if (filter === 'won' && item.myEntry.outcome !== 'WON') return false;
      if (filter === 'ended' && item.status === 'ACTIVE' && item.myEntry.outcome === 'PENDING_DRAW') return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.channel.login.toLowerCase().includes(q) ||
        item.channel.displayName.toLowerCase().includes(q)
      );
    });
  }, [participations, filter, search]);

  const filteredEdges = useMemo(() => {
    const q = channelSearch.trim().toLowerCase();
    if (!q) return edges;
    return edges.filter((e) => e.channelName.toLowerCase().includes(q) || e.channelLogin.toLowerCase().includes(q));
  }, [edges, channelSearch]);

  if (!sessionChecked || (!isAuthenticated && !viewer)) {
    return (
      <PublicPage>
        <div className="flex flex-1 items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
        </div>
      </PublicPage>
    );
  }

  const trade = hub ? hub.trade : (viewer?.steamTrade ?? null);
  const accountAgeDays = stats?.accountAgeDays ?? null;
  const responses = hub?.attention.responses ?? [];
  const onTheWay = hub?.attention.skinsOnTheWay ?? [];
  const needsTrade = !trade;
  const attentionCount = responses.length + onTheWay.length + (needsTrade ? 1 : 0);

  return (
    <PublicPage>
      <PublicNav width="xl" logoSize="sm">
        <Link to="/" className="text-xs font-medium text-haze transition-colors hover:text-mist sm:text-sm">
          На главную
        </Link>
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate('/', { replace: true });
          }}
          className="admin-btn h-8 px-3 text-[12px]"
        >
          Выйти
        </button>
      </PublicNav>

      <main className="flex-1">
        <Container width="xl" className="py-6 sm:py-8">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
            {/* ── Профиль ── */}
            {viewer && (
              <section className="rounded-[22px] bg-[var(--hud-bg-solid)] p-5 sm:p-6">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div className="rounded-full p-[3px]" style={{ background: 'linear-gradient(135deg, rgba(var(--stv-accent-rgb),0.9), rgba(145,70,255,0.8))' }}>
                      <div className="rounded-full bg-[var(--hud-bg-solid)] p-[3px]">
                        <Avatar url={viewer.twitchAvatar} name={viewer.twitchUsername} size={64} />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h1 className="truncate text-[22px] font-extrabold text-mist sm:text-[26px]">{viewer.twitchUsername}</h1>
                        <Pill tone="lilac">Зритель</Pill>
                        {trade ? <Pill tone="mint">Steam привязан</Pill> : <Pill tone="amber">Нет трейд-ссылки</Pill>}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-haze">
                        {accountAgeDays != null && <span>Twitch {fmtNum(accountAgeDays)} дн.</span>}
                        <Link to={`/user/${viewer.twitchUsername}`} className="transition-colors hover:text-mist">
                          Публичный профиль
                        </Link>
                        <a href={`https://twitch.tv/${viewer.twitchUsername}`} target="_blank" rel="noreferrer" className="text-[#a970ff] transition-colors hover:text-mist">
                          twitch.tv/{viewer.twitchUsername} ↗
                        </a>
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[34rem]">
                    <Kpi label="Участий" value={fmtNum(Math.max(participationsData?.total ?? 0, stats?.participationCount ?? 0))} tone="text-peach" />
                    <Kpi label="Побед" value={fmtNum(giveawayWins + (hub?.totals.skinWon ?? 0))} sub={hub?.totals.skinWon ? `из них скинов ${hub.totals.skinWon}` : undefined} tone="text-mint" />
                    <Kpi label="На каналах" value={hub ? (hub.totals.watchMinutes >= 60 ? `${fmtNum(Math.round(hub.totals.watchMinutes / 60))} ч` : `${hub.totals.watchMinutes} мин`) : '…'} sub={hub ? `${fmtNum(hub.totals.messages)} сообщ.` : undefined} />
                    <Kpi label="Лучшая серия" value={hub ? `${hub.totals.bestStreak}` : '…'} sub="стримов подряд" tone="text-amber-300" />
                  </div>
                </div>
              </section>
            )}

            {/* ── Ассистент канала ── */}
            {viewer?.assistedChannel && (
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-mint/[0.08] px-5 py-4">
                <div>
                  <div className="text-[14px] font-bold text-mist">Вы ассистент канала @{viewer.assistedChannel.twitchChannelName}</div>
                  <p className="mt-0.5 text-[12px] text-haze">Можно открыть панель стримера с вашими правами.</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await viewerAuthApi.enterAssistantDashboard();
                      window.location.replace('/streamer/dashboard');
                    } catch {
                      toast.error('Не удалось открыть панель');
                    }
                  }}
                  className="hud-btn !h-10 px-4 text-[13px]"
                >
                  Открыть панель →
                </button>
              </section>
            )}

            <WatchingNowCard {...watching} />

            {/* ── Нужно ваше действие ── */}
            {hub && attentionCount > 0 && (
              <section className="rounded-[22px] bg-[var(--hud-bg-solid)] p-5">
                <SectionTitle aside={<Pill tone="amber">{attentionCount}</Pill>}>Нужно ваше действие</SectionTitle>
                <div className="flex flex-col gap-2">
                  {responses.map((r) => (
                    <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-300/[0.08] px-4 py-3">
                      <Avatar url={r.streamer.avatar} name={r.streamer.name} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-bold text-mist">
                          Вы выиграли «{r.title}» у {r.streamer.name}
                        </div>
                        <div className="text-[12px] text-haze">
                          Стример ждёт ваш ответ{r.deadline ? ` до ${format(new Date(r.deadline), 'd MMM, HH:mm', { locale: dfLocale })}` : ''}
                        </div>
                      </div>
                      <Link to={`/winner/${r.token}`} className="hud-btn !h-10 px-5 text-[13px]">
                        Ответить
                      </Link>
                    </div>
                  ))}
                  {onTheWay.map((d) => (
                    <div key={d.slug} className="flex flex-wrap items-center gap-3 rounded-2xl bg-mint/[0.07] px-4 py-3">
                      <div className="grid h-11 w-14 shrink-0 place-items-center rounded-xl" style={{ background: `radial-gradient(closest-side, ${d.rarityColor}44, transparent)` }}>
                        <img src={d.skinImage} alt="" className="max-h-full max-w-full object-contain" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="leading-snug text-[14px] font-bold text-mist">Скин едет к вам: {splitSkin(d.skinName).skin}</div>
                        <div className="text-[12px] text-haze">
                          {d.streamer.name} отправит его{trade ? ` на ${trade}` : ' — добавьте трейд-ссылку'}
                        </div>
                      </div>
                      {trade ? (
                        <Link to={`/drop/${d.slug}`} className="admin-btn h-10 px-4 text-[13px]">
                          Раздача
                        </Link>
                      ) : (
                        <button type="button" onClick={() => setTradeModal(true)} className="hud-btn !h-10 px-4 text-[13px]">
                          Добавить ссылку
                        </button>
                      )}
                    </div>
                  ))}
                  {needsTrade && onTheWay.length === 0 && (
                    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[var(--hud-bg-3)] px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-bold text-mist">Добавьте ссылку на обмен Steam</div>
                        <div className="text-[12px] text-haze">Без неё не попасть в раздачи скинов. Указываете один раз, на экране она скрыта.</div>
                      </div>
                      <button type="button" onClick={() => setTradeModal(true)} className="hud-btn !h-10 px-4 text-[13px]">
                        Добавить
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
              {/* ── Основное ── */}
              <div className="min-w-0">
                <div className="mb-3 overflow-x-auto">
                  <Seg
                    value={tab}
                    onChange={setTab}
                    options={[
                      { id: 'stats', label: 'Статистика' },
                      { id: 'participations', label: 'Участия', count: participations.length },
                      { id: 'skins', label: 'Раздачи скинов', count: hub?.skinDrops.length ?? 0 },
                      { id: 'wins', label: 'Победы', count: wins.length },
                      { id: 'channels', label: 'Каналы', count: hub?.channels.length ?? 0 },
                    ]}
                  />
                </div>

                {tab === 'stats' && <ViewerStatsTab live={liveLogins} />}

                {tab === 'participations' && (
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <Seg
                        value={filter}
                        onChange={setFilter}
                        options={[
                          { id: 'all', label: 'Все' },
                          { id: 'active', label: 'Идут', count: participationsData?.activeCount ?? 0 },
                          { id: 'won', label: 'Победы', count: participationsData?.wonCount ?? 0 },
                          { id: 'ended', label: 'С итогом' },
                        ]}
                      />
                      <div className="flex gap-2">
                        <input
                          type="search"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Стример или название"
                          className="hud-input !h-10 w-full px-3 text-[13px] sm:w-56"
                        />
                        <button
                          type="button"
                          onClick={() => void loadParticipations(false)}
                          disabled={loadingParticipations}
                          className="admin-btn h-10 shrink-0 px-3 text-[12px] disabled:opacity-50"
                          title="Обновить"
                        >
                          <svg className={`h-4 w-4 ${loadingParticipations ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    {loadingParticipations ? (
                      <div className="rounded-[18px] bg-[var(--hud-bg-solid)]">
                        <Loading />
                      </div>
                    ) : participationsError ? (
                      <div className="rounded-[18px] bg-[var(--hud-bg-solid)] p-8 text-center">
                        <p className="text-sm text-rose">{participationsError}</p>
                        <button type="button" onClick={() => void loadParticipations(false)} className="hud-btn mt-4 !h-10 px-4 text-[13px]">
                          Повторить
                        </button>
                      </div>
                    ) : filtered.length === 0 ? (
                      <div className="rounded-[18px] bg-[var(--hud-bg-solid)]">
                        <Empty>
                          {participations.length === 0
                            ? 'Участий пока нет — напишите ключевое слово в чате стримера или зайдите в раздачу'
                            : 'По фильтру ничего не нашли'}
                        </Empty>
                      </div>
                    ) : (
                      filtered.map((item) => <ParticipationCard key={`${item.giveawayId}-${item.myEntry.entryTimestamp}`} item={item} dfLocale={dfLocale} />)
                    )}
                  </div>
                )}

                {tab === 'skins' && <SkinDropsTab items={hub?.skinDrops ?? null} trade={trade} />}

                {tab === 'wins' && (
                  <div className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]">
                    {!stats ? (
                      <Loading />
                    ) : wins.length === 0 ? (
                      <Empty>Побед пока нет — всё впереди</Empty>
                    ) : (
                      <ul className="divide-y divide-white/[0.05]">
                        {wins.map((w, i) => {
                          const status = 'status' in w ? w.status : 'WON';
                          const tone: Tone = status === 'WON' ? 'mint' : status === 'REROLLED' ? 'amber' : 'rose';
                          return (
                            <li key={`${w.giveawayId}-${i}`} className="flex flex-wrap items-center gap-3 px-5 py-3">
                              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${status === 'WON' ? 'bg-mint/12 text-mint' : 'bg-white/[0.05] text-shade'}`}>
                                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3" />
                                </svg>
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-[14px] font-bold text-mist">{w.giveawayTitle}</div>
                                <div className="text-[12px] text-haze">
                                  <a href={`https://twitch.tv/${w.streamerName}`} target="_blank" rel="noreferrer" className="hover:text-mist">
                                    @{w.streamerName}
                                  </a>{' '}
                                  · {format(new Date(w.wonAt), 'd MMM yyyy, HH:mm', { locale: dfLocale })}
                                </div>
                              </div>
                              <Pill tone={tone}>{status === 'WON' ? 'Победа' : status === 'REROLLED' ? 'Реролл' : 'Блок'}</Pill>
                              <Link to={`/fairness/${w.giveawayId}`} className="admin-btn h-8 px-3 text-[12px]">
                                Сертификат
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {tab === 'channels' && (
                  <div className="flex flex-col gap-4">
                    <div className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]">
                      <div className="flex items-center justify-between px-5 pb-2 pt-4">
                        <h3 className="text-[15px] font-bold text-mist">Где вы смотрите</h3>
                        <span className="text-[12px] text-shade">пока стример в эфире</span>
                      </div>
                      {!hub ? (
                        <Loading />
                      ) : hub.channels.length === 0 ? (
                        <Empty>Пока нет данных — бот начнёт считать время, когда вы зайдёте на стрим с ботом 1MP Studio</Empty>
                      ) : (
                        <ChannelsTable channels={hub.channels} />
                      )}
                    </div>

                    <div className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)] p-5">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-[15px] font-bold text-mist">
                          Подписки на Twitch <span className="font-num text-shade">{edges.length}</span>
                        </h3>
                        <div className="flex gap-2">
                          <input
                            type="search"
                            value={channelSearch}
                            onChange={(e) => setChannelSearch(e.target.value)}
                            placeholder="Найти канал"
                            className="hud-input !h-9 w-44 px-3 text-[13px]"
                          />
                          <button type="button" onClick={() => void refreshFollows()} disabled={refreshingFollows || loadingFollows} className="admin-btn h-9 px-3 text-[12px] disabled:opacity-50">
                            {refreshingFollows ? 'Обновляем…' : 'Обновить'}
                          </button>
                        </div>
                      </div>
                      <FollowedChannelsGrid isLoading={loadingFollows} edges={filteredEdges} error={followsError} tone="soft" layout="grid" />
                    </div>
                  </div>
                )}
              </div>

              {/* ── Боковая колонка ── */}
              <aside className="flex min-w-0 flex-col gap-4">
                <SteamTradeCard initial={trade} />

                <section className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]">
                  <div className="flex items-center gap-2 px-5 pb-2 pt-4">
                    {live.length > 0 && <span className="h-2 w-2 animate-pulse rounded-full bg-rose" aria-hidden />}
                    <h3 className="text-[15px] font-bold text-mist">Раздачи сейчас</h3>
                    <span className="font-num text-[12px] text-shade">{live.length}</span>
                  </div>
                  {live.length === 0 ? (
                    <p className="px-5 pb-5 text-[13px] text-shade">Сейчас никто не раздаёт — загляните позже.</p>
                  ) : (
                    <ul className="px-2 pb-2">
                      {live.slice(0, 5).map((d) => (
                        <li key={d.slug}>
                          <Link to={`/drop/${d.slug}`} className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-white/[0.04]">
                            <div className="grid h-10 w-12 shrink-0 place-items-center" style={{ background: `radial-gradient(closest-side, ${d.rarityColor}40, transparent)` }}>
                              <img src={d.skinImage} alt="" className="max-h-full max-w-full object-contain" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[13px] font-bold text-mist">{splitSkin(d.skinName).skin}</div>
                              <div className="truncate text-[11px] text-haze">
                                {d.streamer.name} · {fmtNum(d.entriesCount)} уч.
                              </div>
                            </div>
                            {d.price ? (
                              <span className="shrink-0 font-num text-[12px] font-bold" style={{ color: d.rarityColor }}>
                                {fmtNum(d.price)} ₽
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <Link to="/draw" className="flex items-center justify-between rounded-[18px] bg-[var(--hud-bg-solid)] px-5 py-4 transition-colors hover:bg-[var(--hud-bg-3)]">
                  <div>
                    <div className="text-[14px] font-bold text-mist">Быстрый отбор</div>
                    <div className="text-[12px] text-haze">Розыгрыш по чату любого канала</div>
                  </div>
                  <span className="text-haze" aria-hidden>
                    →
                  </span>
                </Link>
              </aside>
            </div>
          </div>
        </Container>
      </main>

      <PublicFooter width="xl">
        <span className="mx-auto text-xs text-shade">Кабинет зрителя 1MP Studio</span>
      </PublicFooter>

      {tradeModal && (
        <TradeUrlModal
          onClose={() => setTradeModal(false)}
          onSaved={async () => {
            setTradeModal(false);
            toast.success('Ссылка сохранена');
            loadHub();
            await fetchMe();
          }}
        />
      )}
    </PublicPage>
  );
}

/* ═══════════════════ Участие в розыгрыше ═══════════════════ */

function ParticipationCard({ item, dfLocale }: { item: ViewerParticipationItem; dfLocale: ReturnType<typeof dateFnsLocaleForUi> }) {
  const out = OUTCOME[item.myEntry.outcome];
  const activeWinners = item.winners.filter((w) => w.status === 'WON');
  const rolls = item.fairness?.rolls ?? [];
  const hasRolled = activeWinners.length > 0 || rolls.length > 0;
  const markers: TicketMarker[] =
    rolls.length > 0
      ? rolls.map((r) => ({ ticket: r.winningTicket, username: r.winnerUsername, kind: r.outcome === 'WON' ? 'won' : 'rerolled' }))
      : activeWinners
          .filter((w) => typeof w.winningTicket === 'number')
          .map((w) => ({ ticket: w.winningTicket!, username: w.username, kind: 'won' as const }));
  const won = item.myEntry.outcome === 'WON';
  const ticket =
    item.myEntry.ticketFrom !== null
      ? item.myEntry.ticketFrom === item.myEntry.ticketTo
        ? `#${item.myEntry.ticketFrom}`
        : `#${item.myEntry.ticketFrom}–${item.myEntry.ticketTo}`
      : 'в пуле';
  const luck = item.myEntry.isEligible ? (item.myEntry.luck ?? null) : null;
  // Пока список открыт, номера билетов ещё не выданы — показываем их количество
  const ticketCell = luck && !luck.final ? `${luck.weight} шт.` : ticket;
  const myRange =
    item.myEntry.ticketFrom !== null && item.myEntry.ticketTo !== null
      ? item.myEntry.ticketFrom === item.myEntry.ticketTo
        ? `№${item.myEntry.ticketFrom}`
        : `№${item.myEntry.ticketFrom}–${item.myEntry.ticketTo}`
      : null;
  const decisive = rolls.find((r) => r.outcome === 'WON') ?? rolls[rolls.length - 1];

  return (
    <article className="overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)]" style={won ? { boxShadow: 'inset 3px 0 0 #4ade80' } : undefined}>
      <div className="flex flex-wrap items-center gap-3 px-5 pb-3 pt-4">
        <Avatar url={item.channel.avatar} name={item.channel.displayName || item.channel.login} size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-[15px] font-bold text-mist">{giveawayTitle(item.title) || item.channel.displayName || item.channel.login}</h3>
            {item.status === 'ACTIVE' && (
              <Pill tone="mint" dot>
                идёт
              </Pill>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-haze">
            <a href={`https://twitch.tv/${item.channel.login}`} target="_blank" rel="noreferrer" className="font-semibold hover:text-mist">
              @{item.channel.login}
            </a>
            <span className="text-shade">·</span>
            <span>{item.source === 'PUBLIC_DRAW' ? 'Быстрый отбор' : item.source === 'SKIN_DROP' ? 'Раздача скина' : entryModeLabel(item.entryMode, item.keywords)}</span>
            <span className="text-shade">·</span>
            <span className="font-num">{format(new Date(item.myEntry.entryTimestamp), 'd MMM, HH:mm', { locale: dfLocale })}</span>
          </div>
        </div>
        <Pill tone={out.tone}>{item.myEntry.outcome === 'REROLLED' && item.myEntry.rerollReason === 'NO_RESPONSE' ? 'Реролл: нет ответа' : out.label}</Pill>
      </div>

      <div className="grid grid-cols-3 gap-2 px-5">
        <div className="rounded-xl bg-[var(--hud-bg-3)] px-3 py-2">
          <div className="text-[11px] text-shade">{luck && !luck.final ? 'Мои билеты' : 'Мой билет'}</div>
          <div className="font-num text-[14px] font-bold text-mist">{ticketCell}</div>
        </div>
        <div className="rounded-xl bg-[var(--hud-bg-3)] px-3 py-2">
          <div className="text-[11px] text-shade">Билетов в пуле</div>
          <div className="font-num text-[14px] font-bold text-mist">{fmtNum(item.myEntry.totalTickets)}</div>
        </div>
        <div className="rounded-xl bg-[var(--hud-bg-3)] px-3 py-2">
          <div className="text-[11px] text-shade">Мой шанс</div>
          <div className="font-num text-[14px] font-bold text-mint">
            {item.myEntry.winChancePercent !== null
              ? `${luck && !luck.final ? '≈' : ''}${Number(item.myEntry.winChancePercent.toFixed(2))}%`
              : '—'}
          </div>
        </div>
      </div>

      {luck && (item.status === 'ACTIVE' || hasRolled) && (
        <div className="px-5 pt-2">
          <MyTicketsCard luck={luck} compact />
        </div>
      )}

      <div className="px-5 pb-4 pt-3">
        {hasRolled ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[12px] text-shade">{activeWinners.length > 1 ? 'Победители' : 'Победитель'}</span>
              {activeWinners.length > 0 ? (
                activeWinners.map((w, i) => (
                  <Link
                    key={`${w.twitchUserId}-${i}`}
                    to={`/user/${w.username}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-mint/10 px-2 py-0.5 text-[12px] font-bold text-mist hover:text-mint"
                  >
                    {w.username}
                    {w.winningTicket !== null && <span className="font-num text-[11px] text-mint">#{w.winningTicket}</span>}
                  </Link>
                ))
              ) : (
                <span className="text-[12px] text-haze">ещё не утверждён</span>
              )}
            </div>
            {item.myEntry.totalTickets > 0 && (
              <TicketPoolBar totalTickets={item.myEntry.totalTickets} myTicketFrom={item.myEntry.ticketFrom} myTicketTo={item.myEntry.ticketTo} markers={markers} compact />
            )}
            {myRange && decisive && (
              <p className="text-[12px] leading-relaxed text-haze">
                Твои билеты <span className="font-num font-semibold text-mist">{myRange}</span>. Выпал{' '}
                <span className="font-num font-semibold text-mist">№{decisive.winningTicket}</span>
                {won ? (
                  <span className="font-semibold text-mint"> — это твой билет!</span>
                ) : (
                  <>
                    {' '}— он у <span className="font-semibold text-mist">{decisive.winnerUsername}</span>.
                  </>
                )}
              </p>
            )}
          </div>
        ) : item.status === 'CANCELLED' ? (
          <p className="text-[12px] text-shade">Розыгрыш отменён</p>
        ) : (
          <p className="flex items-center gap-2 text-[12px] text-haze">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-peach" aria-hidden />
            Билет в пуле — ждём бросок стримера
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-white/[0.02] px-5 py-2.5 text-[12px]">
        <span className={item.myEntry.isEligible ? 'text-haze' : 'font-semibold text-rose'}>
          {item.myEntry.isEligible
            ? item.myEntry.entryMessage
              ? `Сообщение: «${item.myEntry.entryMessage}»`
              : luck
                ? `Билетов: ${luck.weight}`
                : `Вес заявки ×${item.myEntry.entryWeight}`
            : `Отказ: ${item.myEntry.rejectionReason || 'правила канала'}`}
        </span>
        {hasRolled && (
          <Link to={`/fairness/${item.giveawayId}`} className="font-semibold text-haze transition-colors hover:text-mist">
            Сертификат честности →
          </Link>
        )}
      </div>
    </article>
  );
}

/* ═══════════════════ Раздачи скинов ═══════════════════ */

function SkinDropsTab({ items, trade }: { items: ViewerSkinDropItem[] | null; trade: string | null }) {
  if (!items)
    return (
      <div className="rounded-[18px] bg-[var(--hud-bg-solid)]">
        <Loading />
      </div>
    );
  if (items.length === 0)
    return (
      <div className="rounded-[18px] bg-[var(--hud-bg-solid)]">
        <Empty>Вы ещё не участвовали в раздачах скинов — ссылку на раздачу стример кидает в чат</Empty>
      </div>
    );
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {items.map((d) => {
        const n = splitSkin(d.skinName);
        const live = d.status === 'OPEN' || d.status === 'DRAWING';
        return (
          <Link
            key={d.slug}
            to={`/drop/${d.slug}`}
            className="group flex overflow-hidden rounded-[18px] bg-[var(--hud-bg-solid)] transition-colors hover:bg-[var(--hud-bg-3)]"
            style={d.won ? { boxShadow: `inset 3px 0 0 ${d.rarityColor}` } : undefined}
          >
            <div className="relative grid w-32 shrink-0 place-items-center p-3" style={{ background: `radial-gradient(70% 70% at 50% 55%, ${d.rarityColor}38, transparent 75%)` }}>
              <img src={d.skinImage} alt="" loading="lazy" className="max-h-20 w-full object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.5)]" style={{ rotate: '-10deg' }} />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1 py-3 pr-4">
              <div className="flex items-center gap-2">
                <span className="truncate text-[12px] text-haze">
                  {d.statTrak && <span className="text-amber-300">ST™ </span>}
                  {n.weapon}
                  {d.exterior ? ` · ${EXTERIOR_LABEL[d.exterior]}` : ''}
                </span>
              </div>
              <div className="truncate text-[15px] font-bold text-mist">{d.title || n.skin}</div>
              <div className="flex items-center gap-1.5 text-[12px] text-haze">
                <Avatar url={d.streamer.avatar} name={d.streamer.name} size={16} />
                <span className="truncate">{d.streamer.name}</span>
                <span className="text-shade">· {fmtNum(d.entriesCount)} уч.</span>
              </div>
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                {d.won ? (
                  <>
                    <Pill tone="mint">Вы выиграли{d.copies > 1 ? ` #${d.won.copyIndex}` : ''}</Pill>
                    {d.won.delivered ? (
                      <Pill tone="lilac">Отправлено</Pill>
                    ) : (
                      <Pill tone="amber">{trade ? 'Ждёт отправки' : 'Нужна трейд-ссылка'}</Pill>
                    )}
                  </>
                ) : live ? (
                  <Pill tone="accent" dot>
                    {d.status === 'DRAWING' ? 'Разыгрываем' : `идёт · ${fmtAgo(d.joinedAt)}`}
                  </Pill>
                ) : d.status === 'CANCELLED' ? (
                  <Pill tone="muted">Отменена</Pill>
                ) : (
                  <Pill tone="muted">Не выпало</Pill>
                )}
                {d.price ? (
                  <span className="ml-auto font-num text-[13px] font-bold" style={{ color: d.rarityColor }}>
                    {fmtNum(d.price)} ₽
                  </span>
                ) : null}
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

/* ═══════════════════ Каналы ═══════════════════ */

function ChannelsTable({ channels }: { channels: ViewerOverview['channels'] }) {
  const max = Math.max(1, ...channels.map((c) => c.watchMinutes));
  return (
    <ul className="px-2 pb-2">
      {channels.map((c) => (
        <li key={c.streamer.login} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-white/[0.025]">
          <Avatar url={c.streamer.avatar} name={c.streamer.name} size={34} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-3">
              <a href={`https://twitch.tv/${c.streamer.login}`} target="_blank" rel="noreferrer" className="truncate text-[14px] font-bold text-mist hover:text-peach">
                {c.streamer.name}
              </a>
              <span className="shrink-0 font-num text-[13px] font-bold text-mist">{fmtWatch(c.watchMinutes)}</span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full bg-peach" style={{ width: `${Math.max(3, (c.watchMinutes / max) * 100)}%` }} />
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-shade">
              <span>
                <span className="font-num text-haze">{fmtNum(c.messages)}</span> сообщ.
              </span>
              <span>
                серия <span className="font-num text-amber-300">{c.currentStreak}</span>
                {c.bestStreak > c.currentStreak ? ` · лучшая ${c.bestStreak}` : ''}
              </span>
              <span>был {fmtAgo(c.updatedAt)}</span>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
