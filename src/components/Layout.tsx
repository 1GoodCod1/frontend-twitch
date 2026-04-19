import { useState } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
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
import { StrogoBotLogo } from './StrogoBotLogo';

const LayoutContent = () => {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const giveaways = useGiveawaysStore((s) => s.giveaways);
  const location = useLocation();
  const { disconnect } = useSocketContext();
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
      localStorage.clear();
      sessionStorage.clear();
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

  const isActive = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  return (
    <div className="relative flex h-screen min-h-0 flex-col overflow-hidden bg-[#08080c]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_90%_60%_at_50%_-10%,rgba(145,70,255,0.18),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_50%_45%_at_0%_100%,rgba(34,211,238,0.1),transparent_50%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_45%_40%_at_100%_80%,rgba(139,92,246,0.08),transparent_45%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.3]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden">
      <nav className="sticky top-0 z-20 shrink-0 border-b border-white/[0.08] bg-zinc-950/50 backdrop-blur-xl">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-14">
            <div className="flex items-center gap-6 sm:gap-8">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1 shadow-inner shadow-black/20">
                <StrogoBotLogo to="/streamer/dashboard" size="sm" />
              </div>
              <div className="hidden sm:flex items-center gap-1">
                <Link
                  to="/streamer/dashboard"
                  className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isActive('/streamer/dashboard') || isActive('/streamer')
                      ? 'border border-violet-500/30 bg-violet-500/15 text-violet-200'
                      : 'text-zinc-400 hover:border hover:border-white/10 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  Панель стримера
                </Link>
              </div>
            </div>
            <div className="flex items-center gap-3">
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
                className="rounded-xl border border-white/10 px-3 py-1.5 text-sm font-medium text-zinc-300 transition-colors hover:border-white/15 hover:bg-white/[0.06] hover:text-white"
              >
                Выход
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <Outlet />
      </main>

      <footer className="shrink-0 border-t border-white/[0.08] bg-zinc-950/40 backdrop-blur-xl">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <nav
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm"
            aria-label="Ссылки внизу страницы"
          >
            <Link
              to="/"
              className="text-zinc-500 transition-colors hover:text-cyan-300/90 hover:underline hover:underline-offset-4"
            >
              Поиск
            </Link>
            <span className="hidden sm:inline text-zinc-600 select-none" aria-hidden>
              ·
            </span>
            <Link
              to="/privacy"
              className="text-zinc-500 transition-colors hover:text-cyan-300/90 hover:underline hover:underline-offset-4"
            >
              Политика конфиденциальности
            </Link>
            <span className="hidden sm:inline text-zinc-600 select-none" aria-hidden>
              ·
            </span>
            <Link
              to="/privacy#privacy-cookies-session"
              className="text-zinc-500 transition-colors hover:text-cyan-300/90 hover:underline hover:underline-offset-4"
            >
              Cookie и сессия
            </Link>
          </nav>
        </div>
      </footer>

      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="max-w-md w-full rounded-2xl border border-white/[0.1] bg-zinc-900/90 p-6 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.06] backdrop-blur-xl">
            <h3 className="text-lg font-semibold text-amber-300/95 mb-2">Выход из аккаунта</h3>
            <p className="text-sm text-zinc-400 mb-6 leading-relaxed">
              У вас запущены активные розыгрыши. Если вы покинете страницу, все они будут завершены (пулы участников очищены). Продолжить выход?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                disabled={logoutConfirmLoading}
                className="rounded-xl px-4 py-2.5 text-sm font-medium text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleLogoutConfirm}
                disabled={logoutConfirmLoading}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold bg-amber-600 text-white transition-colors hover:bg-amber-500 disabled:opacity-50"
              >
                {logoutConfirmLoading ? 'Завершаем…' : 'Выйти и завершить розыгрыши'}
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
