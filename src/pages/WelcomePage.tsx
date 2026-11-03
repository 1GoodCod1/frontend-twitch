import { useState, type SyntheticEvent, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { publicApi, TwitchUser, TwitchUserStats } from '../api/public.api';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { getErrorMessage } from '../utils/errors';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { btnGhost, btnTwitch, panel } from '../theme/publicUi';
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

function StatCell({ label, value, color, dot }: { label: string; value: string | number; color: string; dot: string }) {
  return (
    <div className="group/stat relative border-t border-white/[0.06] px-4 py-4 transition-colors hover:bg-mist/[0.02] sm:[&:not(:first-child)]:border-l">
      <p className="flex items-center gap-1.5 truncate font-num text-[10px] uppercase tracking-[0.16em] text-shade">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden />
        {label}
      </p>
      <p className={`vl-display mt-1.5 text-xl font-semibold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}

function ModeLink({ to, tag, title, desc }: { to: string; tag: string; title: string; desc: string }) {
  return (
    <Link
      to={to}
      className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-line/70 bg-plum/75 px-5 py-5 text-left transition-all duration-200 hover:border-white/15 hover:bg-plum/95"
    >
      <span className="relative flex items-center justify-between gap-3">
        <span className="rounded-md bg-kick-soft px-2.5 py-1 font-num text-[10px] font-semibold uppercase tracking-[0.16em] text-peach">
          {tag}
        </span>
        <svg
          className="h-5 w-5 text-shade transition-transform duration-200 group-hover:translate-x-1 group-hover:text-mist"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
          aria-hidden
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
        </svg>
      </span>
      <h3 className="vl-display relative mt-4 text-[1.3rem] font-bold tracking-[-0.03em] text-mist transition-colors group-hover:text-white">
        {title}
      </h3>
      <p className="relative mt-2 text-[13px] leading-6 text-haze">{desc}</p>
    </Link>
  );
}

export default function WelcomePage() {
  const { t, i18n } = useTranslation();
  const searchInputRef = useRef<HTMLInputElement>(null);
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

  // «/» — быстрый фокус на поиск (не мешает вводу в других полях).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
        <PublicNavAuth />
      </PublicNav>

      <main className="flex flex-1 flex-col justify-center">
        <Container width="xl" className="py-8 sm:py-10">
          <div className="vl-rise">
            <div className="relative">
              <div className="relative flex flex-col items-center">
                <h1 className="vl-display text-center text-[clamp(2.25rem,5vw,3.75rem)] font-bold tracking-[-0.045em] text-mist">
                  {t('welcome.heroTitle')}
                </h1>
              </div>

            <form onSubmit={handleSearch} className="group relative mx-auto mt-7 max-w-3xl" role="search">
              <div className="vl-command flex h-16 items-center gap-3 rounded-lg border border-line/80 bg-plum/90 px-4 backdrop-blur-md focus-within:border-kick">
                <svg
                  className="h-5 w-5 shrink-0 text-peach"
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
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('public.searchPlaceholder')}
                  aria-label={t('public.searchPlaceholder')}
                  className="min-w-0 flex-1 bg-transparent text-lg text-mist outline-none placeholder:text-haze sm:text-xl"
                />
                {!searchQuery && (
                  <kbd className="vl-kbd mr-1 hidden shrink-0 sm:inline-grid" aria-hidden>
                    /
                  </kbd>
                )}
                <button
                  type="submit"
                  disabled={isLoadingStats || searchQuery.length < 3}
                  className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-peach px-4 text-sm font-semibold text-dusk shadow-[0_2px_10px_rgba(115,180,238,0.18)] transition-all hover:bg-kick-hover hover:shadow-[0_4px_16px_rgba(138,197,247,0.3)] disabled:cursor-not-allowed disabled:opacity-40 sm:min-w-[7.5rem]"
                >
                  {isLoadingStats ? '…' : t('public.searchSubmit')}
                </button>
              </div>
            </form>
            </div>

            <div className="relative mx-auto max-w-3xl">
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
              <div className="mt-4 rounded-2xl border border-[#9146FF]/30 bg-[#9146FF]/[0.05] px-4 py-3 backdrop-blur-sm sm:flex sm:items-center sm:gap-4">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <TwitchGlyph className="h-5 w-5 shrink-0 text-[#9146FF]" />
                  <p className="text-sm font-medium leading-snug text-mist">{t('public.loginNudge')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => viewerAuthApi.login()}
                  className={`${btnTwitch} mt-3 w-full shrink-0 px-4 py-2 text-sm sm:mt-0 sm:w-auto`}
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
              <section className={`${panel} vl-topline vl-rise relative mt-4 overflow-hidden`}>
                <div className="relative flex flex-wrap items-center gap-4 px-5 py-5 sm:px-6">
                  <div className="relative shrink-0">
                    <img
                      src={getTwitchAvatarUrl(userStats.avatar, 150)}
                      alt=""
                      className="h-14 w-14 rounded-2xl object-cover ring-2 ring-peach/40 ring-offset-2 ring-offset-plum"
                    />
                  </div>
                  <div className="relative min-w-0 flex-1">
                    <h2 className="vl-display truncate text-xl font-semibold text-mist">{userStats.displayName}</h2>
                    <p className="mt-0.5 truncate font-mono text-xs text-shade">@{userStats.username}</p>
                  </div>
                  <Link to={`/user/${userStats.username}`} className={`${btnGhost} group relative shrink-0 px-3 py-1.5 text-xs`}>
                    {t('public.openFullProfile')}
                    <svg className="vl-arrow h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                    </svg>
                  </Link>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5">
                  {dossierRows.map((row) => (
                    <StatCell key={row.label} label={row.label} value={row.value} color={row.color} dot={row.dot} />
                  ))}
                </div>
              </section>
            ) : null}
            </div>

            <div className="mx-auto mt-10 grid w-full max-w-3xl grid-cols-1 gap-3 sm:grid-cols-2">
              <ModeLink
                to="/draw"
                tag={t('welcome.modeQuickTag')}
                title={t('welcome.modeQuickTitle')}
                desc={t('welcome.modeQuickDesc')}
              />
              <ModeLink
                to={hasStreamerSession ? '/streamer/dashboard' : hasViewerSession ? '/viewer/dashboard' : '/streamer/login'}
                tag={hasStreamerSession ? t('public.cabinet') : hasViewerSession ? t('welcome.viewerCabinetTag') : t('welcome.modeStreamerTag')}
                title={hasStreamerSession ? t('welcome.modeStreamerTitle') : hasViewerSession ? t('welcome.viewerCabinetTitle') : t('welcome.modeStreamerTitle')}
                desc={hasViewerSession && !hasStreamerSession ? t('welcome.viewerCabinetDesc') : t('welcome.modeStreamerDesc')}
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
        <div className="flex items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => void i18n.changeLanguage('en')}
            className={`transition-colors ${
              i18n.language === 'en'
                ? 'font-medium text-mist'
                : 'text-shade hover:text-haze'
            }`}
          >
            English
          </button>
          <span className="text-shade/30">/</span>
          <button
            type="button"
            onClick={() => void i18n.changeLanguage('ru')}
            className={`transition-colors ${
              i18n.language?.startsWith('ru')
                ? 'font-medium text-mist'
                : 'text-shade hover:text-haze'
            }`}
          >
            Русский
          </button>
        </div>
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
