import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { publicApi, type TwitchUserStats, type FollowedChannel } from '../api/public.api';
import {
  fairnessApi,
  type ViewerParticipationItem,
  type ViewerParticipationOutcome,
  type ViewerParticipationsResponse,
} from '../api/fairness.api';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { FollowedChannelsGrid } from '../components/FollowedChannelsGrid';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { btnPrimary } from '../theme/publicUi';
import { glassNested, glassPanel, inputDashboard } from '../components/streamer-dashboard/dashboardUi';
import { UserAvatar } from '../components/common/UserAvatar';
import { WinnerStatusBadge } from '../components/common/WinnerStatusBadge';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { initialOf } from '../utils/deterministicAvatar';
import {
  TicketPoolBar,
  type TicketMarker,
} from '../components/fairness';

function LogoutIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
      />
    </svg>
  );
}

type DashboardTab = 'participations' | 'wins' | 'follows';
type ParticipationFilter = 'all' | 'active' | 'won' | 'ended';

function outcomeMeta(outcome: ViewerParticipationOutcome, rerollReason: string | null) {
  switch (outcome) {
    case 'WON':
      return {
        label: '🏆 Вы победили!',
        cls: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.18)]',
      };
    case 'PENDING_DRAW':
      return {
        label: 'Ожидание ролла',
        cls: 'border-peach/35 bg-peach/15 text-lilac',
      };
    case 'NOT_SELECTED':
      return {
        label: 'Выпал другой билет',
        cls: 'border-mist/15 bg-mist/[0.06] text-haze',
      };
    case 'REROLLED':
      return {
        label: rerollReason === 'NO_RESPONSE' ? 'Реролл (нет ответа)' : 'Был реролл',
        cls: 'border-amber-400/35 bg-amber-500/15 text-amber-300',
      };
    case 'REJECTED_RULES':
      return {
        label: 'Не прошёл правила',
        cls: 'border-orange-400/35 bg-orange-500/15 text-orange-300',
      };
    case 'BLOCKED':
      return {
        label: 'Заблокирован',
        cls: 'border-rose/35 bg-rose/15 text-rose',
      };
    case 'CANCELLED':
      return {
        label: 'Розыгрыш отменён',
        cls: 'border-mist/12 bg-black/30 text-shade',
      };
  }
}

function entryModeLabel(mode: string, keywords: string[]): string {
  if (mode === 'channel_points') return 'Баллы канала';
  if (mode === 'any_message') return 'Любое сообщение';
  if (keywords.length > 0) return `Слово: ${keywords.join(', ')}`;
  return 'Ключевое слово';
}

export default function ViewerDashboardPage() {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const navigate = useNavigate();

  const viewer = useViewerAuthStore((s) => s.viewer);
  const isAuthenticated = useViewerAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useViewerAuthStore((s) => s.sessionChecked);
  const fetchMe = useViewerAuthStore((s) => s.fetchMe);
  const logout = useViewerAuthStore((s) => s.logout);

  const [activeTab, setActiveTab] = useState<DashboardTab>('participations');
  const [stats, setStats] = useState<TwitchUserStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);

  const [participationsData, setParticipationsData] =
    useState<ViewerParticipationsResponse | null>(null);
  const [isLoadingParticipations, setIsLoadingParticipations] = useState(false);
  const [participationsError, setParticipationsError] = useState<string | null>(null);
  const [participationFilter, setParticipationFilter] = useState<ParticipationFilter>('all');
  const [participationSearch, setParticipationSearch] = useState('');

  const [edges, setEdges] = useState<FollowedChannel[]>([]);
  const [isLoadingFollows, setIsLoadingFollows] = useState(false);
  const [followsError, setFollowsError] = useState<string | null>(null);
  const [channelSearch, setChannelSearch] = useState('');
  const [isRefreshingFollows, setIsRefreshingFollows] = useState(false);

  const handleRefreshFollows = useCallback(async () => {
    if (!viewer || isRefreshingFollows) return;
    setIsRefreshingFollows(true);
    setFollowsError(null);
    try {
      const fresh = await publicApi.getTwitchUserFollows(viewer.twitchUserId, true);
      setEdges(fresh);
      toast.success(t('viewerDashboard.followsRefreshed', 'Список каналов обновлён'));
    } catch {
      setFollowsError(t('viewerDashboard.followsLoadError'));
      toast.error(t('viewerDashboard.followsLoadError', 'Не удалось обновить подписки'));
    } finally {
      setIsRefreshingFollows(false);
    }
  }, [viewer, isRefreshingFollows, t]);

  useEffect(() => {
    if (!sessionChecked) {
      void fetchMe();
    }
  }, [sessionChecked, fetchMe]);

  useEffect(() => {
    if (sessionChecked && !isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [sessionChecked, isAuthenticated, navigate]);

  const loadParticipations = useCallback(async (silent = false) => {
    if (!silent) setIsLoadingParticipations(true);
    setParticipationsError(null);
    try {
      const res = await fairnessApi.getMyParticipations();
      setParticipationsData(res);
    } catch {
      if (viewer?.twitchUserId) {
        try {
          const pubRes = await fairnessApi.getPublicUserParticipations(viewer.twitchUserId);
          setParticipationsData(pubRes);
        } catch {
          setParticipationsError('Не удалось загрузить историю участий');
        }
      } else {
        setParticipationsError('Не удалось загрузить историю участий');
      }
    } finally {
      if (!silent) setIsLoadingParticipations(false);
    }
  }, [viewer?.twitchUserId]);

  useEffect(() => {
    if (!viewer) return;
    void loadParticipations(false);
  }, [viewer, loadParticipations]);

  useEffect(() => {
    if (!viewer) return;
    setIsLoadingStats(true);
    publicApi
      .getTwitchUserStats(viewer.twitchUserId)
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setIsLoadingStats(false));
  }, [viewer]);

  useEffect(() => {
    if (!viewer) return;
    setIsLoadingFollows(true);
    setFollowsError(null);
    publicApi
      .getTwitchUserFollows(viewer.twitchUserId)
      .then(setEdges)
      .catch(() => setFollowsError(t('viewerDashboard.followsLoadError')))
      .finally(() => setIsLoadingFollows(false));
  }, [viewer, t]);

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  const wins = useMemo(() => {
    return stats?.giveawayEvents ?? stats?.winsHistory ?? [];
  }, [stats]);

  const participations = useMemo(() => {
    return participationsData?.items ?? [];
  }, [participationsData]);

  const totalEntriesDisplay = useMemo(() => {
    return Math.max(participationsData?.total ?? 0, stats?.participationCount ?? 0);
  }, [participationsData?.total, stats?.participationCount]);

  const filteredParticipations = useMemo(() => {
    const q = participationSearch.trim().toLowerCase();
    return participations.filter((item) => {
      if (participationFilter === 'active' && item.status !== 'ACTIVE') return false;
      if (participationFilter === 'won' && item.myEntry.outcome !== 'WON') return false;
      if (
        participationFilter === 'ended' &&
        item.status === 'ACTIVE' &&
        item.myEntry.outcome === 'PENDING_DRAW'
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.channel.login.toLowerCase().includes(q) ||
        item.channel.displayName.toLowerCase().includes(q) ||
        item.winners.some((w) => w.username.toLowerCase().includes(q))
      );
    });
  }, [participations, participationFilter, participationSearch]);

  const filteredEdges = useMemo(() => {
    const q = channelSearch.trim().toLowerCase();
    if (!q) return edges;
    return edges.filter(
      (e) =>
        e.channelName.toLowerCase().includes(q) ||
        e.channelLogin.toLowerCase().includes(q),
    );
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

  return (
    <PublicPage>
      {/* Навигация */}
      <PublicNav width="xl" logoSize="sm">
        <Link
          to="/"
          className="text-xs font-medium text-haze transition-colors hover:text-mist sm:text-sm"
        >
          {t('viewerDashboard.backToSearch')}
        </Link>
        {viewer && (
          <div
            className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105"
            title={viewer.twitchUsername}
          >
            {viewer.twitchAvatar ? (
              <img
                src={getTwitchAvatarUrl(viewer.twitchAvatar, 70) || viewer.twitchAvatar}
                alt={viewer.twitchUsername}
                className="h-8 w-8 rounded-full border border-line-soft object-cover transition-all hover:border-lilac"
              />
            ) : (
              <span className="grid h-8 w-8 place-items-center rounded-full border border-line-soft bg-elevated font-num text-xs font-bold text-lilac">
                {initialOf(viewer.twitchUsername)}
              </span>
            )}
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-canvas bg-lilac" />
          </div>
        )}
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-soft bg-elevated/70 text-shade transition-all hover:border-rose/50 hover:bg-rose/10 hover:text-rose active:scale-95"
          title={t('layout.logout')}
          aria-label={t('layout.logout')}
        >
          <LogoutIcon />
        </button>
      </PublicNav>

      <main className="flex-1">
        <Container width="xl" className="py-8 sm:py-10">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
            {/* Карточка профиля зрителя */}
            {viewer && (
              <div className={`${glassPanel} p-5 sm:p-7`}>
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-center gap-4 sm:gap-5">
                    <UserAvatar
                      url={viewer.twitchAvatar}
                      username={viewer.twitchUsername}
                      size="lg"
                      className="!h-16 !w-16 sm:!h-20 sm:!w-20 ring-2 ring-peach/25 ring-offset-2 ring-offset-plum"
                    />

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="vl-display truncate text-xl font-bold text-mist sm:text-2xl">
                          {viewer.twitchUsername}
                        </h1>
                        <span className="rounded-full border border-peach/30 bg-peach/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-peach">
                          Зритель
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
                        <Link
                          to={`/user/${viewer.twitchUsername}`}
                          className="text-haze transition-colors hover:text-mist"
                        >
                          {t('viewerDashboard.publicProfile')}
                        </Link>
                        <span className="text-shade" aria-hidden>
                          ·
                        </span>
                        <a
                          href={`https://twitch.tv/${viewer.twitchUsername}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-lilac transition-colors hover:text-mist"
                        >
                          <svg className="h-3 w-3 fill-current" viewBox="0 0 24 24" aria-hidden>
                            <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
                          </svg>
                          <span>{t('viewerDashboard.openTwitch')}</span>
                        </a>
                      </div>
                    </div>
                  </div>

                  {/* Правая сторона: кликабельные метрики */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[30rem]">
                    <div className={`${glassNested} p-3 text-center`}>
                      <p className="font-num text-[10px] uppercase tracking-wider text-shade">
                        {t('viewerDashboard.accountAge')}
                      </p>
                      <p className="mt-1 font-num text-lg font-bold tabular-nums text-mist">
                        {isLoadingStats ? '…' : `${stats?.accountAgeDays ?? 0} ${t('common.daysShort')}`}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab('participations')}
                      className={`${glassNested} p-3 text-center transition-colors hover:border-peach/40 ${
                        activeTab === 'participations' ? 'ring-1 ring-peach/45' : ''
                      }`}
                    >
                      <p className="font-num text-[10px] uppercase tracking-wider text-shade">
                        {t('viewerDashboard.giveawayEntries')}
                      </p>
                      <p className="mt-1 font-num text-lg font-bold tabular-nums text-peach">
                        {isLoadingParticipations && isLoadingStats ? '…' : totalEntriesDisplay}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('wins')}
                      className={`${glassNested} p-3 text-center transition-colors hover:border-emerald-400/40 ${
                        activeTab === 'wins' ? 'ring-1 ring-emerald-400/45' : ''
                      }`}
                    >
                      <p className="font-num text-[10px] uppercase tracking-wider text-shade">
                        {t('viewerDashboard.wins')}
                      </p>
                      <p className="mt-1 font-num text-lg font-bold tabular-nums text-emerald-400">
                        {isLoadingStats ? '…' : Math.max(wins.length, participationsData?.wonCount ?? 0)}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('follows')}
                      className={`${glassNested} p-3 text-center transition-colors hover:border-lilac/40 ${
                        activeTab === 'follows' ? 'ring-1 ring-lilac/45' : ''
                      }`}
                    >
                      <p className="font-num text-[10px] uppercase tracking-wider text-shade">
                        {t('viewerDashboard.tabFollows')}
                      </p>
                      <p className="mt-1 font-num text-lg font-bold tabular-nums text-lilac">
                        {isLoadingFollows ? '…' : edges.length}
                      </p>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Вкладки навигации */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('participations')}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === 'participations'
                      ? 'bg-peach text-dusk shadow-xs'
                      : 'bg-veil/70 text-shade hover:bg-veil hover:text-mist'
                  }`}
                >
                  <span>{t('viewerDashboard.tabParticipations', 'Мои участия')}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-num text-[10px] tabular-nums ${
                      activeTab === 'participations'
                        ? 'bg-dusk/20 text-dusk'
                        : 'bg-canvas/50 text-shade'
                    }`}
                  >
                    {participations.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('wins')}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === 'wins'
                      ? 'bg-peach text-dusk shadow-xs'
                      : 'bg-veil/70 text-shade hover:bg-veil hover:text-mist'
                  }`}
                >
                  <span>{t('viewerDashboard.tabWins')}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-num text-[10px] tabular-nums ${
                      activeTab === 'wins' ? 'bg-dusk/20 text-dusk' : 'bg-canvas/50 text-shade'
                    }`}
                  >
                    {wins.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('follows')}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === 'follows'
                      ? 'bg-peach text-dusk shadow-xs'
                      : 'bg-veil/70 text-shade hover:bg-veil hover:text-mist'
                  }`}
                >
                  <span>{t('viewerDashboard.tabFollows')}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 font-num text-[10px] tabular-nums ${
                      activeTab === 'follows'
                        ? 'bg-dusk/20 text-dusk'
                        : 'bg-canvas/50 text-shade'
                    }`}
                  >
                    {edges.length}
                  </span>
                </button>
              </div>

              {activeTab === 'participations' && (
                <button
                  type="button"
                  onClick={() => void loadParticipations(false)}
                  disabled={isLoadingParticipations}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-mist/10 bg-veil/60 px-3 py-1.5 text-xs font-medium text-haze transition-colors hover:bg-veil hover:text-mist disabled:opacity-50"
                >
                  <svg
                    className={`h-3.5 w-3.5 ${isLoadingParticipations ? 'animate-spin' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                    />
                  </svg>
                  <span>Обновить</span>
                </button>
              )}
            </div>

            {/* ==============================================================
                ВКЛАДКА 1: МОИ УЧАСТИЯ + ЧЕСТНОСТЬ РЕЗУЛЬТАТА ПОСЛЕ РОЛЛА
               ============================================================== */}
            {activeTab === 'participations' && (
              <div className="space-y-4">
                {/* Фильтры и поиск */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `Все (${participations.length})` },
                        {
                          id: 'active',
                          label: `Идёт сейчас (${participationsData?.activeCount ?? 0})`,
                        },
                        {
                          id: 'won',
                          label: `Мои победы (${participationsData?.wonCount ?? 0})`,
                        },
                        { id: 'ended', label: 'С результатом ролла' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setParticipationFilter(f.id)}
                        className={`rounded-lg px-3 py-1.5 font-num text-xs font-semibold transition-colors ${
                          participationFilter === f.id
                            ? 'border border-peach/45 bg-peach/20 text-mist'
                            : 'border border-mist/8 bg-veil/50 text-shade hover:text-mist'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-64">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-shade">
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>
                    <input
                      type="search"
                      value={participationSearch}
                      onChange={(e) => setParticipationSearch(e.target.value)}
                      placeholder="Поиск по стримеру или названию…"
                      className={`${inputDashboard} !py-1.5 pl-8 pr-3 text-xs`}
                    />
                  </div>
                </div>

                {isLoadingParticipations ? (
                  <div className="flex flex-col items-center justify-center py-16">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
                    <p className="mt-3 font-num text-xs text-shade">Загружаем ваши участия и билеты…</p>
                  </div>
                ) : participationsError ? (
                  <div className={`${glassPanel} p-8 text-center`}>
                    <p className="text-sm text-rose">{participationsError}</p>
                    <button
                      type="button"
                      onClick={() => void loadParticipations(false)}
                      className={`${btnPrimary} mt-4 px-4 py-2 text-xs`}
                    >
                      Повторить
                    </button>
                  </div>
                ) : filteredParticipations.length === 0 ? (
                  <div className={`${glassPanel} flex flex-col items-center justify-center py-16 text-center`}>
                    <div className="grid h-12 w-12 place-items-center rounded-2xl border border-peach/25 bg-peach/10 text-lilac">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                      </svg>
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-mist">
                      {participations.length === 0
                        ? 'У вас пока нет участий в розыгрышах'
                        : 'По выбранному фильтру участий не найдено'}
                    </h3>
                    <p className="mt-1.5 max-w-md px-4 text-xs leading-relaxed text-shade">
                      {participations.length === 0
                        ? 'Как только вы вступите в розыгрыш в чате стримера или в быстром отборе, здесь появится ваш билет, шанс на победу и полный криптографический отчёт после ролла.'
                        : 'Попробуйте сбросить фильтр или изменить поисковый запрос.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredParticipations.map((item: ViewerParticipationItem) => {
                      const out = outcomeMeta(item.myEntry.outcome, item.myEntry.rerollReason);
                      const entryDateStr = format(
                        new Date(item.myEntry.entryTimestamp),
                        'd MMM yyyy, HH:mm:ss',
                        { locale: dfLocale },
                      );
                      const activeWinners = item.winners.filter((w) => w.status === 'WON');
                      const rerolledWinners = item.winners.filter((w) => w.status !== 'WON');
                      const rolls = item.fairness?.rolls ?? [];
                      const hasRolled = activeWinners.length > 0 || rolls.length > 0;

                      const markers: TicketMarker[] =
                        rolls.length > 0
                          ? rolls.map((r) => ({
                              ticket: r.winningTicket,
                              username: r.winnerUsername,
                              kind: r.outcome === 'WON' ? 'won' : 'rerolled',
                            }))
                          : activeWinners
                              .filter((w) => typeof w.winningTicket === 'number')
                              .map((w) => ({
                                ticket: w.winningTicket!,
                                username: w.username,
                                kind: 'won' as const,
                              }));

                      return (
                        <article
                          key={`${item.giveawayId}-${item.myEntry.entryTimestamp}`}
                          className={`relative overflow-hidden rounded-2xl border bg-[#171b24]/95 transition-all hover:border-mist/20 ${
                            item.myEntry.outcome === 'WON'
                              ? 'border-emerald-400/40 shadow-[0_12px_40px_-18px_rgba(16,185,129,0.3)]'
                              : item.status === 'ACTIVE'
                                ? 'border-peach/30'
                                : 'border-mist/10'
                          }`}
                        >
                          {/* Верхняя полоса карточки: канал, название, статус */}
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mist/[0.08] bg-[#1b202c]/70 px-4 py-3.5 sm:px-5">
                            <div className="flex min-w-0 items-center gap-3">
                              <UserAvatar
                                url={item.channel.avatar}
                                username={item.channel.displayName || item.channel.login}
                                size="sm"
                                className="!h-10 !w-10 shrink-0 ring-1 ring-mist/15"
                              />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="truncate text-sm font-bold text-mist sm:text-base">
                                    {item.title}
                                  </h3>
                                  <span className="rounded-md border border-mist/10 bg-black/30 px-2 py-0.5 font-num text-[10px] text-shade">
                                    {item.source === 'PUBLIC_DRAW' ? 'Быстрый отбор' : 'Панель стримера'}
                                  </span>
                                  {item.status === 'ACTIVE' && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-num text-[10px] font-bold text-emerald-300">
                                      <span className="vl-pulse h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                      LIVE
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-haze">
                                  <a
                                    href={`https://twitch.tv/${item.channel.login}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="font-semibold text-lilac hover:text-mist"
                                  >
                                    @{item.channel.login}
                                  </a>
                                  <span className="text-shade">·</span>
                                  <span>{entryModeLabel(item.entryMode, item.keywords)}</span>
                                </div>
                              </div>
                            </div>

                            <span
                              className={`shrink-0 rounded-full border px-3 py-1 font-num text-xs font-bold ${out.cls}`}
                            >
                              {out.label}
                            </span>
                          </div>

                          {/* Основное тело из 2 секций: 1) Моё участие  2) Результаты после ролла + честность */}
                          <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 lg:grid-cols-12">
                            {/* Левая колонка: Моё участие и билет */}
                            <div className="flex flex-col justify-between rounded-xl border border-mist/8 bg-[#12151e] p-3.5 lg:col-span-5">
                              <div>
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-num text-[10px] font-bold uppercase tracking-wider text-shade">
                                    Моё участие и билет
                                  </span>
                                  <span className="font-num text-[11px] text-shade">{entryDateStr}</span>
                                </div>

                                <div className="mt-3 grid grid-cols-3 gap-2">
                                  <div className="rounded-lg border border-peach/25 bg-peach/10 px-2.5 py-2">
                                    <span className="block font-num text-[10px] text-haze">Мой билет</span>
                                    <span className="mt-0.5 block font-num text-sm font-bold text-mist">
                                      {item.myEntry.ticketFrom !== null
                                        ? item.myEntry.ticketFrom === item.myEntry.ticketTo
                                          ? `#${item.myEntry.ticketFrom}`
                                          : `#${item.myEntry.ticketFrom}–#${item.myEntry.ticketTo}`
                                        : 'В пуле'}
                                    </span>
                                  </div>

                                  <div className="rounded-lg border border-mist/8 bg-black/25 px-2.5 py-2">
                                    <span className="block font-num text-[10px] text-shade">Всего в пуле</span>
                                    <span className="mt-0.5 block font-num text-sm font-bold text-mist">
                                      {item.myEntry.totalTickets.toLocaleString('ru-RU')} бил.
                                    </span>
                                  </div>

                                  <div className="rounded-lg border border-mist/8 bg-black/25 px-2.5 py-2">
                                    <span className="block font-num text-[10px] text-shade">Мой шанс</span>
                                    <span className="mt-0.5 block font-num text-sm font-bold text-emerald-300">
                                      {item.myEntry.winChancePercent !== null
                                        ? `${item.myEntry.winChancePercent}%`
                                        : '—'}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-mist/8 pt-2.5 text-[11px]">
                                {item.myEntry.entryMessage ? (
                                  <span className="max-w-full truncate text-haze">
                                    Сообщение:{' '}
                                    <code className="rounded bg-black/40 px-1.5 py-0.5 text-mist">
                                      {item.myEntry.entryMessage}
                                    </code>
                                  </span>
                                ) : (
                                  <span className="text-shade">
                                    Вес заявки: <strong className="text-mist">×{item.myEntry.entryWeight}</strong>
                                  </span>
                                )}

                                {!item.myEntry.isEligible ? (
                                  <span className="font-semibold text-rose">
                                    Причина отказа: {item.myEntry.rejectionReason || 'правила канала'}
                                  </span>
                                ) : (
                                  <span className="font-num text-emerald-400/90">Допущен ✓</span>
                                )}
                              </div>
                            </div>

                            {/* Правая колонка: Результаты после ролла и доказательство честности */}
                            <div className="flex flex-col justify-between rounded-xl border border-mist/8 bg-[#12151e] p-3.5 lg:col-span-7">
                              {hasRolled ? (
                                <div className="space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-num text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                                      Результаты после ролла
                                    </span>
                                    {rolls.length > 0 && (
                                      <span className="font-num text-[11px] text-shade">
                                        Бросков: <strong className="text-mist">{rolls.length}</strong>
                                        {rerolledWinners.length > 0 ? ` · рероллов: ${rerolledWinners.length}` : ''}
                                      </span>
                                    )}
                                  </div>

                                  {/* Победители */}
                                  <div className="flex flex-wrap items-center gap-2">
                                    {activeWinners.length > 0 ? (
                                      activeWinners.map((w, wIdx) => (
                                        <div
                                          key={`${w.twitchUserId}-${wIdx}`}
                                          className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs"
                                        >
                                          <span className="text-emerald-300">🏆</span>
                                          <Link
                                            to={`/user/${w.username}`}
                                            className="font-bold text-mist hover:text-emerald-300"
                                          >
                                            @{w.username}
                                          </Link>
                                          {w.winningTicket !== null && (
                                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-num text-[11px] font-bold text-emerald-200">
                                              Билет #{w.winningTicket}
                                            </span>
                                          )}
                                        </div>
                                      ))
                                    ) : (
                                      <span className="text-xs text-shade">
                                        Активный победитель ещё не утверждён (выполнен реролл или отсев по правилам)
                                      </span>
                                    )}
                                  </div>

                                  {/* Визуальная шкала пула билетов */}
                                  {item.myEntry.totalTickets > 0 && (
                                    <TicketPoolBar
                                      totalTickets={item.myEntry.totalTickets}
                                      myTicketFrom={item.myEntry.ticketFrom}
                                      myTicketTo={item.myEntry.ticketTo}
                                      markers={markers}
                                      compact
                                    />
                                  )}
                                </div>
                              ) : item.status === 'CANCELLED' ? (
                                <div className="flex h-full flex-col justify-center py-2">
                                  <span className="font-num text-xs font-semibold text-shade">
                                    Розыгрыш был завершён или отменён
                                  </span>
                                </div>
                              ) : (
                                <div className="flex h-full flex-col justify-center gap-1.5 py-2">
                                  <div className="flex items-center gap-2">
                                    <span className="vl-pulse h-2 w-2 rounded-full bg-peach" />
                                    <span className="font-num text-xs font-bold text-lilac">
                                      Розыгрыш активен — ждём выбор победителя
                                    </span>
                                  </div>
                                  <p className="text-xs leading-relaxed text-haze">
                                    Ваш билет уже в пуле. Победитель определится сразу после броска стримера.
                                  </p>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Нижняя панель действий карточки */}
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-mist/[0.08] bg-[#141720]/80 px-4 py-2.5 sm:px-5">
                            <div className="flex items-center gap-2 text-xs">
                              {hasRolled ? (
                                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 13l4 4L19 7" />
                                  </svg>
                                  Результат зафиксирован
                                </span>
                              ) : item.status === 'CANCELLED' ? (
                                <span className="text-shade">Розыгрыш закрыт</span>
                              ) : (
                                <span className="text-haze">Ожидает розыгрыша</span>
                              )}
                            </div>


                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ==============================================================
                ВКЛАДКА 2: ПОБЕДЫ
               ============================================================== */}
            {activeTab === 'wins' && (
              <div>
                {isLoadingStats ? (
                  <div className="flex justify-center py-16">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
                  </div>
                ) : wins.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {wins.map((win, i) => {
                      const wonDate = format(new Date(win.wonAt), 'd MMM yyyy, HH:mm', {
                        locale: dfLocale,
                      });
                      const winStatus = 'status' in win ? (win.status as string) : 'WON';
                      const winRerollReason =
                        'rerollReason' in win ? (win.rerollReason as string | null) : null;

                      return (
                        <div
                          key={i}
                          className={`${glassNested} flex flex-col justify-between p-4 transition-colors hover:border-line hover:bg-veil/90`}
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2 text-xs text-mist">
                                <svg
                                  className="h-4 w-4 shrink-0 text-peach"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"
                                  />
                                </svg>
                                <span className="truncate font-semibold">{win.giveawayTitle}</span>
                              </div>

                              <WinnerStatusBadge
                                status={winStatus}
                                rerollReason={winRerollReason}
                              />
                            </div>

                            <p className="font-num text-[11px] text-shade">{wonDate}</p>
                          </div>

                          <div className="mt-3.5 space-y-2 border-t border-line-soft pt-2.5 text-xs">
                            <div className="flex items-center justify-between text-shade">
                              <span>{t('viewerDashboard.streamerLabel')}</span>
                              <a
                                href={`https://twitch.tv/${win.streamerName}`}
                                target="_blank"
                                rel="noreferrer"
                                className="font-medium text-mist transition-colors hover:text-peach"
                              >
                                @{win.streamerName}
                              </a>
                            </div>


                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div
                    className={`${glassPanel} flex flex-col items-center justify-center py-16 text-center`}
                  >
                    <div className="grid h-12 w-12 place-items-center rounded-full bg-peach/10 text-peach">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={1.5}
                          d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"
                        />
                      </svg>
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-mist">
                      {t('viewerDashboard.noWinsYet')}
                    </h3>
                    <p className="mt-1 max-w-sm text-xs text-shade">
                      {t('viewerDashboard.noWinsSubtitle')}
                    </p>
                    <Link to="/draw" className={`${btnPrimary} mt-5 px-4 py-2 text-xs`}>
                      {t('viewerDashboard.browseGiveaways')}
                    </Link>
                  </div>
                )}
              </div>
            )}

            {/* ==============================================================
                ВКЛАДКА 3: ПОДПИСКИ
               ============================================================== */}
            {activeTab === 'follows' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative w-full max-w-xs">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-shade">
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                        />
                      </svg>
                    </div>
                    <input
                      type="search"
                      value={channelSearch}
                      onChange={(e) => setChannelSearch(e.target.value)}
                      placeholder={t('viewerDashboard.searchChannels')}
                      className={`${inputDashboard} !py-1.5 pl-8 pr-7 text-xs`}
                    />
                    {channelSearch && (
                      <button
                        type="button"
                        onClick={() => setChannelSearch('')}
                        className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-shade hover:text-mist"
                      >
                        <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleRefreshFollows()}
                      disabled={isRefreshingFollows || isLoadingFollows}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line-soft bg-elevated/80 px-2.5 py-1 text-xs font-medium text-shade transition-all hover:border-lilac/40 hover:text-mist disabled:opacity-50"
                      title={t('viewerDashboard.refreshFollows', 'Синхронизировать с Twitch')}
                    >
                      <svg
                        className={`h-3.5 w-3.5 ${isRefreshingFollows ? 'animate-spin text-peach' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                        />
                      </svg>
                      <span>{isRefreshingFollows ? t('common.updating', 'Обновление...') : t('common.refresh', 'Обновить')}</span>
                    </button>
                    <span className="font-num text-xs text-shade">
                      Показано: {filteredEdges.length} из {edges.length}
                    </span>
                  </div>
                </div>

                <FollowedChannelsGrid
                  isLoading={isLoadingFollows}
                  edges={filteredEdges}
                  error={followsError}
                  tone="soft"
                  layout="grid"
                />
              </div>
            )}
          </div>
        </Container>
      </main>

      <PublicFooter width="xl">
        <span className="mx-auto text-xs text-shade">{t('viewerDashboard.footer')}</span>
      </PublicFooter>
    </PublicPage>
  );
}
