import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { publicApi, type TwitchUserStats, type FollowedChannel } from '../api/public.api';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { FollowedChannelsGrid } from '../components/FollowedChannelsGrid';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { btnGhost, btnPrimary } from '../theme/publicUi';
import { glassNested, glassPanel, inputDashboard } from '../components/streamer-dashboard/dashboardUi';
import { giveawayOutcomeLabel } from '../utils/giveawayOutcome';
import { UserAvatar } from '../components/common/UserAvatar';

type DashboardTab = 'wins' | 'follows';

export default function ViewerDashboardPage() {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const navigate = useNavigate();

  const viewer = useViewerAuthStore((s) => s.viewer);
  const isAuthenticated = useViewerAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useViewerAuthStore((s) => s.sessionChecked);
  const fetchMe = useViewerAuthStore((s) => s.fetchMe);
  const logout = useViewerAuthStore((s) => s.logout);

  const [activeTab, setActiveTab] = useState<DashboardTab>('wins');
  const [stats, setStats] = useState<TwitchUserStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [edges, setEdges] = useState<FollowedChannel[]>([]);
  const [isLoadingFollows, setIsLoadingFollows] = useState(false);
  const [followsError, setFollowsError] = useState<string | null>(null);
  const [channelSearch, setChannelSearch] = useState('');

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

  // Фильтрация каналов
  const filteredEdges = useMemo(() => {
    const q = channelSearch.trim().toLowerCase();
    if (!q) return edges;
    return edges.filter(
      (e) => e.channelName.toLowerCase().includes(q) || e.channelLogin.toLowerCase().includes(q)
    );
  }, [edges, channelSearch]);

  if (!sessionChecked || (!isAuthenticated && !viewer)) {
    return (
      <div className="vl flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
      </div>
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
        <LanguageSwitcher tone="soft" />
        <button
          type="button"
          onClick={() => void handleLogout()}
          className={`${btnGhost} px-3.5 py-1.5 text-xs sm:text-sm`}
        >
          {t('layout.logout')}
        </button>
      </PublicNav>

      <main className="flex-1">
        <Container width="xl" className="py-8 sm:py-10">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
            {/* Карточка профиля зрителя */}
            {viewer && (
              <div className={`${glassPanel} p-5 sm:p-7`}>
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                  {/* Левая сторона: Аватар, ник, ссылки */}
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
                        <span className="text-shade" aria-hidden>·</span>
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

                  {/* Правая сторона: Метрики */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[28rem]">
                    <div className={`${glassNested} p-3 text-center`}>
                      <p className="font-num text-[10px] uppercase tracking-wider text-shade">
                        {t('viewerDashboard.accountAge')}
                      </p>
                      <p className="mt-1 font-num text-lg font-bold tabular-nums text-mist">
                        {isLoadingStats ? '…' : `${stats?.accountAgeDays ?? 0} дн.`}
                      </p>
                    </div>

                    <div className={`${glassNested} p-3 text-center`}>
                      <p className="font-num text-[10px] uppercase tracking-wider text-shade">
                        {t('viewerDashboard.giveawayEntries')}
                      </p>
                      <p className="mt-1 font-num text-lg font-bold tabular-nums text-peach">
                        {isLoadingStats ? '…' : (stats?.participationCount ?? 0)}
                      </p>
                    </div>

                    <div className={`${glassNested} p-3 text-center`}>
                      <p className="font-num text-[10px] uppercase tracking-wider text-shade">
                        {t('viewerDashboard.wins')}
                      </p>
                      <p className="mt-1 font-num text-lg font-bold tabular-nums text-lilac">
                        {isLoadingStats ? '…' : wins.length}
                      </p>
                    </div>

                    <div className={`${glassNested} p-3 text-center`}>
                      <p className="font-num text-[10px] uppercase tracking-wider text-shade">
                        Подписок
                      </p>
                      <p className="mt-1 font-num text-lg font-bold tabular-nums text-mint">
                        {isLoadingFollows ? '…' : edges.length}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Вкладки навигации */}
            <div className="flex items-center gap-2 border-b border-line pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('wins')}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'wins'
                    ? 'bg-peach text-white shadow-xs'
                    : 'bg-veil/70 text-shade hover:bg-veil hover:text-mist'
                }`}
              >
                <span>{t('viewerDashboard.tabWins')}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-num text-[10px] tabular-nums ${
                    activeTab === 'wins' ? 'bg-white/20 text-white' : 'bg-canvas/50 text-shade'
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
                    ? 'bg-peach text-white shadow-xs'
                    : 'bg-veil/70 text-shade hover:bg-veil hover:text-mist'
                }`}
              >
                <span>{t('viewerDashboard.tabFollows')}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 font-num text-[10px] tabular-nums ${
                    activeTab === 'follows' ? 'bg-white/20 text-white' : 'bg-canvas/50 text-shade'
                  }`}
                >
                  {edges.length}
                </span>
              </button>
            </div>

            {/* Содержимое вкладки: Победы */}
            {activeTab === 'wins' && (
              <div>
                {isLoadingStats ? (
                  <div className="flex justify-center py-16">
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
                  </div>
                ) : wins.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {wins.map((win, i) => {
                      const wonDate = format(new Date(win.wonAt), 'd MMM yyyy, HH:mm', { locale: dfLocale });
                      const outcome = giveawayOutcomeLabel(win, t);
                      const isRerolled = 'status' in win && win.status === 'REROLLED';
                      const isBlocked = 'status' in win && win.status === 'BLOCKED';

                      return (
                        <div
                          key={i}
                          className={`${glassNested} flex flex-col justify-between p-4 transition-colors hover:border-line hover:bg-veil/90`}
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs text-mist">
                                <svg className="h-4 w-4 shrink-0 text-peach" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                                </svg>
                                <span className="truncate font-semibold">{win.giveawayTitle}</span>
                              </div>

                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  isBlocked
                                    ? 'border border-rose/30 bg-rose/10 text-rose'
                                    : isRerolled
                                      ? 'border border-peach/30 bg-peach/10 text-peach'
                                      : 'border border-lilac/30 bg-lilac/10 text-lilac'
                                }`}
                              >
                                {outcome}
                              </span>
                            </div>

                            <p className="font-num text-[11px] text-shade">{wonDate}</p>
                          </div>

                          <div className="mt-3.5 flex items-center justify-between border-t border-line-soft pt-2.5 text-xs text-shade">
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
                      );
                    })}
                  </div>
                ) : (
                  <div className={`${glassPanel} flex flex-col items-center justify-center py-16 text-center`}>
                    <div className="grid h-12 w-12 place-items-center rounded-full bg-peach/10 text-peach">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                      </svg>
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-mist">{t('viewerDashboard.noWinsYet')}</h3>
                    <p className="mt-1 max-w-sm text-xs text-shade">
                      {t('viewerDashboard.noWinsSubtitle')}
                    </p>
                    <Link
                      to="/draw"
                      className={`${btnPrimary} mt-5 px-4 py-2 text-xs`}
                    >
                      {t('viewerDashboard.browseGiveaways')}
                    </Link>
                  </div>
                )}
              </div>
            )}

            {/* Содержимое вкладки: Подписки */}
            {activeTab === 'follows' && (
              <div className="space-y-4">
                {/* Поиск среди подписок */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative w-full max-w-xs">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-shade">
                      <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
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

                  <span className="font-num text-xs text-shade">
                    Показано: {filteredEdges.length} из {edges.length}
                  </span>
                </div>

                {/* Сетка каналов */}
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
