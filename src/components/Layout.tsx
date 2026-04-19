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
    <div className="min-h-screen bg-panel">
      <nav className="bg-panel-elevated border-b border-emerald-800/50">
        <div className="max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-14">
            <div className="flex items-center gap-8">
              <StrogoBotLogo to="/streamer/dashboard" size="sm" />
              <div className="hidden sm:flex items-center gap-1">
                <Link
                  to="/streamer/dashboard"
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive('/streamer/dashboard') || isActive('/streamer')
                      ? 'bg-accent-muted text-accent'
                      : 'text-zinc-400 hover:text-white hover:bg-panel-border/50'
                  }`}
                >
                  Панель стримера
                </Link>
                <Link
                  to="/"
                  className="px-3 py-2 rounded-lg text-sm font-medium text-zinc-400 hover:text-white hover:bg-panel-border/50 transition-colors"
                >
                  Публичная
                </Link>
                <Link
                  to="/privacy"
                  className="px-3 py-2 rounded-lg text-sm font-medium text-zinc-400 hover:text-white hover:bg-panel-border/50 transition-colors"
                >
                  Конфиденциальность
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
                      className="h-8 w-8 rounded-full ring-1 ring-panel-border object-cover"
                    />
                  )}
                  <span className="text-sm text-zinc-300 hidden sm:inline">{user.displayName || user.twitchChannelName}</span>
                </div>
              )}
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 text-sm font-medium text-zinc-300 hover:text-white hover:bg-panel-border rounded-lg transition-colors"
              >
                Выход
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="h-[calc(100vh-3.5rem)] flex flex-col min-h-0">
        <Outlet />
      </main>

      {showLogoutConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
          <div className="rounded-xl border border-amber-500/30 bg-gradient-to-b from-amber-500/10 via-panel-elevated to-panel-elevated p-6 max-w-md w-full shadow-2xl">
            <h3 className="text-lg font-semibold text-amber-400/90 mb-2">Выход из аккаунта</h3>
            <p className="text-sm text-zinc-300 mb-6">
              У вас запущены активные розыгрыши. Если вы покинете страницу, все они будут завершены (пулы участников очищены). Продолжить выход?
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(false)}
                disabled={logoutConfirmLoading}
                className="px-4 py-2.5 rounded-lg text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                Отмена
              </button>
              <button
                type="button"
                onClick={handleLogoutConfirm}
                disabled={logoutConfirmLoading}
                className="px-4 py-2.5 rounded-lg text-sm font-medium bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white transition-colors"
              >
                {logoutConfirmLoading ? 'Завершаем…' : 'Выйти и завершить розыгрыши'}
              </button>
            </div>
          </div>
        </div>
      )}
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
