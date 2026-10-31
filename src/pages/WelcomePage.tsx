import { useState, type SyntheticEvent, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { publicApi, TwitchUser, TwitchUserStats } from '../api/public.api';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { getErrorMessage } from '../utils/errors';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { btnGhost, btnPrimary, panel } from '../theme/publicUi';
import SupportModal from '../components/SupportModal';
import { useViewerAuthErrorToast } from '../hooks/useViewerAuthErrorToast';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { useAuthStore } from '../store/authStore';
import { viewerAuthApi } from '../api/viewerAuth.api';

const TwitchGlyph = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
    <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
  </svg>
);

function StatCell({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="border-t border-white/[0.06] px-4 py-3.5 sm:[&:not(:first-child)]:border-l">
      <p className="truncate font-num text-[10px] uppercase tracking-[0.16em] text-shade">{label}</p>
      <p className={`vl-display mt-1 text-lg font-semibold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}

function ModeLink({
  to,
  tag,
  title,
  desc,
  unavailable = false,
}: {
  to: string;
  tag: string;
  title: string;
  desc: string;
  unavailable?: boolean;
}) {
  const { t } = useTranslation();

  if (unavailable) {
    return (
      <div
        aria-disabled="true"
        className="flex h-full cursor-not-allowed flex-col items-center rounded-3xl border border-dashed border-white/10 bg-plum/60 px-5 py-5 text-center"
      >
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full bg-white/8 px-2.5 py-1 font-num text-[10px] uppercase tracking-[0.16em] text-shade">
            {tag}
          </span>
          <span className="rounded-full border border-white/10 px-2 py-0.5 font-num text-[10px] uppercase tracking-[0.14em] text-haze">
            {t('welcome.inDevelopment')}
          </span>
        </div>
        <h3 className="vl-display mt-4 text-[1.3rem] font-bold tracking-[-0.03em] text-haze">{title}</h3>
        <p className="mt-2 text-[13px] leading-6 text-shade">{desc}</p>
      </div>
    );
  }

  return (
    <Link
      to={to}
      className="group relative flex h-full flex-col items-center rounded-3xl border border-white/[0.06] bg-plum px-5 py-5 text-center transition-[border-color,box-shadow] duration-200 hover:border-peach/40 hover:shadow-[inset_3px_0_0_#ff3b30]"
    >
      <span
        className="absolute right-4 top-4 text-shade transition-transform duration-200 group-hover:translate-x-1 group-hover:text-peach"
        aria-hidden
      >
        →
      </span>
      <span className="rounded-full bg-peach/15 px-2.5 py-1 font-num text-[10px] font-semibold uppercase tracking-[0.16em] text-peach">
        {tag}
      </span>
      <h3 className="vl-display mt-4 text-[1.3rem] font-bold tracking-[-0.03em] text-mist">{title}</h3>
      <p className="mt-2 text-[13px] leading-6 text-haze">{desc}</p>
    </Link>
  );
}

export default function WelcomePage() {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<TwitchUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<TwitchUser | null>(null);
  const [userStats, setUserStats] = useState<TwitchUserStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);

  const viewerAuthenticated = useViewerAuthStore((s) => s.isAuthenticated);
  const viewerSessionChecked = useViewerAuthStore((s) => s.sessionChecked);
  const fetchViewerMe = useViewerAuthStore((s) => s.fetchMe);

  const streamer = useAuthStore((s) => s.user);
  const streamerAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const streamerSessionChecked = useAuthStore((s) => s.sessionChecked);
  const hasStreamerSession = streamerSessionChecked && streamerAuthenticated && !!streamer;
  const hasViewerSession = viewerSessionChecked && viewerAuthenticated;
  const navAuthResolved = streamerSessionChecked && viewerSessionChecked;

  useViewerAuthErrorToast();

  useEffect(() => {
    if (!viewerSessionChecked) {
      void fetchViewerMe();
    }
  }, [viewerSessionChecked, fetchViewerMe]);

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

  const dossierRows = [
    {
      label: t('public.statAge'),
      dot: 'bg-mist',
      color: 'text-mist',
      value: userStats ? `${userStats.accountAgeDays} ${t('common.daysShort')}` : '—',
    },
    { label: t('public.statFollowing'), dot: 'bg-lilac', color: 'text-lilac', value: userStats?.followingCount || 0 },
    { label: t('public.statFollowers'), dot: 'bg-mist', color: 'text-mist', value: userStats?.followersCount || 0 },
    { label: t('public.statEntries'), dot: 'bg-peach', color: 'text-peach', value: userStats?.participationCount || 0 },
    { label: t('public.statWins'), dot: 'bg-mint', color: 'text-mint', value: userStats?.winsHistory?.length || 0 },
  ];

  return (
    <PublicPage>
      <PublicNav width="xl">
        <LanguageSwitcher tone="soft" />
        <PublicNavAuth />
      </PublicNav>

      <main className="flex flex-1 flex-col justify-center">
        <Container width="xl" className="py-8 sm:py-10">
          <div className="vl-rise">
            <h1 className="vl-display text-center text-[clamp(2rem,4vw,3rem)] font-bold tracking-[-0.045em] text-mist">
              {t('welcome.heroTitle')}
            </h1>

            <form onSubmit={handleSearch} className="group mt-5" role="search">
              <div className="flex h-[4.75rem] items-center gap-3 rounded-[1.6rem] border border-peach/45 bg-plum px-3 pl-5 shadow-[0_0_0_1px_rgba(255,59,48,0.16),0_0_56px_-16px_rgba(255,59,48,0.7)] transition-shadow focus-within:border-peach focus-within:shadow-[0_0_0_1px_rgba(255,59,48,0.4),0_0_72px_-12px_rgba(255,59,48,0.85)] sm:pl-6">
                <svg
                  className="h-6 w-6 shrink-0 text-peach"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('public.searchPlaceholder')}
                  aria-label={t('public.searchPlaceholder')}
                  className="min-w-0 flex-1 bg-transparent text-lg text-mist outline-none placeholder:text-haze sm:text-xl"
                />
                <button
                  type="submit"
                  disabled={isLoadingStats || searchQuery.length < 3}
                  className="flex h-14 shrink-0 items-center justify-center rounded-2xl bg-peach px-6 text-base font-semibold text-dusk transition-colors hover:bg-kick-hover disabled:cursor-not-allowed disabled:opacity-40 sm:min-w-[8.5rem]"
                >
                  {isLoadingStats ? '…' : t('public.searchSubmit')}
                </button>
              </div>
            </form>

            {searchResults.length > 0 && (
              <div className={`${panel} mt-3 max-h-52 overflow-y-auto p-2`}>
                {searchResults.map((user) => (
                  <button
                    key={user.id}
                    onClick={() => handleSelectUser(user)}
                    className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-mist/[0.05]"
                  >
                    <img src={getTwitchAvatarUrl(user.profile_image_url, 70)} alt="" className="h-8 w-8 rounded-full" />
                    <span className="text-sm font-medium text-mist">{user.display_name}</span>
                  </button>
                ))}
              </div>
            )}

            {navAuthResolved && !hasViewerSession && !hasStreamerSession && (
              <div className="mt-4 rounded-2xl border border-peach/35 bg-kick-soft px-4 py-3 sm:flex sm:items-center sm:gap-4">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-peach/15 text-peach">
                    <TwitchGlyph className="h-4 w-4" />
                  </span>
                  <p className="text-sm font-medium leading-snug text-mist">{t('public.loginNudge')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => viewerAuthApi.login()}
                  className={`${btnPrimary} mt-3 w-full shrink-0 px-4 py-2 text-sm sm:mt-0 sm:w-auto`}
                >
                  <TwitchGlyph className="h-4 w-4" />
                  {t('public.loginTwitch')}
                </button>
              </div>
            )}

            {isLoadingStats ? (
              <div className={`${panel} mt-4 flex h-24 items-center justify-center`}>
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
              </div>
            ) : selectedUser && userStats ? (
              <section className={`${panel} mt-4 overflow-hidden`}>
                <div className="flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6">
                  <img
                    src={getTwitchAvatarUrl(userStats.avatar, 150)}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-2 ring-peach/30"
                  />
                  <div className="min-w-0 flex-1">
                    <h2 className="vl-display truncate text-xl font-semibold text-mist">{userStats.displayName}</h2>
                    <p className="mt-0.5 truncate font-num text-xs text-shade">@{userStats.username}</p>
                  </div>
                  <Link to={`/user/${userStats.username}`} className={`${btnGhost} shrink-0 px-3 py-1.5 text-xs`}>
                    {t('public.openFullProfile')}
                  </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5">
                  {dossierRows.map((row) => (
                    <StatCell key={row.label} label={row.label} value={row.value} color={row.color} />
                  ))}
                </div>
              </section>
            ) : null}

            <div className="mt-8 grid grid-cols-1 gap-3 md:grid-cols-3">
              <ModeLink
                to="/draw"
                tag={t('welcome.modeQuickTag')}
                title={t('welcome.modeQuickTitle')}
                desc={t('welcome.modeQuickDesc')}
              />
              <ModeLink
                to="/auction"
                unavailable
                tag={t('auction.modeTag')}
                title={t('auction.modeTitle')}
                desc={t('auction.modeDesc')}
              />
              <ModeLink
                to={hasStreamerSession ? '/streamer/dashboard' : '/streamer/login'}
                tag={hasStreamerSession ? t('public.cabinet') : t('welcome.modeStreamerTag')}
                title={hasStreamerSession ? t('public.cabinet') : t('welcome.modeStreamerTitle')}
                desc={t('welcome.modeStreamerDesc')}
              />
            </div>
          </div>
        </Container>
      </main>

      {showSupportModal && <SupportModal onClose={() => setShowSupportModal(false)} />}

      <PublicFooter width="xl">
        <button
          type="button"
          onClick={() => setShowSupportModal(true)}
          className="text-xs text-peach transition-colors hover:text-mist"
        >
          {t('public.supportProject')}
        </button>
        <nav className="flex gap-5 text-xs">
          <Link to="/privacy" className="transition-colors hover:text-peach">
            {t('public.footerPrivacy')}
          </Link>
          <Link to="/terms" className="transition-colors hover:text-peach">
            {t('public.footerTerms')}
          </Link>
        </nav>
      </PublicFooter>
    </PublicPage>
  );
}
