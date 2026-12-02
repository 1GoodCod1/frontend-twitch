import { useState } from 'react';
import { DashboardNavSlotContext } from './DashboardNavSlot';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useGiveawaysStore } from '../store/giveawaysStore';
import { useWinnersStore } from '../store/winnersStore';
import { authApi } from '../api/auth.api';
import { giveawaysApi } from '../api/giveaways.api';
import { GiveawayStatus } from '../api/giveaways.api';
import { resetRedirectFlag } from '../api/axios';
import { SocketProvider } from '../context/SocketContext';
import { useSocketContext } from '../context/useSocketContext';
import { getTwitchAvatarUrl } from '../utils/avatar';
import { initialOf } from '../utils/deterministicAvatar';
import { useStreamerLayoutLive } from '../hooks/useStreamerLayoutLive';
import { StreamerNavLiveIndicator } from './StreamerNavLiveIndicator';
import { PublicBackdrop } from './public/PublicChrome';
import { StrogoLogo } from './StrogoLogo';
import { ThemeCustomizerButton } from './ThemeCustomizer';
import { btnQuiet, btnStop } from './streamer-dashboard/dashboardUi';
import { useTranslation } from 'react-i18next';
import { LANG_STORAGE_KEY } from '../i18n';
import { APPEARANCE_STORAGE_KEY } from '../store/appearanceStore';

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

/** Вкладка шапки-полосы: пилюля, активная — цветом акцента. */
const bandTab = (isActive: boolean) =>
  `vl-navlink inline-flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors ${
    isActive ? 'bg-kick text-[var(--stv-on-accent)]' : 'text-haze hover:bg-kick-soft hover:text-mist'
  }`;

/** Заголовок раздела в полосе по текущему адресу. */
function useBandTitle(): string {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  if (pathname.startsWith('/streamer/deposits')) return t('depositStats.title');
  if (pathname.startsWith('/streamer/winners')) return t('winnersHistory.title');
  if (pathname.startsWith('/streamer/blocklist')) return t('blockedUsers.title');
  return t('depositStats.giveawaysNav');
}

const LayoutContent = () => {
  const { t } = useTranslation();
  const bandTitle = useBandTitle();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const giveawaysRaw = useGiveawaysStore((s) => s.giveaways);
  const giveaways = Array.isArray(giveawaysRaw) ? giveawaysRaw : [];
  const { disconnect } = useSocketContext();
  const { showInNav: showLiveDot, streamerLive: streamerNavLive } = useStreamerLayoutLive();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [logoutConfirmLoading, setLogoutConfirmLoading] = useState(false);
  const [navSlot, setNavSlot] = useState<HTMLDivElement | null>(null);

  const activeGiveaways = giveaways.filter((g) => g.status === GiveawayStatus.ACTIVE);
  const hasActiveGiveaways = activeGiveaways.length > 0;

  const doLogout = async () => {
    logout();
    useGiveawaysStore.getState().reset();
    useWinnersStore.getState().reset();
    try {
      disconnect();
      let savedLang: string | null = null;
      let savedAppearance: string | null = null;
      try {
        savedLang = localStorage.getItem(LANG_STORAGE_KEY);
        savedAppearance = localStorage.getItem(APPEARANCE_STORAGE_KEY);
      } catch {
        /* ignore */
      }
      localStorage.clear();
      sessionStorage.clear();
      if (savedLang === 'en' || savedLang === 'ru') {
        try {
          localStorage.setItem(LANG_STORAGE_KEY, savedLang);
        } catch {
          /* ignore */
        }
      }
      if (savedAppearance) {
        try {
          localStorage.setItem(APPEARANCE_STORAGE_KEY, savedAppearance);
        } catch {
          /* ignore */
        }
      }
      sessionStorage.setItem('skipSessionCheckOnce', '1');
      resetRedirectFlag();
      await authApi.logout().catch(() => {});
    } catch (_error) {}
    window.location.replace('/streamer/login');
  };

  const handleLogout = () => {
    if (hasActiveGiveaways) {
      setShowLogoutConfirm(true);
      return;
    }
    doLogout();
  };

  const handleLogoutConfirm = async () => {
    setLogoutConfirmLoading(true);
    try {
      await giveawaysApi.endAll();
    } catch (_e) {
    } finally {
      setLogoutConfirmLoading(false);
    }
    setShowLogoutConfirm(false);
    await doLogout();
  };

  return (
    <div className="vl relative flex h-screen min-h-0 flex-col overflow-hidden">
      <PublicBackdrop />

      <DashboardNavSlotContext.Provider value={navSlot}>
      <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Шапка: навигация + заголовок раздела, на общем фоне сайта */}
      <header className="relative z-20 shrink-0 pb-2">
        <div className="relative mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <nav className="flex min-h-16 w-full flex-wrap items-center gap-x-3 gap-y-2 py-3">
            <StrogoLogo to="/" size="sm" showText={false} className="hidden shrink-0 sm:inline-flex lg:hidden" />
            <StrogoLogo to="/" size="sm" className="mr-1 hidden shrink-0 lg:inline-flex" />
            <div className="flex min-w-0 max-w-full items-center gap-1 overflow-x-auto overflow-y-hidden rounded-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border border-line/70 bg-canvas/60 p-1 lg:mx-auto">
              <NavLink to="/" end className={({ isActive }) => bandTab(isActive)}>
                {t('layout.navSearch')}
              </NavLink>
              <NavLink to="/streamer/dashboard" className={({ isActive }) => bandTab(isActive)}>
                {t('depositStats.giveawaysNav')}
              </NavLink>
              <NavLink to="/streamer/deposits" className={({ isActive }) => bandTab(isActive)}>
                {t('depositStats.nav')}
              </NavLink>
              <NavLink to="/streamer/winners" className={({ isActive }) => bandTab(isActive)}>
                {t('winnersHistory.title')}
              </NavLink>
              <NavLink
                to="/streamer/blocklist"
                className={({ isActive }) =>
                  `vl-navlink vl-navlink-rose inline-flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition-colors ${
                    isActive ? 'bg-rose text-white' : 'text-rose/90 hover:bg-rose/10 hover:text-rose'
                  }`
                }
              >
                {t('streamerDashboard.blocklist')}
              </NavLink>
            </div>
            <div ref={setNavSlot} className="flex min-w-0 items-center gap-2 empty:hidden" />
            <div className="ml-auto flex shrink-0 items-center justify-end gap-2 sm:gap-2.5 lg:ml-0">
              {showLiveDot && <StreamerNavLiveIndicator streamerLive={streamerNavLive} />}
              <ThemeCustomizerButton />
              {user && (
                <div
                  className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105"
                  title={user.displayName || user.twitchChannelName || 'Стример'}
                >
                  {(user.profileImageUrl || user.twitchAvatar) ? (
                    <img
                      src={getTwitchAvatarUrl(user.profileImageUrl || user.twitchAvatar, 70) || (user.profileImageUrl || user.twitchAvatar)}
                      alt={user.displayName || user.twitchChannelName || ''}
                      className="h-8 w-8 rounded-full border border-line-soft object-cover transition-all hover:border-peach"
                    />
                  ) : (
                    <span className="grid h-8 w-8 place-items-center rounded-full border border-line-soft bg-elevated font-num text-xs font-bold text-peach">
                      {initialOf(user.displayName || user.twitchChannelName || 'S')}
                    </span>
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-dusk bg-emerald-500" />
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-soft bg-elevated/70 text-shade transition-all hover:border-rose/50 hover:bg-rose/10 hover:text-rose active:scale-95"
                title={t('layout.logout')}
                aria-label={t('layout.logout')}
              >
                <LogoutIcon />
              </button>
            </div>
          </nav>

          <h1 className="vl-display m-0 pt-4 text-[clamp(1.75rem,3vw,2.6rem)] font-bold leading-none text-mist">
            {bandTitle}
          </h1>
        </div>
      </header>

      <main className="relative z-30 flex min-h-0 flex-1 flex-col overflow-hidden">
        <Outlet />
      </main>

      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-xl border border-mist/[0.08] bg-plum p-7 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.85)]">
            <span className="inline-flex items-center gap-2 rounded-full bg-peach/12 px-3.5 py-1 font-num text-[10px] uppercase tracking-[0.14em] text-peach">
              {t('layout.logoutConfirmTitle')}
            </span>
            <p className="mt-5 text-sm leading-relaxed text-haze">{t('layout.logoutConfirmBody')}</p>
            <div className="mt-7 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                disabled={logoutConfirmLoading}
                className={`${btnQuiet} px-5 py-2.5`}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleLogoutConfirm}
                disabled={logoutConfirmLoading}
                className={`${btnStop} px-5 py-2.5`}
              >
                {logoutConfirmLoading ? t('layout.logoutConfirmBusy') : t('layout.logoutConfirmAction')}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
      </DashboardNavSlotContext.Provider>
    </div>
  );
};

const Layout = () => {
  return (
    <SocketProvider>
      <LayoutContent />
    </SocketProvider>
  );
};

export default Layout;
