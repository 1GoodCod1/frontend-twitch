import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { viewerAuthApi, type ViewerFollowsResponse } from '../api/viewerAuth.api';
import { publicApi, type TwitchUserStats } from '../api/public.api';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { StrogoLiveLogo } from '../components/StrogoLiveLogo';
import { FollowedChannelsGrid } from '../components/FollowedChannelsGrid';


const glassCard =
  'rounded-2xl border border-white/[0.08] bg-zinc-900/50 shadow-[0_24px_48px_-12px_rgba(0,0,0,0.5)] ring-1 ring-white/[0.04] backdrop-blur-xl';

const ViewerDashboardPage = () => {
  const navigate = useNavigate();
  const viewer = useViewerAuthStore((s) => s.viewer);
  const isAuthenticated = useViewerAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useViewerAuthStore((s) => s.sessionChecked);
  const fetchMe = useViewerAuthStore((s) => s.fetchMe);
  const logout = useViewerAuthStore((s) => s.logout);

  const [stats, setStats] = useState<TwitchUserStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [followsState, setFollowsState] = useState<ViewerFollowsResponse | null>(null);
  const [isLoadingFollows, setIsLoadingFollows] = useState(false);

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
    viewerAuthApi
      .getFollowedChannels()
      .then(setFollowsState)
      .catch(() => setFollowsState(null))
      .finally(() => setIsLoadingFollows(false));
  }, [viewer]);

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  if (!sessionChecked || (!isAuthenticated && !viewer)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#101118]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-twitch-purple" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#101118]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_-5%,rgba(124,58,237,0.11),transparent_58%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_42%_at_0%_100%,rgba(45,212,191,0.08),transparent_52%)]" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <nav className="sticky top-0 z-20 border-b border-white/[0.09] bg-zinc-900/35 backdrop-blur-2xl">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid h-14 grid-cols-[1fr_auto_1fr] items-center">
              <Link to="/" className="text-sm text-zinc-400 hover:text-white transition-colors">← Поиск</Link>
              <StrogoLiveLogo to="/" size="sm" />
              <div className="flex items-center justify-end gap-3">
                {viewer && (
                  <div className="flex items-center gap-2">
                    {viewer.twitchAvatar && (
                      <img
                        src={getTwitchAvatarUrl(viewer.twitchAvatar, 70)}
                        alt={viewer.twitchUsername}
                        className="h-7 w-7 rounded-full object-cover ring-1 ring-white/15"
                      />
                    )}
                    <span className="hidden sm:inline text-sm text-zinc-300 max-w-[8rem] truncate">
                      {viewer.twitchUsername}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="rounded-xl border border-zinc-600/40 bg-zinc-800/40 px-3 py-1.5 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-500/50 hover:bg-zinc-700/45 hover:text-white"
                >
                  Выход
                </button>
              </div>
            </div>
          </div>
        </nav>

        <main className="container mx-auto max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <div className="mb-8">
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Мой профиль
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Статистика розыгрышей и каналы, которые вы отслеживаете на Twitch (Follow)
            </p>
          </div>

          {viewer && (
            <div className={`${glassCard} mb-6 flex items-center gap-4 p-5`}>
              {viewer.twitchAvatar && (
                <img
                  src={getTwitchAvatarUrl(viewer.twitchAvatar, 150)}
                  alt={viewer.twitchUsername}
                  className="h-16 w-16 rounded-full object-cover ring-2 ring-twitch-purple/40 ring-offset-2 ring-offset-zinc-900/80"
                />
              )}
              <div className="min-w-0">
                <p className="text-xl font-semibold text-white">{viewer.twitchUsername}</p>
                {viewer.email && <p className="text-sm text-zinc-400">{viewer.email}</p>}
                <a
                  href={`https://twitch.tv/${viewer.twitchUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 text-xs text-twitch-purple hover:underline"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
                  </svg>
                  twitch.tv/{viewer.twitchUsername}
                </a>
              </div>
              <div className="ml-auto">
                <Link
                  to={`/user/${viewer.twitchUsername}`}
                  className="rounded-xl border border-white/10 bg-zinc-800/40 px-4 py-2 text-sm text-zinc-300 transition-colors hover:bg-zinc-700/50 hover:text-white"
                >
                  Публичный профиль
                </Link>
              </div>
            </div>
          )}

          {isLoadingStats ? (
            <div className={`${glassCard} flex h-48 items-center justify-center`}>
              <div className="animate-spin rounded-full h-10 w-10 border-2 border-white/10 border-t-twitch-purple" />
            </div>
          ) : stats ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className={`${glassCard} p-5`}>
                  <p className="text-sm text-zinc-400">Возраст аккаунта</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums text-white">{stats.accountAgeDays}</p>
                  <p className="text-xs text-zinc-500">дней</p>
                </div>
                <div className={`${glassCard} p-5`}>
                  <p className="text-sm text-zinc-400">Участий в розыгрышах</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums text-cyan-300">{stats.participationCount ?? 0}</p>
                </div>
                <div className={`${glassCard} p-5`}>
                  <p className="text-sm text-zinc-400">Побед</p>
                  <p className="mt-1 text-3xl font-bold tabular-nums text-emerald-400">{stats.winsHistory?.length ?? 0}</p>
                </div>
              </div>

              {stats.winsHistory && stats.winsHistory.length > 0 && (
                <div className={glassCard}>
                  <div className="border-b border-white/[0.07] px-6 py-4">
                    <h2 className="text-base font-semibold text-white">История побед</h2>
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {stats.winsHistory.map((win, i) => (
                      <div key={i} className="flex items-center justify-between gap-4 px-6 py-4">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-white">{win.giveawayTitle}</p>
                          <p className="text-sm text-zinc-400">Стример: {win.streamerName}</p>
                          <p className="mt-0.5 text-xs text-zinc-500">
                            {format(new Date(win.wonAt), 'dd MMM yyyy, HH:mm', { locale: ru })}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200">
                          Победитель
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!stats.participationCount && (!stats.winsHistory || stats.winsHistory.length === 0) && (
                <div className={`${glassCard} py-14 text-center text-zinc-400`}>
                  <p>Вы ещё не участвовали в розыгрышах</p>
                </div>
              )}
            </div>
          ) : (
            <div className={`${glassCard} py-14 text-center text-zinc-400`}>
              <p>Не удалось загрузить статистику</p>
            </div>
          )}

          <div className="mt-10">
            <h2 className="text-lg font-semibold tracking-tight text-white">Отслеживаемые каналы</h2>
            <div className="mt-4">
              <FollowedChannelsGrid isLoading={isLoadingFollows} followsState={followsState} />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default ViewerDashboardPage;
