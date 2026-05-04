import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { publicApi, type TwitchUserStats, type FollowedChannel } from '../api/public.api';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { dateFnsLocaleForUi } from '../utils/dateFnsLocale';
import { VibeLootLogo } from '../components/VibeLootLogo';
import { FollowedChannelsGrid } from '../components/FollowedChannelsGrid';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

const glassCard =
  'rounded-3xl border border-white/[0.06] bg-[#16171d]/60 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] backdrop-blur-2xl';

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
      <div className="flex min-h-screen items-center justify-center bg-[#0a0b10]">
        <div className="h-12 w-12 animate-spin rounded-full border-2 border-white/10 border-t-twitch-purple" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0a0b10] text-zinc-400 selection:bg-twitch-purple/30 selection:text-white">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(124,58,237,0.1),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%_at_100%_100%,rgba(45,212,191,0.03),transparent_60%)]" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Header */}
        <nav className="sticky top-0 z-50 border-b border-white/[0.05] bg-[#0a0b10]/60 backdrop-blur-xl">
          <div className="container mx-auto px-4 sm:px-6 lg:px-12">
            <div className="flex h-16 items-center justify-between">
              <div className="flex items-center gap-6">
                <VibeLootLogo to="/" size="sm" />
                <div className="hidden h-4 w-px bg-white/10 sm:block" />
                <Link to="/" className="hidden text-xs font-bold uppercase tracking-widest text-zinc-500 hover:text-white transition-colors sm:block">{t('viewerDashboard.backToSearch')}</Link>
              </div>

              <div className="flex items-center gap-4">
                <LanguageSwitcher />
                {viewer && (
                  <div className="flex items-center gap-3 rounded-2xl bg-white/[0.03] border border-white/5 pl-1.5 pr-4 py-1.5">
                    {viewer.twitchAvatar && (
                      <img
                        src={getTwitchAvatarUrl(viewer.twitchAvatar, 70)}
                        alt={viewer.twitchUsername}
                        className="h-8 w-8 rounded-full object-cover ring-2 ring-twitch-purple/20"
                      />
                    )}
                    <span className="text-sm font-bold text-white max-w-[8rem] truncate">
                      {viewer.twitchUsername}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-xs font-bold uppercase tracking-widest text-zinc-400 transition-all hover:bg-white/10 hover:text-white active:scale-95"
                >
                  {t('layout.logout')}
                </button>
              </div>
            </div>
          </div>
        </nav>

        <main className="container mx-auto max-w-6xl flex-1 px-4 py-12 lg:px-8">
          {/* Hero Section */}
          <div className="mb-12 animate-page-in">
             <h1 className="text-4xl font-black tracking-tight text-white mb-2">{t('viewerDashboard.title')}</h1>
             <p className="text-lg text-zinc-500">{t('viewerDashboard.subtitle')}</p>
          </div>

          {viewer && (
            <div className={`${glassCard} mb-12 p-8 sm:p-10 animate-page-in delay-100`}>
              <div className="flex flex-col sm:flex-row items-center gap-8">
                {viewer.twitchAvatar && (
                  <img
                    src={getTwitchAvatarUrl(viewer.twitchAvatar, 150)}
                    alt={viewer.twitchUsername}
                    className="h-24 w-24 rounded-full object-cover ring-4 ring-twitch-purple/20 shadow-2xl"
                  />
                )}
                <div className="flex-1 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mb-1">
                    <h2 className="text-3xl font-black text-white">{viewer.twitchUsername}</h2>
                    <span className="rounded-lg bg-twitch-purple/10 border border-twitch-purple/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest text-twitch-purple">Viewer</span>
                  </div>
                  {viewer.email && <p className="text-zinc-500 mb-4">{viewer.email}</p>}
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4">
                     <a
                      href={`https://twitch.tv/${viewer.twitchUsername}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-xs font-bold text-twitch-purple hover:text-white transition-colors"
                    >
                      <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24"><path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" /></svg>
                      {t('viewerDashboard.openTwitch')}
                    </a>
                  </div>
                </div>
                <div className="shrink-0">
                  <Link
                    to={`/user/${viewer.twitchUsername}`}
                    className="flex items-center gap-2 rounded-xl bg-white/[0.05] border border-white/10 px-6 py-3 text-sm font-bold text-white transition-all hover:bg-white/[0.1] active:scale-95 shadow-lg"
                  >
                    {t('viewerDashboard.publicProfile')}
                  </Link>
                </div>
              </div>
            </div>
          )}

          {isLoadingStats ? (
            <div className="flex flex-col items-center justify-center py-20 animate-pulse">
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/10 border-t-twitch-purple" />
            </div>
          ) : stats ? (
            <div className="space-y-12 animate-page-in delay-200">
              {/* Stats Grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-[#16171d]/60 border border-white/[0.04] p-6 transition-all hover:bg-[#1c1e26] hover:border-white/10">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">{t('viewerDashboard.accountAge')}</span>
                    <span className="text-xs">📅</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black tabular-nums text-white">{stats.accountAgeDays}</span>
                    <span className="text-xs font-bold uppercase tracking-widest text-zinc-700">{t('common.daysWord')}</span>
                  </div>
                </div>
                
                <div className="rounded-2xl bg-[#16171d]/60 border border-white/[0.04] p-6 transition-all hover:bg-[#1c1e26] hover:border-white/10">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">{t('viewerDashboard.giveawayEntries')}</span>
                    <span className="text-xs">🎯</span>
                  </div>
                  <div className="text-4xl font-black tabular-nums text-cyan-400">{stats.participationCount ?? 0}</div>
                </div>

                <div className="rounded-2xl bg-[#16171d]/60 border border-white/[0.04] p-6 transition-all hover:bg-[#1c1e26] hover:border-white/10">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-600">{t('viewerDashboard.wins')}</span>
                    <span className="text-xs">🏆</span>
                  </div>
                  <div className="text-4xl font-black tabular-nums text-emerald-400">{stats.winsHistory?.length ?? 0}</div>
                </div>
              </div>

              {/* Wins History Section */}
              {stats.winsHistory && stats.winsHistory.length > 0 && (
                <div className={`${glassCard} overflow-hidden`}>
                  <div className="flex items-center gap-3 border-b border-white/[0.05] bg-white/[0.01] px-8 py-5">
                    <div className="h-8 w-8 flex items-center justify-center rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">🏆</div>
                    <h2 className="text-lg font-bold text-white tracking-tight">{t('viewerDashboard.winHistory')}</h2>
                  </div>
                  <div className="divide-y divide-white/[0.05]">
                    {stats.winsHistory.map((win, i) => (
                      <div key={i} className="group flex items-center justify-between gap-4 px-8 py-5 hover:bg-white/[0.01] transition-colors">
                        <div className="min-w-0">
                          <p className="truncate font-bold text-white group-hover:text-twitch-purple transition-colors">{win.giveawayTitle}</p>
                          <div className="mt-1 flex items-center gap-3 text-sm text-zinc-500">
                             <span>{t('viewerDashboard.streamerLabel')} <span className="text-zinc-300">{win.streamerName}</span></span>
                             <span className="text-zinc-700" aria-hidden>·</span>
                             <span>{format(new Date(win.wonAt), 'dd MMM yyyy, HH:mm', { locale: dfLocale })}</span>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-4 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-400">
                          {t('viewerDashboard.winBadge')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(!stats.participationCount && (!stats.winsHistory || stats.winsHistory.length === 0)) && (
                <div className={`${glassCard} py-20 text-center`}>
                  <div className="opacity-30 mb-4">🎮</div>
                  <p className="text-sm font-medium text-zinc-600">{t('viewerDashboard.noWinsYet')}</p>
                </div>
              )}
            </div>
          ) : (
            <div className={`${glassCard} py-20 text-center`}>
              <p className="text-zinc-600">{t('viewerDashboard.statsLoadError')}</p>
            </div>
          )}

          {/* Follows Section */}
          <div className="mt-16 animate-page-in delay-300">
            <div className="mb-8 flex items-center gap-4">
               <h2 className="text-sm font-bold uppercase tracking-widest text-zinc-500">{t('viewerDashboard.followedChannels')}</h2>
               <div className="h-px flex-1 bg-white/[0.05]" />
            </div>
            <FollowedChannelsGrid isLoading={isLoadingFollows} edges={edges} error={followsError} />
          </div>
        </main>

        {/* Footer */}
        <footer className="mt-auto border-t border-white/[0.05] bg-[#0a0b10]/80 py-10">
          <div className="container mx-auto px-4 text-center">
             <div className="text-xs text-zinc-700">{t('viewerDashboard.footer')}</div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default ViewerDashboardPage;
