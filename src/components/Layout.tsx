import { useState } from 'react';
import { DashboardNavSlotContext } from './DashboardNavSlot';
import { Outlet, NavLink } from 'react-router-dom';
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
import { useStreamerLayoutLive } from '../hooks/useStreamerLayoutLive';
import { StreamerNavLiveIndicator } from './StreamerNavLiveIndicator';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PublicBackdrop } from './public/PublicChrome';
import { btnQuiet, btnStop, dockButton } from './streamer-dashboard/dashboardUi';
import { useTranslation } from 'react-i18next';
import { LANG_STORAGE_KEY } from '../i18n';

const LayoutContent = () => {
  const { t } = useTranslation();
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
      try {
        savedLang = localStorage.getItem(LANG_STORAGE_KEY);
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
      <nav className="vl-topline sticky top-0 z-20 shrink-0 border-b border-mist/[0.06] bg-dusk/85 backdrop-blur-md">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 w-full items-center gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-0.5 rounded-lg border border-line/60 bg-plum/60 p-1">
              <NavLink
                to="/"
                end
                className={({ isActive }) => `${dockButton} vl-navlink ${isActive ? 'bg-veil text-mist' : ''}`}
              >
                {t('layout.navSearch')}
              </NavLink>
              <NavLink
                to="/streamer/dashboard"
                className={({ isActive }) => `${dockButton} vl-navlink ${isActive ? 'bg-veil text-mist font-semibold' : ''}`}
              >
                {t('depositStats.giveawaysNav')}
              </NavLink>
              <NavLink
                to="/streamer/deposits"
                className={({ isActive }) => `${dockButton} vl-navlink ${isActive ? 'bg-veil text-mist font-semibold' : ''}`}
              >
                {t('depositStats.nav')}
              </NavLink>
              <NavLink
                to="/streamer/winners"
                className={({ isActive }) =>
                  `${dockButton} vl-navlink ${isActive ? 'bg-veil text-mist font-semibold' : ''}`
                }
              >
                {t('winnersHistory.title')}
              </NavLink>
              <span className="mx-0.5 h-4 w-px shrink-0 bg-line" aria-hidden />
              <NavLink
                to="/streamer/blocklist"
                className={({ isActive }) =>
                  `vl-navlink vl-navlink-rose inline-flex shrink-0 items-center rounded-md px-2.5 py-1.5 text-sm transition-colors ${
                    isActive ? 'bg-rose/15 text-rose font-medium' : 'text-rose/90 hover:bg-rose/10 hover:text-rose'
                  }`
                }
              >
                {t('streamerDashboard.blocklist')}
              </NavLink>
            </div>
            <div ref={setNavSlot} className="flex min-w-0 flex-1 items-center gap-2" />
            <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-3">
              {showLiveDot && <StreamerNavLiveIndicator streamerLive={streamerNavLive} />}
              {user && (
                <div className="flex items-center gap-2 rounded-full border border-line/60 bg-plum/60 py-0.5 pl-0.5 pr-0.5 sm:pr-3">
                  {(user.profileImageUrl || user.twitchAvatar) && (
                    <img
                      src={getTwitchAvatarUrl(user.profileImageUrl || user.twitchAvatar, 70)}
                      alt={user.displayName || user.twitchChannelName || ''}
                      className="h-7 w-7 rounded-full object-cover ring-1 ring-kick/40"
                    />
                  )}
                  <span className="hidden max-w-[10rem] truncate text-sm font-medium text-mist sm:inline">{user.displayName || user.twitchChannelName}</span>
                </div>
              )}
              <LanguageSwitcher tone="soft" />
              <button
                type="button"
                onClick={handleLogout}
                className={`${btnQuiet} px-4 py-1.5`}
              >
                {t('layout.logout')}
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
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
