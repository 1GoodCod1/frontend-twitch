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
import { initialOf } from '../utils/deterministicAvatar';
import { useStreamerLayoutLive } from '../hooks/useStreamerLayoutLive';
import { StreamerNavLiveIndicator } from './StreamerNavLiveIndicator';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PublicBackdrop } from './public/PublicChrome';
import { btnQuiet, btnStop, dockButton } from './streamer-dashboard/dashboardUi';
import { useTranslation } from 'react-i18next';
import { LANG_STORAGE_KEY } from '../i18n';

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
            <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-2.5">
              {showLiveDot && <StreamerNavLiveIndicator streamerLive={streamerNavLive} />}
              <LanguageSwitcher tone="soft" />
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
