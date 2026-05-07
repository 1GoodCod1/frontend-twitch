import { useState, type SyntheticEvent, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { publicApi, TwitchUser, TwitchUserStats, GlobalStats } from '../api/public.api';
import toast from 'react-hot-toast';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { getErrorMessage } from '../utils/errors';
import { VibeLootLogo } from '../components/VibeLootLogo';
import SupportModal from '../components/SupportModal';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { viewerAuthApi } from '../api/viewerAuth.api';
import { useAuthStore } from '../store/authStore';
import { authApi } from '../api/auth.api';
import { useGiveawaysStore } from '../store/giveawaysStore';
import { useWinnersStore } from '../store/winnersStore';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../components/LanguageSwitcher';

const glassCard =
  'rounded-3xl border border-white/[0.06] bg-[#16171d]/60 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] backdrop-blur-2xl';

const PublicPage = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TwitchUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<TwitchUser | null>(null);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [userStats, setUserStats] = useState<TwitchUserStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [globalStats, setGlobalStats] = useState<GlobalStats | null>(null);

  const viewer = useViewerAuthStore((s) => s.viewer);
  const viewerAuthenticated = useViewerAuthStore((s) => s.isAuthenticated);
  const viewerSessionChecked = useViewerAuthStore((s) => s.sessionChecked);
  const fetchViewerMe = useViewerAuthStore((s) => s.fetchMe);
  const logoutViewer = useViewerAuthStore((s) => s.logout);

  const streamer = useAuthStore((s) => s.user);
  const streamerAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const streamerSessionChecked = useAuthStore((s) => s.sessionChecked);
  const hasStreamerSession = streamerSessionChecked && streamerAuthenticated && !!streamer;
  const hasViewerSession = viewerSessionChecked && viewerAuthenticated && !!viewer;
  const navAuthResolved = streamerSessionChecked && viewerSessionChecked;

  useEffect(() => {
    if (!viewerSessionChecked) {
      void fetchViewerMe();
    }
    publicApi.getGlobalStats().then(setGlobalStats).catch(console.error);
  }, [viewerSessionChecked, fetchViewerMe]);

  useEffect(() => {
    const ve = searchParams.get('viewer_error');
    if (!ve) return;
    const detail = searchParams.get('detail');
    const hint = searchParams.get('hint');
    const raw = (hint ?? detail)?.trim();
    let msg =
      raw ||
      (ve === 'invite_required'
        ? t('public.viewerInviteRequired')
        : t('public.viewerLoginFailed'));
    try {
      if (raw) msg = decodeURIComponent(raw);
    } catch {
      // оставить msg
    }
    toast.error(msg, { duration: 8500 });
    const next = new URLSearchParams(searchParams);
    next.delete('viewer_error');
    next.delete('detail');
    next.delete('hint');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, t]);

  const handleSearch = async (e: SyntheticEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || searchQuery.length < 3) {
      toast.error(t('public.searchMinChars'));
      return;
    }
    void handleUsernameSearch(searchQuery.trim());
  };

  const handleSelectUser = async (user: TwitchUser) => {
    try {
      setIsLoadingStats(true);
      setSelectedUser(user);
      const stats = await publicApi.getTwitchUserStats(user.id);
      setUserStats(stats);
    } catch (error) {
      console.error(error);
      toast.error(getErrorMessage(error, t('public.statsError')));
      setUserStats(null);
    } finally {
      setIsLoadingStats(false);
    }
  };

  const handleUsernameSearch = async (username: string) => {
    try {
      setIsLoadingStats(true);
      const user = await publicApi.findTwitchUser(username);
      if (!user || !user.id) throw new Error(t('public.userNotFound'));
      setSelectedUser(user);
      const stats = await publicApi.getTwitchUserStats(user.id);
      setUserStats(stats);
      setSearchResults([]);
      setSearchQuery(user.display_name || user.login);
    } catch (error) {
      toast.error(getErrorMessage(error, t('public.userNotFound')));
      setSelectedUser(null);
      setUserStats(null);
    } finally {
      setIsLoadingStats(false);
    }
  };

  const logoutStreamer = async () => {
    try {
      await authApi.logout();
    } catch { /* ignore */ }
    useAuthStore.getState().logout();
    useGiveawaysStore.getState().reset();
    useWinnersStore.getState().reset();
  };

  const formatStatNumber = (num: number) => {
    if (num >= 1000) return `${(num / 1000).toFixed(0)}K+`;
    return num.toString();
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0a0b10] text-zinc-400 selection:bg-twitch-purple/30 selection:text-white">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(124,58,237,0.12),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%_at_100%_100%,rgba(45,212,191,0.05),transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_50%_50%_at_0%_100%,rgba(139,92,246,0.05),transparent_60%)]" />
        <div 
          className="absolute inset-0 opacity-[0.03]" 
          style={{ backgroundImage: 'url("https://www.transparenttextures.com/patterns/carbon-fibre.png")' }}
        />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        {/* Header */}
        <nav className="sticky top-0 z-50 border-b border-white/[0.05] bg-[#0a0b10]/60 backdrop-blur-xl">
          <div className="container mx-auto px-4 sm:px-6 lg:px-12">
            <div className="flex h-16 items-center justify-between">
              <div className="flex items-center gap-2">
                <VibeLootLogo to="/" size="md" />
              </div>

              <div className="flex items-center gap-4">
                <LanguageSwitcher />
                {!navAuthResolved ? (
                  <div className="h-9 w-24 animate-pulse rounded-xl bg-white/[0.05]" />
                ) : hasStreamerSession ? (
                  <div className="flex items-center gap-3">
                    <Link
                      to="/streamer/dashboard"
                      className="group flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-medium text-white transition-all hover:border-white/20 hover:bg-white/[0.06]"
                    >
                      {streamer.profileImageUrl && (
                        <img src={streamer.profileImageUrl} alt="" className="h-5 w-5 rounded-full ring-1 ring-white/10" />
                      )}
                      <span>{t('public.cabinet')}</span>
                    </Link>
                    <button onClick={logoutStreamer} className="text-sm text-zinc-500 hover:text-white transition-colors">{t('layout.logout')}</button>
                  </div>
                ) : hasViewerSession ? (
                  <div className="flex items-center gap-3">
                    <Link
                      to="/viewer/dashboard"
                      className="group flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-sm font-medium text-white transition-all hover:border-white/20 hover:bg-white/[0.06]"
                    >
                      {viewer.twitchAvatar && (
                        <img src={getTwitchAvatarUrl(viewer.twitchAvatar, 70)} alt="" className="h-5 w-5 rounded-full ring-1 ring-white/10" />
                      )}
                      <span>{viewer.twitchUsername}</span>
                    </Link>
                    <button onClick={logoutViewer} className="text-sm text-zinc-500 hover:text-white transition-colors">{t('layout.logout')}</button>
                  </div>
                ) : (
                  <button
                    onClick={() => viewerAuthApi.login()}
                    className="group relative flex items-center gap-2 overflow-hidden rounded-xl bg-[#9146ff] px-5 py-2.5 text-sm font-bold text-white shadow-[0_12px_32px_-8px_rgba(145,70,255,0.5)] transition-all hover:bg-[#7c3aed] hover:shadow-[0_16px_40px_-8px_rgba(145,70,255,0.6)] active:scale-95"
                  >
                    <svg className="h-4 w-4 fill-white" viewBox="0 0 24 24"><path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" /></svg>
                    <span>{t('public.loginTwitch')}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </nav>

        {/* Hero Section */}
        <div className="container mx-auto max-w-6xl px-4 pt-16 pb-12 sm:pt-24 sm:pb-20 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-twitch-purple/20 bg-twitch-purple/5 px-3 py-1 mb-8 animate-fade-in">
            <span className="flex h-2 w-2 rounded-full bg-twitch-purple shadow-[0_0_8px_rgba(145,70,255,0.8)]" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-twitch-purple/90">{t('public.badge')}</span>
          </div>

          <h1 className="text-4xl font-black tracking-tight text-white sm:text-6xl lg:text-7xl mb-6 animate-page-in">
            {t('public.heroLine1a')}{' '}
            <span className="bg-gradient-to-r from-twitch-purple via-cyan-400 to-indigo-400 bg-clip-text text-transparent">
              {t('public.heroLine1b')}
            </span>{' '}
            <br className="hidden sm:block" /> {t('public.heroLine2')}
          </h1>
          
          <p className="mx-auto max-w-2xl text-base sm:text-lg leading-relaxed text-zinc-500 mb-12 animate-page-in delay-100">
            {t('public.heroSub')}
          </p>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto mb-16 animate-page-in delay-200">
            <div className="p-4">
              <div className="text-2xl sm:text-3xl font-black text-white mb-1">{globalStats ? formatStatNumber(globalStats.usersCount) : '0'}</div>
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-600">{t('public.statUsers')}</div>
            </div>
            <div className="p-4">
              <div className="text-2xl sm:text-3xl font-black text-white mb-1">{globalStats ? formatStatNumber(globalStats.giveawaysCount) : '0'}</div>
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-600">{t('public.statGiveaways')}</div>
            </div>
            <div className="p-4">
              <div className="text-2xl sm:text-3xl font-black text-white mb-1">{globalStats ? formatStatNumber(globalStats.streamersCount) : '0'}</div>
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-600">{t('public.statStreamers')}</div>
            </div>
            <div className="p-4">
              <div className="text-2xl sm:text-3xl font-black text-white mb-1">{globalStats?.accuracy || 0}%</div>
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-600">{t('public.statAccuracy')}</div>
            </div>
          </div>

          {/* Login nudge — shown only to unauthenticated users */}
          {navAuthResolved && !hasViewerSession && !hasStreamerSession && (
            <div className="max-w-2xl mx-auto mb-6 animate-page-in delay-250">
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-twitch-purple/20 bg-twitch-purple/5 px-5 py-3">
                <div className="flex items-center gap-3 text-left">
                  <svg className="h-5 w-5 shrink-0 fill-twitch-purple" viewBox="0 0 24 24"><path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" /></svg>
                  <p className="text-sm text-zinc-400">
                    {t('public.loginNudge')}
                  </p>
                </div>
                <button
                  onClick={() => viewerAuthApi.login()}
                  className="shrink-0 rounded-xl bg-[#9146ff] px-4 py-2 text-xs font-bold text-white hover:bg-[#7c3aed] transition-colors"
                >
                  {t('public.loginTwitch')}
                </button>
              </div>
            </div>
          )}

          {/* Search Box */}
          <div className="max-w-2xl mx-auto mb-12 animate-page-in delay-300">
            <div className={`${glassCard} p-6 sm:p-8`}>
              <form onSubmit={handleSearch} className="relative group">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 transition-colors group-focus-within:text-twitch-purple">
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('public.searchPlaceholder')}
                  className="w-full rounded-2xl border border-white/[0.05] bg-black/40 py-4 pl-12 pr-32 text-white placeholder:text-zinc-600 outline-none transition-all text-base focus:border-twitch-purple/40 focus:shadow-[0_0_20px_-5px_rgba(145,70,255,0.3)]"
                />
                <button
                  type="submit"
                  disabled={isLoadingStats || searchQuery.length < 3}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-xl bg-[#5c2d91] px-6 py-2.5 text-sm font-bold text-white transition-all hover:bg-twitch-purple disabled:opacity-45 shadow-lg shadow-purple-900/20 outline-none"
                >
                  {isLoadingStats ? '...' : t('public.searchSubmit')}
                </button>
              </form>

              {searchResults.length > 0 && (
                <div className="mt-4 max-h-48 overflow-y-auto rounded-xl bg-black/40 border border-white/5 p-2">
                  {searchResults.map(user => (
                    <button
                      key={user.id}
                      onClick={() => handleSelectUser(user)}
                      className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-white/5 transition-colors group"
                    >
                      <img src={getTwitchAvatarUrl(user.profile_image_url, 70)} alt="" className="h-8 w-8 rounded-full ring-1 ring-white/10" />
                      <span className="text-sm font-medium text-white group-hover:text-twitch-purple">{user.display_name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Results Area */}
          <div className="max-w-4xl mx-auto min-h-[300px]">
            {selectedUser && userStats ? (
              <div className={`${glassCard} p-6 sm:p-10 animate-page-in`}>
                <div className="flex flex-col sm:flex-row items-center gap-6 mb-10 border-b border-white/[0.06] pb-8 text-left">
                  <img src={getTwitchAvatarUrl(userStats.avatar, 150)} alt="" className="h-20 w-20 rounded-full ring-4 ring-twitch-purple/20" />
                  <div className="flex-1 text-center sm:text-left">
                    <h2 className="text-3xl font-bold text-white">{userStats.displayName}</h2>
                    <p className="text-zinc-500">@{userStats.username}</p>
                  </div>
                  <Link 
                    to={`/user/${userStats.username}`}
                    className="rounded-xl bg-white/[0.05] border border-white/10 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/[0.1] transition-all"
                  >
                    {t('public.openFullProfile')}
                  </Link>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {[
                    { label: t('public.statAge'), val: `${userStats.accountAgeDays} ${t('common.daysShort')}` },
                    { label: t('public.statFollowing'), val: userStats.followingCount || 0, color: 'text-cyan-400' },
                    { label: t('public.statFollowers'), val: userStats.followersCount || 0 },
                    { label: t('public.statEntries'), val: userStats.participationCount || 0 },
                    { label: t('public.statWins'), val: userStats.winsHistory?.length || 0, color: 'text-emerald-400' },
                  ].map((s, i) => (
                    <div key={i} className="rounded-2xl bg-black/40 border border-white/[0.03] p-4">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-600 mb-1">{s.label}</div>
                      <div className={`text-xl font-black ${s.color || 'text-white'}`}>{s.val}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : !isLoadingStats && (
              <div className={`${glassCard} py-20 animate-page-in`}>
                <div className="flex flex-col items-center gap-4 opacity-40">
                  <div className="rounded-2xl bg-white/[0.03] p-5 border border-white/5">
                    <svg className="h-8 w-8 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                  </div>
                  <p className="text-sm">{t('public.emptySearchHint')}</p>
                </div>
              </div>
            )}
            
            {isLoadingStats && (
              <div className="py-20 flex justify-center">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/10 border-t-twitch-purple" />
              </div>
            )}
          </div>

          {/* Support Button */}
          <div className="mt-20 flex justify-center pb-20">
            <button
              onClick={() => setShowSupportModal(true)}
              className="group flex items-center gap-3 rounded-full border border-amber-500/20 bg-amber-500/[0.02] px-8 py-4 text-sm font-bold text-amber-500/80 transition-all hover:bg-amber-500/[0.05] hover:text-amber-400 hover:border-amber-500/40 active:scale-95"
            >
              <svg className="h-5 w-5 fill-amber-500 animate-pulse" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>
              <span>{t('public.supportProject')}</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-auto border-t border-white/[0.05] bg-[#0a0b10]/80 py-10">
          <div className="container mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-zinc-600">
            <div>{t('public.footerCopyright')}</div>
            <div className="flex gap-6 uppercase tracking-widest font-bold">
              <Link to="/privacy" className="hover:text-zinc-400 transition-colors">{t('public.footerPrivacy')}</Link>
              <Link to="/terms" className="hover:text-zinc-400 transition-colors">{t('public.footerTerms')}</Link>
            </div>
          </div>
        </footer>

        {showSupportModal && <SupportModal onClose={() => setShowSupportModal(false)} />}
      </div>
    </div>
  );
};

export default PublicPage;
