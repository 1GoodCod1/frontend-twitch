import { useState } from 'react';
import { Outlet, Link } from 'react-router-dom';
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
import { VibeLootLogo } from './VibeLootLogo';
import { useStreamerLayoutLive } from '../hooks/useStreamerLayoutLive';
import { StreamerNavLiveIndicator } from './StreamerNavLiveIndicator';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useTranslation } from 'react-i18next';
import { LANG_STORAGE_KEY } from '../i18n';

const LayoutContent = () => {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const giveaways = useGiveawaysStore((s) => s.giveaways);
  const { disconnect } = useSocketContext();
  const { showInNav: showLiveDot, streamerLive: streamerNavLive } = useStreamerLayoutLive();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [logoutConfirmLoading, setLogoutConfirmLoading] = useState(false);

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
    <div className="relative flex h-screen min-h-0 flex-col overflow-hidden bg-[#101118]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_55%_at_50%_-5%,rgba(124,58,237,0.11),transparent_58%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_42%_at_0%_100%,rgba(45,212,191,0.08),transparent_52%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_50%_38%_at_100%_85%,rgba(167,139,250,0.07),transparent_50%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
      <nav className="sticky top-0 z-20 shrink-0 border-b border-white/[0.09] bg-zinc-900/35 backdrop-blur-2xl">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid h-14 w-full grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
            <div className="min-w-0" aria-hidden="true" />
            <div className="flex min-w-0 items-center justify-center">
              <VibeLootLogo to="/streamer/dashboard" size="sm" />
            </div>
            <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
              <LanguageSwitcher className="shrink-0" />
              {showLiveDot && <StreamerNavLiveIndicator streamerLive={streamerNavLive} />}
              {user && (
                <div className="flex items-center gap-2">
                  {(user.profileImageUrl || user.twitchAvatar) && (
                    <img
                      src={getTwitchAvatarUrl(user.profileImageUrl || user.twitchAvatar, 70)}
                      alt={user.displayName || user.twitchChannelName || ''}
                      className="h-8 w-8 rounded-full object-cover ring-1 ring-white/15"
                    />
                  )}
                  <span className="text-sm text-zinc-300 hidden sm:inline max-w-[10rem] truncate">{user.displayName || user.twitchChannelName}</span>
                </div>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl border border-zinc-600/40 bg-zinc-800/40 px-3 py-1.5 text-sm font-medium text-zinc-200 transition-colors hover:border-zinc-500/50 hover:bg-zinc-700/45 hover:text-white"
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

      <footer className="shrink-0 border-t border-white/[0.09] bg-zinc-900/30 backdrop-blur-2xl">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <nav
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm"
            aria-label={t('layout.footerNavAria')}
          >
            <Link
              to="/"
              className="text-zinc-500 transition-colors hover:text-teal-300/90 hover:underline hover:underline-offset-4"
            >
              {t('layout.navSearch')}
            </Link>
            <span className="hidden sm:inline text-zinc-600 select-none" aria-hidden>
              ·
            </span>
            <Link
              to="/privacy"
              className="text-zinc-500 transition-colors hover:text-teal-300/90 hover:underline hover:underline-offset-4"
            >
              {t('layout.privacy')}
            </Link>
            <span className="hidden sm:inline text-zinc-600 select-none" aria-hidden>
              ·
            </span>
            <Link
              to="/privacy#privacy-cookies-session"
              className="text-zinc-500 transition-colors hover:text-teal-300/90 hover:underline hover:underline-offset-4"
            >
              {t('layout.cookiesSession')}
            </Link>
          </nav>
        </div>
      </footer>

      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/55 backdrop-blur-md">
          <div className="max-w-md w-full rounded-2xl border border-white/[0.12] bg-zinc-800/85 p-6 shadow-[0_28px_64px_-20px_rgba(0,0,0,0.45)] ring-1 ring-white/[0.08] backdrop-blur-2xl">
            <h3 className="text-lg font-semibold text-amber-300/95 mb-2">{t('layout.logoutConfirmTitle')}</h3>
            <p className="text-sm text-zinc-400 mb-6 leading-relaxed">
              {t('layout.logoutConfirmBody')}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                disabled={logoutConfirmLoading}
                className="rounded-xl px-4 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={handleLogoutConfirm}
                disabled={logoutConfirmLoading}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold bg-amber-600 text-white transition-colors hover:bg-amber-500 disabled:opacity-50"
              >
                {logoutConfirmLoading ? t('layout.logoutConfirmBusy') : t('layout.logoutConfirmAction')}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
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
