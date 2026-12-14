import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useEffect, useRef } from 'react';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

// Режим разработки - обход авторизации. В prod билде (Vite DefinePlugin подставит import.meta.env.PROD=true)
// флаг игнорируется даже если VITE_DEV_MODE=true случайно ушёл в сборку.
const DEV_MODE = !import.meta.env.PROD && import.meta.env.VITE_DEV_MODE === 'true';

const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const isLoggingOut = useAuthStore((s) => s.isLoggingOut);
  const sessionChecked = useAuthStore((s) => s.sessionChecked);
  const devMockSet = useRef(false);

  // В режиме разработки создаем мок-пользователя (только один раз, после проверки реальной сессии)
  useEffect(() => {
    if (DEV_MODE && sessionChecked && !isAuthenticated && !isLoggingOut && !devMockSet.current) {
      devMockSet.current = true;
      const { setToken, setUser } = useAuthStore.getState();
      setToken('dev-token');
      setUser({
        id: 'dev-user-id',
        twitchId: 'dev-twitch-id',
        username: 'dev_user',
        displayName: 'Dev User',
        profileImageUrl: 'https://via.placeholder.com/150',
      });
    }
  }, [isAuthenticated, isLoggingOut, sessionChecked]);

  if (isLoggingOut || isLoading || (!DEV_MODE && !sessionChecked)) {
    return (
      <div className="vl flex min-h-screen items-center justify-center bg-[var(--color-canvas)]">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-mist/15 border-t-kick" />
      </div>
    );
  }

  if (!DEV_MODE && (!isAuthenticated || !user)) {
    return <Navigate to="/streamer/login" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
