import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { publicApi, type TwitchUserStats, type FollowedChannel } from '../api/public.api';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { FollowedChannelsGrid } from '../components/FollowedChannelsGrid';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { Container, NavLink, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { btnGhost, chip, panel } from '../theme/publicUi';
import { giveawayOutcomeLabel } from '../utils/giveawayOutcome';

/** Заголовок раздела: подпись, линия, счётчик. */
function SectionBar({ title, count }: { title: string; count?: number }) {
  return (
    <div className="mb-6 flex items-center gap-4">
      <h2 className="font-num text-[11px] uppercase tracking-[0.18em] text-shade">{title}</h2>
      <span className="h-px flex-1 bg-mist/[0.07]" aria-hidden />
      {typeof count === 'number' && count > 0 && (
        <span className="rounded-full bg-mist/[0.06] px-3 py-1 font-num text-[11px] text-haze">{count}</span>
      )}
    </div>
  );
}

const ViewerDashboardPage = () => {
  const { t, i18n } = useTranslation();
  const dfLocale = dateFnsLocaleForUi(i18n.language);
  const navigate = useNavigate();
  const viewer = useViewerAuthStore((s) => s.viewer);
  const isAuthenticated = useViewerAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useViewerAuthStore((s) => s.sessionChecked);
  const fetchMe = useViewerAuthStore((s) => s.fetchMe);
  const logout = useViewerAuthStore((s) => s.logout);

  const [stats, setStats] = useState<TwitchUserStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [edges, setEdges] = useState<FollowedChannel[]>([]);
  const [isLoadingFollows, setIsLoadingFollows] = useState(false);
  const [followsError, setFollowsError] = useState<string | null>(null);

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

  if (!sessionChecked || (!isAuthenticated && !viewer)) {
    return (
      <div className="vl flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
      </div>
    );
  }

  const board = [
    { label: t('viewerDashboard.accountAge'), value: stats?.accountAgeDays ?? 0, suffix: t('common.daysWord'), color: 'text-mist' },
    { label: t('viewerDashboard.giveawayEntries'), value: stats?.participationCount ?? 0, suffix: '', color: 'text-lilac' },
    { label: t('viewerDashboard.wins'), value: stats?.winsHistory?.length ?? 0, suffix: '', color: 'text-mint' },
  ];

  const wins = stats?.giveawayEvents ?? stats?.winsHistory ?? [];

  return (
    <PublicPage>
      <PublicNav width="xl" logoSize="sm">
        <NavLink to="/">{t('viewerDashboard.backToSearch')}</NavLink>
        <LanguageSwitcher tone="soft" />
        <button type="button" onClick={() => void handleLogout()} className={`${btnGhost} px-4 py-2`}>
          {t('layout.logout')}
        </button>
      </PublicNav>

      <main className="flex-1">
        <Container width="xl" className="py-10">
          {/* Паспорт: кто ты слева, показатели справа — одной лентой */}
          {viewer && (
            <div className={`${panel} vl-rise overflow-hidden`}>
              <div className="flex flex-col gap-6 p-6 sm:p-7 lg:flex-row lg:items-center">
                <div className="flex min-w-0 flex-1 items-center gap-5">
                  {viewer.twitchAvatar && (
                    <img
                      src={getTwitchAvatarUrl(viewer.twitchAvatar, 150)}
                      alt={viewer.twitchUsername}
                      className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-2 ring-peach/25 sm:h-20 sm:w-20"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="vl-display truncate text-[1.75rem] font-semibold text-mist">
                        {viewer.twitchUsername}
                      </h1>
                      <span className={chip}>Viewer</span>
                    </div>
                    {viewer.email && <p className="mt-1 truncate text-sm text-shade">{viewer.email}</p>}
                    <div className="mt-2.5 flex flex-wrap items-center gap-4">
                      <Link
                        to={`/user/${viewer.twitchUsername}`}
                        className="text-[13px] text-haze transition-colors hover:text-mist"
                      >
                        {t('viewerDashboard.publicProfile')}
                      </Link>
                      <a
                        href={`https://twitch.tv/${viewer.twitchUsername}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[13px] text-lilac transition-colors hover:text-mist"
                      >
                        <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden>
                          <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
                        </svg>
                        {t('viewerDashboard.openTwitch')}
                      </a>
                    </div>
                  </div>
                </div>

                {/* Три показателя прямо в паспорте, а не отдельными карточками */}
                <div className="grid shrink-0 grid-cols-3 gap-px overflow-hidden rounded-2xl bg-mist/[0.06] lg:w-[26rem]">
                  {board.map((cell) => (
                    <div key={cell.label} className="bg-plum px-4 py-4 text-center">
                      {isLoadingStats ? (
                        <span className="mx-auto block h-7 w-10 animate-pulse rounded-full bg-veil/70" aria-hidden />
                      ) : (
                        <div className="flex items-baseline justify-center gap-1">
                          <span className={`vl-display text-[1.6rem] font-semibold ${cell.color}`}>{cell.value}</span>
                          {cell.suffix && <span className="text-[11px] text-shade">{cell.suffix}</span>}
                        </div>
                      )}
                      <div className="mt-1.5 font-num text-[9px] uppercase tracking-[0.12em] text-shade">
                        {cell.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Победы — нумерованными строками */}
          <div className="vl-rise vl-d1 mt-12">
            <SectionBar title={t('viewerDashboard.winHistory')} count={wins.length} />

            {wins.length > 0 ? (
              <ol>
                {wins.map((win, i) => (
                  <li
                    key={i}
                    className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-4 border-b border-mist/[0.06] py-4 transition-colors hover:bg-mist/[0.03]"
                  >
                    <span className="font-num text-[13px] tabular-nums text-shade">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-mist">{win.giveawayTitle}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-shade">
                        <span>
                          {t('viewerDashboard.streamerLabel')} <span className="text-haze">{win.streamerName}</span>
                        </span>
                        <span aria-hidden>·</span>
                        <span className="font-num text-xs">
                          {format(new Date(win.wonAt), 'dd MMM yyyy, HH:mm', { locale: dfLocale })}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-mist/10 px-3.5 py-1 text-[11px] font-medium text-mist">
                      {giveawayOutcomeLabel(win, t)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : isLoadingStats ? (
              <div className="flex justify-center py-14">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
              </div>
            ) : (
              <div className={`${panel} flex flex-col items-center gap-4 py-14`}>
                <span className="text-2xl" aria-hidden>🎮</span>
                <p className="max-w-sm px-6 text-center text-sm text-shade">
                  {stats ? t('viewerDashboard.noWinsYet') : t('viewerDashboard.statsLoadError')}
                </p>
              </div>
            )}
          </div>

          {/* Каналы — тем же плотным списком, что и на странице подписок */}
          <div className="vl-rise vl-d2 mt-12">
            <SectionBar title={t('viewerDashboard.followedChannels')} count={edges.length} />
            <FollowedChannelsGrid isLoading={isLoadingFollows} edges={edges} error={followsError} tone="soft" layout="rows" />
          </div>
        </Container>
      </main>

      <PublicFooter width="xl">
        <span className="mx-auto">{t('viewerDashboard.footer')}</span>
      </PublicFooter>
    </PublicPage>
  );
};

export default ViewerDashboardPage;
