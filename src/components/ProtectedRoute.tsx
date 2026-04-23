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
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const sessionChecked = useAuthStore((s) => s.sessionChecked);
  const devMockSet = useRef(false);

  // В режиме разработки создаем мок-пользователя (только один раз, после проверки реальной сессии)
  useEffect(() => {
    if (DEV_MODE && sessionChecked && !isAuthenticated && !devMockSet.current) {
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
  }, [isAuthenticated, sessionChecked]);

  if (isLoading || (!DEV_MODE && !sessionChecked)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-twitch-purple"></div>
      </div>
    );
  }

  if (!DEV_MODE && !isAuthenticated) {
    return <Navigate to="/streamer/login" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
