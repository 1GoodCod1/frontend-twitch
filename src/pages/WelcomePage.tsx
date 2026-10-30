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

function DossierRow({
  label,
  value,
  dot,
  color,
  muted = false,
}: {
  label: string;
  value: string | number;
  dot: string;
  color: string;
  muted?: boolean;
}) {
  return (
    <div className="flex flex-1 items-center justify-between gap-4 border-t border-mist/[0.06] px-5 first:border-t-0 sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot} ${muted ? 'opacity-35' : ''}`} aria-hidden />
        <span className="truncate text-sm text-haze">{label}</span>
      </div>
      <span className={`vl-display shrink-0 text-xl font-semibold tabular-nums ${muted ? 'text-shade/40' : color}`}>
        {value}
      </span>
    </div>
  );
}

function ModeLink({ to, tag, title, desc }: { to: string; tag: string; title: string; desc: string }) {
  return (
    <Link
      to={to}
      className="group flex h-full flex-col justify-center rounded-3xl border border-mist/[0.07] bg-plum/75 px-5 py-4 transition-colors hover:border-peach/35 hover:bg-plum"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="rounded-full bg-peach/15 px-2.5 py-1 font-num text-[10px] uppercase tracking-[0.14em] text-peach">
          {tag}
        </span>
        <span
          className="text-shade transition-transform duration-200 group-hover:translate-x-1 group-hover:text-peach"
          aria-hidden
        >
          →
        </span>
      </div>
      <h3 className="vl-display mt-2.5 text-[1.15rem] font-semibold leading-tight text-mist">{title}</h3>
      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-haze">{desc}</p>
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

      <main className="flex-1">
        <Container width="xl" className="py-8 sm:py-10">
          <div className="vl-rise">
            <h1 className="vl-display text-[clamp(1.7rem,3vw,2.4rem)] font-semibold leading-none text-mist">
              {t('welcome.heroTitle')}
            </h1>

            <form onSubmit={handleSearch} className="group mt-5" role="search">
              <div className="flex h-[4.75rem] items-center gap-3 rounded-[1.6rem] border border-peach/45 bg-plum px-3 pl-5 shadow-[0_0_0_1px_rgba(83,252,24,0.12),0_0_56px_-16px_rgba(83,252,24,0.85)] transition-shadow focus-within:border-peach focus-within:shadow-[0_0_0_1px_rgba(83,252,24,0.35),0_0_72px_-12px_rgba(83,252,24,0.95)] sm:pl-6">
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

            <div className="mt-5 grid grid-cols-1 items-stretch gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)] lg:gap-5">
              {navAuthResolved && !hasViewerSession && !hasStreamerSession && (
                <div className="rounded-2xl border border-peach/35 bg-kick-soft px-4 py-3 sm:flex sm:items-center sm:gap-4 lg:col-start-1">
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

            <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
              {isLoadingStats ? (
                <div className={`${panel} flex h-full min-h-[320px] items-center justify-center`}>
                  <div className="h-10 w-10 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
                </div>
              ) : selectedUser && userStats ? (
                <div className={`${panel} flex h-full min-h-[320px] flex-col overflow-hidden`}>
                  <div className="flex items-center gap-4 px-5 py-5 sm:px-6">
                    <img
                      src={getTwitchAvatarUrl(userStats.avatar, 150)}
                      alt=""
                      className="h-14 w-14 shrink-0 rounded-2xl object-cover ring-2 ring-peach/30"
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="vl-display truncate text-2xl font-semibold text-mist">{userStats.displayName}</h2>
                      <p className="mt-0.5 truncate font-num text-xs text-shade">@{userStats.username}</p>
                    </div>
                    <Link to={`/user/${userStats.username}`} className={`${btnGhost} shrink-0 px-3 py-1.5 text-xs`}>
                      {t('public.openFullProfile')}
                    </Link>
                  </div>
                  <div className="flex flex-1 flex-col border-t border-mist/[0.06]">
                    {dossierRows.map((row) => (
                      <DossierRow key={row.label} label={row.label} value={row.value} dot={row.dot} color={row.color} />
                    ))}
                  </div>
                </div>
              ) : (
                <div className={`${panel} flex h-full min-h-[320px] flex-col overflow-hidden`}>
                  <div className="flex items-center gap-4 px-5 py-5 sm:px-6">
                    <span className="h-14 w-14 shrink-0 rounded-2xl bg-veil/70" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block h-4 w-32 max-w-full rounded-full bg-veil/70" aria-hidden />
                      <span className="mt-2 block h-3 w-16 max-w-full rounded-full bg-veil/45" aria-hidden />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col border-t border-mist/[0.06]">
                    {dossierRows.map((row) => (
                      <DossierRow key={row.label} label={row.label} value="—" dot={row.dot} color={row.color} muted />
                    ))}
                  </div>
                  <p className="border-t border-mist/[0.06] px-5 py-3.5 text-center text-xs text-shade sm:px-6">
                    {t('public.emptySearchHint')}
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-start-1 lg:grid-cols-1">
              <ModeLink
                to="/draw"
                tag={t('welcome.modeQuickTag')}
                title={t('welcome.modeQuickTitle')}
                desc={t('welcome.modeQuickDesc')}
              />
              <ModeLink
                to="/auction"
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
