import { Navigate } from 'react-router-dom';
import { useAppSelector } from '../store/hooks';
import { useAppDispatch } from '../store/hooks';
import { setUser, setToken } from '../store/slices/auth.slice';
import { useEffect, useRef } from 'react';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

// Режим разработки - обход авторизации. В prod билде (Vite DefinePlugin подставит import.meta.env.PROD=true)
// флаг игнорируется даже если VITE_DEV_MODE=true случайно ушёл в сборку.
const DEV_MODE = !import.meta.env.PROD && import.meta.env.VITE_DEV_MODE === 'true';

const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const dispatch = useAppDispatch();
  const { isAuthenticated, isLoading, sessionChecked } = useAppSelector((state) => state.auth);
  const devMockSet = useRef(false);

  // В режиме разработки создаем мок-пользователя (только один раз)
  useEffect(() => {
    if (DEV_MODE && !isAuthenticated && !devMockSet.current) {
      devMockSet.current = true;
      dispatch(setToken('dev-token'));
      dispatch(setUser({
        id: 'dev-user-id',
        twitchId: 'dev-twitch-id',
        username: 'dev_user',
        displayName: 'Dev User',
        profileImageUrl: 'https://via.placeholder.com/150',
      }));
    }
  }, [dispatch]);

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
