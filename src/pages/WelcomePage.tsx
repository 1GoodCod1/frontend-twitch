import { WheelArt } from '../components/public/WheelArt';
import { useState, type SyntheticEvent, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { publicApi, TwitchUser, TwitchUserStats } from '../api/public.api';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { getErrorMessage } from '../utils/errors';
import { Container, PublicFooter, PublicNav, PublicPage } from '../components/public/PublicChrome';
import { PublicNavAuth } from '../components/public/PublicNavAuth';
import { btnTwitch } from '../theme/publicUi';
import SupportModal from '../components/SupportModal';
import { useViewerAuthErrorToast } from '../hooks/useViewerAuthErrorToast';
import { useViewerAuthStore } from '../store/viewerAuthStore';
import { useAuthStore } from '../store/authStore';
import { viewerAuthApi } from '../api/viewerAuth.api';
import { StreamersShowcase } from '../components/public/StreamersShowcase';
import { LiveSkinDrops } from '../components/LiveSkinDrops';
import { BentoTile as ModeLink } from '../components/BentoTile';
const TwitchGlyph = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden>
    <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z" />
  </svg>
);

function StatCell({ label, value, color, dot }: { label: string; value: string | number; color: string; dot: string }) {
  return (
    <div className="rounded-xl bg-[var(--hud-bg-3)] px-4 py-3.5">
      <p className="flex items-center gap-1.5 truncate text-xs text-haze">
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} aria-hidden />
        {label}
      </p>
      <p className={`font-num mt-1.5 text-xl font-bold tabular-nums ${color}`}>{value}</p>
    </div>
  );
}

/* 3D-иллюстрации: Microsoft Fluent Emoji 3D (MIT, public/art/LICENSE-fluent-emoji.txt); подарок — 3dicons (CC0, public/art/LICENSE-3dicons.txt) */

/** «Быстрый отбор»: сообщение «+» из чата прилетает к подарку */
function ChatGiftArt() {
  return (
    <span className="relative block aspect-square w-full select-none">
      {/* подарок — крупно, с наклоном */}
      <img
        src="/art/gift_premium.png"
        alt=""
        loading="lazy"
        draggable={false}
        className="absolute bottom-0 right-0 h-auto w-[74%] drop-shadow-[0_26px_32px_rgba(0,0,0,0.6)]"
      />
      {/* сообщение — спереди, заходит на угол подарка */}
      <span className="absolute left-[4%] top-[6%] z-10 w-[50%] -rotate-[10deg]">
        <img
          src="/art/speech_balloon_3d.png"
          alt=""
          loading="lazy"
          draggable={false}
          className="h-auto w-full drop-shadow-[0_18px_22px_rgba(0,0,0,0.5)]"
        />
        <span
          className="absolute left-[47%] top-[42%] -translate-x-1/2 -translate-y-1/2 font-sans text-[clamp(30px,5.4vw,62px)] font-black leading-none"
          style={{
            color: 'var(--color-kick)',
            textShadow: '0 2px 0 rgba(0,0,0,0.22), 0 7px 14px rgba(0,0,0,0.28)',
          }}
          aria-hidden
        >
          +
        </span>
      </span>
    </span>
  );
}

/** «Кабинет стримера»: сцена эфира — микрофон, наушники, плашка LIVE и счётчик зрителей */
function StreamerArt() {
  return (
    <span className="relative block aspect-[16/10] w-full select-none">
      <img
        src="/art/headphone_3d.png"
        alt=""
        loading="lazy"
        draggable={false}
        className="absolute bottom-[4%] left-[12%] h-auto w-[50%] -rotate-[14deg] opacity-80 drop-shadow-[0_16px_20px_rgba(0,0,0,0.5)]"
      />
      <img
        src="/art/studio_microphone_3d.png"
        alt=""
        loading="lazy"
        draggable={false}
        className="absolute bottom-0 right-[10%] h-auto w-[54%] drop-shadow-[0_20px_26px_rgba(0,0,0,0.55)]"
      />
      <span className="absolute left-[14%] top-[6%] inline-flex -rotate-[8deg] items-center gap-1.5 rounded-lg bg-[#eb0400] px-2 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-[0_10px_20px_-6px_rgba(235,4,0,0.7)]">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white motion-reduce:animate-none" />
        Live
      </span>
      <span className="absolute right-0 top-[18%] inline-flex rotate-[6deg] items-center gap-1 rounded-lg bg-[var(--hud-bg-3)] px-2 py-1 font-num text-[11px] font-bold text-mist shadow-[0_10px_20px_-8px_rgba(0,0,0,0.8)] ring-1 ring-white/[0.06]">
        <svg className="h-3 w-3 text-rose" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M12 5c-5 0-9 4.5-10 7 1 2.5 5 7 10 7s9-4.5 10-7c-1-2.5-5-7-10-7zm0 11a4 4 0 110-8 4 4 0 010 8z" />
        </svg>
        1 284
      </span>
    </span>
  );
}

/** «Лидерборд»: медали 1-2-3 веером — сразу читается как рейтинг */
function MedalsArt() {
  const medal = 'absolute h-auto select-none drop-shadow-[0_14px_18px_rgba(0,0,0,0.5)]';
  return (
    <span className="relative block aspect-[5/4] w-full">
      <img
        src="/art/2nd_place_medal_3d.png"
        alt=""
        loading="lazy"
        draggable={false}
        className={`${medal} bottom-0 left-0 w-[52%] -rotate-[14deg]`}
      />
      <img
        src="/art/3rd_place_medal_3d.png"
        alt=""
        loading="lazy"
        draggable={false}
        className={`${medal} bottom-0 right-0 w-[50%] rotate-[14deg]`}
      />
      <img
        src="/art/1st_place_medal_3d.png"
        alt=""
        loading="lazy"
        draggable={false}
        className={`${medal} bottom-[6%] left-1/2 w-[64%] -translate-x-1/2`}
      />
    </span>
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
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!langMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [langMenuOpen]);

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
    {
      label: t('public.statFollowing'),
      dot: 'bg-lilac',
      color: 'text-lilac',
      value: userStats?.followingCount || 0,
    },
    {
      label: t('public.statFollowers'),
      dot: 'bg-mist',
      color: 'text-mist',
      value: userStats?.followersCount || 0,
    },
    {
      label: t('public.statEntries'),
      dot: 'bg-peach',
      color: 'text-peach',
      value: userStats?.participationCount || 0,
    },
    {
      label: t('public.statWins'),
      dot: 'bg-mint',
      color: 'text-mint',
      value: userStats?.winsHistory?.length || 0,
    },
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
                <h1 className="text-center font-sans text-[clamp(2rem,4.5vw,3.25rem)] font-bold tracking-tight text-mist">
                  {t('welcome.heroTitle')}
                </h1>
              </div>

              <form onSubmit={handleSearch} className="group relative mx-auto mt-7 max-w-5xl" role="search">
                <div className="flex h-15 items-center gap-3 rounded-2xl bg-[var(--hud-bg-solid)] px-4 transition-colors focus-within:bg-[var(--hud-bg-3)]">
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
                    className="min-w-0 flex-1 bg-transparent font-sans text-base text-mist outline-none placeholder:text-shade sm:text-lg"
                  />
                  {!searchQuery && (
                    <kbd
                      className="mr-1 hidden shrink-0 rounded-lg bg-[var(--hud-bg-3)] px-2 py-1 font-mono text-xs text-shade sm:inline-grid"
                      aria-hidden
                    >
                      /
                    </kbd>
                  )}
                  <button
                    type="submit"
                    disabled={isLoadingStats || searchQuery.length < 3}
                    className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-kick px-5 text-sm font-semibold text-[#141414] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35 sm:min-w-[6.5rem]"
                  >
                    {isLoadingStats ? '…' : t('public.searchSubmit')}
                  </button>
                </div>
              </form>
            </div>

            <div className="relative mx-auto max-w-5xl">
              {searchResults.length > 0 && (
                <div className="mt-3 max-h-52 overflow-y-auto rounded-2xl bg-[var(--hud-bg-solid)] p-2">
                  {searchResults.map((user) => (
                    <button
                      key={user.id}
                      onClick={() => handleSelectUser(user)}
                      className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-[var(--hud-bg-3)]"
                    >
                      <img
                        src={getTwitchAvatarUrl(user.profile_image_url, 70)}
                        alt=""
                        className="h-8 w-8 rounded-full"
                      />
                      <span className="text-sm font-medium text-mist">{user.display_name}</span>
                    </button>
                  ))}
                </div>
              )}

              {navAuthResolved && !hasViewerSession && !hasStreamerSession && (
                <div className="mt-4 rounded-2xl bg-[var(--hud-bg-solid)] px-5 py-3.5 sm:flex sm:items-center sm:gap-4">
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
                <div className="mt-4 flex h-24 items-center justify-center rounded-2xl bg-[var(--hud-bg-solid)]">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-kick" />
                </div>
              ) : selectedUser && userStats ? (
                <section className="vl-rise relative mt-4 rounded-2xl bg-[var(--hud-bg-solid)] p-5 sm:p-6">
                  <div className="relative flex flex-wrap items-center gap-4">
                    <div className="relative shrink-0">
                      <img
                        src={getTwitchAvatarUrl(userStats.avatar, 150)}
                        alt=""
                        className="h-14 w-14 rounded-xl object-cover"
                      />
                    </div>
                    <div className="relative min-w-0 flex-1">
                      <h2 className="truncate font-sans text-xl font-bold text-mist">{userStats.displayName}</h2>
                      <p className="mt-0.5 truncate font-mono text-xs text-shade">@{userStats.username}</p>
                    </div>
                    <Link
                      to={`/user/${userStats.username}`}
                      className="group inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--hud-bg-3)] px-3.5 py-2 text-xs font-medium text-mist transition-opacity hover:opacity-85"
                    >
                      {t('public.openFullProfile')}
                      <svg
                        className="vl-arrow h-3.5 w-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                        aria-hidden
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14m-6-6 6 6-6 6" />
                      </svg>
                    </Link>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {dossierRows.map((row) => (
                      <StatCell key={row.label} label={row.label} value={row.value} color={row.color} dot={row.dot} />
                    ))}
                  </div>
                </section>
              ) : null}
            </div>

            {/* Бенто: большой «Быстрый отбор», широкий «Кабинет», два маленьких */}
            <div className="mx-auto mt-10 grid w-full max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <ModeLink
                size="hero"
                art={<ChatGiftArt />}
                to="/draw"
                title={t('welcome.modeQuickTitle')}
                hint={t('welcome.modeQuickDesc')}
              />
              <ModeLink
                size="wide"
                art={<StreamerArt />}
                artClass="bottom-2 right-6 w-[64%] max-w-[240px] sm:right-16 sm:w-[40%] sm:max-w-[214px]"
                to={
                  hasStreamerSession
                    ? '/streamer/dashboard'
                    : hasViewerSession
                      ? '/viewer/dashboard'
                      : '/streamer/login'
                }
                title={
                  hasStreamerSession
                    ? t('welcome.modeStreamerTitle')
                    : hasViewerSession
                      ? t('welcome.viewerCabinetTitle')
                      : t('welcome.modeStreamerTitle')
                }
                hint={
                  hasViewerSession && !hasStreamerSession
                    ? t('welcome.viewerCabinetDesc')
                    : t('welcome.modeStreamerDesc')
                }
              />
              <ModeLink
                art={<MedalsArt />}
                artClass="bottom-3 right-3 w-[56%] max-w-[156px]"
                to="/leaderboard"
                title={t('welcome.modeBoardTitle')}
                hint={t('welcome.modeBoardDesc')}
              />
              <ModeLink
                art={<WheelArt className="h-auto w-full" />}
                artClass="-bottom-4 -right-3 w-[46%] max-w-[150px]"
                to="/auction"
                title={t('welcome.modeAuctionTitle')}
                hint={t('welcome.modeAuctionDesc')}
              />
            </div>

            <LiveSkinDrops />

            <StreamersShowcase />
          </div>
        </Container>
      </main>

      {showSupportModal && <SupportModal onClose={() => setShowSupportModal(false)} />}

      <PublicFooter width="xl">
        <div className="flex w-full flex-col items-center justify-between gap-4 sm:flex-row">
          <a
            href="https://twitch.tv/1mpresion"
            target="_blank"
            rel="noopener noreferrer"
            className="group inline-flex items-center gap-1.5 text-xs text-shade transition-colors hover:text-mist"
          >
            <span>by</span>
            <TwitchGlyph className="h-3.5 w-3.5 text-[#9146FF]" />
            <span className="font-semibold text-mist">1mpresion</span>
          </a>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs sm:justify-end">
            <Link to="/fairness/how" className="inline-flex items-center gap-1.5 transition-colors hover:text-mist">
              <svg
                className="h-3.5 w-3.5 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3zm-3 9l2 2 4-4"
                />
              </svg>
              {t('public.footerFairness')}
            </Link>
            <button
              type="button"
              onClick={() => setShowSupportModal(true)}
              className="inline-flex items-center gap-1.5 transition-colors hover:text-mist"
            >
              <svg
                className="h-3.5 w-3.5 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"
                />
              </svg>
              {t('public.supportProject')}
            </button>
            <Link to="/privacy" className="inline-flex items-center gap-1.5 transition-colors hover:text-mist">
              <svg
                className="h-3.5 w-3.5 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3zM10 11V9.5a2 2 0 114 0V11m-5 0h6v4H9v-4z"
                />
              </svg>
              {t('public.footerPrivacy')}
            </Link>
            <Link to="/terms" className="inline-flex items-center gap-1.5 transition-colors hover:text-mist">
              <svg
                className="h-3.5 w-3.5 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
                aria-hidden
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M7 3h7l5 5v13H7V3zm7 0v5h5M10 13h6m-6 4h6" />
              </svg>
              {t('public.footerTerms')}
            </Link>

            <div ref={langMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                aria-haspopup="listbox"
                aria-expanded={langMenuOpen}
                className="inline-flex items-center gap-1.5 text-xs transition-colors hover:text-mist"
              >
                <svg
                  className="h-3.5 w-3.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                  aria-hidden
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 21a9 9 0 100-18 9 9 0 000 18zm0 0c2.5-2.4 3.8-5.4 3.8-9S14.5 5.4 12 3m0 18c-2.5-2.4-3.8-5.4-3.8-9S9.5 5.4 12 3M3.5 9h17M3.5 15h17"
                  />
                </svg>
                <span>{i18n.language?.startsWith('ru') ? 'Русский' : 'English'}</span>
                <svg
                  className={`h-3.5 w-3.5 transition-transform ${langMenuOpen ? 'rotate-180' : ''}`}
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  aria-hidden
                >
                  <path
                    fillRule="evenodd"
                    d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
              {langMenuOpen && (
                <div
                  role="listbox"
                  className="absolute bottom-full right-0 z-30 mb-1.5 min-w-[130px] rounded-xl bg-[var(--hud-bg-solid)] p-1 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.85)]"
                >
                  {(
                    [
                      ['ru', 'Русский'],
                      ['en', 'English'],
                    ] as const
                  ).map(([code, label]) => {
                    const active = code === 'ru' ? i18n.language?.startsWith('ru') : !i18n.language?.startsWith('ru');
                    return (
                      <button
                        key={code}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          void i18n.changeLanguage(code);
                          setLangMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-xs transition-colors ${
                          active
                            ? 'bg-[var(--hud-bg-3)] font-semibold text-peach'
                            : 'text-mist hover:bg-[var(--hud-bg-3)]'
                        }`}
                      >
                        <span>{label}</span>
                        {active && <span className="text-[10px] text-peach">●</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </PublicFooter>
    </PublicPage>
  );
}
