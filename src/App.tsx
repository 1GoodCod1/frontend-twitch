import { lazy, Suspense, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from './store/authStore';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import Layout from './components/Layout';
import { ErrorBoundary } from './components/ErrorBoundary';

const PublicPage = lazy(() => import('./pages/PublicPage'));
const PublicGiveawayPage = lazy(() => import('./pages/PublicGiveawayPage'));
const UserProfilePage = lazy(() => import('./pages/UserProfilePage'));
const StreamerDashboardPage = lazy(() => import('./pages/StreamerDashboardPage'));
const WinnerResponsePage = lazy(() => import('./pages/WinnerResponsePage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const WinnerSubscriptionsPage = lazy(() => import('./pages/WinnerSubscriptionsPage'));
const ViewerDashboardPage = lazy(() => import('./pages/ViewerDashboardPage'));
const UserFollowsPage = lazy(() => import('./pages/UserFollowsPage'));

function AuthCallback() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen items-center justify-center text-panel-muted">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent mx-auto mb-4"></div>
        <p>{t('app.redirecting')}</p>
      </div>
    </div>
  );
}

function AppLoadingFallback() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen items-center justify-center text-gray-500">{t('app.loading')}</div>
  );
}

// Viewer OAuth callback: кука уже установлена бэкендом → идём на дашборд
function ViewerCallback() {
  useEffect(() => {
    window.location.replace('/viewer/dashboard');
  }, []);
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#101118]">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-twitch-purple" />
    </div>
  );
}

function App() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const sessionChecked = useAuthStore((s) => s.sessionChecked);
  const isLoading = useAuthStore((s) => s.isLoading);
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const markSessionChecked = useAuthStore((s) => s.markSessionChecked);
  const hasRedirectedFromCallback = useRef(false);
  const hasFetchedSession = useRef(false);
  // Проверяем skipSessionCheckOnce один раз при монтировании (до StrictMode double-invoke)
  const shouldSkipSessionCheck = useRef(
    sessionStorage.getItem('skipSessionCheckOnce') === '1'
  );


  // Сброс флагов при изменении состояния авторизации (для нового входа после logout)
  useEffect(() => {
    const currentPath = window.location.pathname;

    // Сбрасываем только callback флаг, не hasFetchedSession (чтобы не вызвать повторный fetchMe)
    if (currentPath === '/streamer/login' && !isAuthenticated) {
      hasRedirectedFromCallback.current = false;
    }
  }, [isAuthenticated]);

  // Защита от доступа к защищённым страницам после logout через кнопку "назад"
  useEffect(() => {
    const path = window.location.pathname;
    const isProtectedPath = path.startsWith('/streamer') && path !== '/streamer/login';

    // Если пользователь неавторизован, сессия проверена, и он на защищённой странице
    if (!isAuthenticated && sessionChecked && isProtectedPath) {
      window.location.replace('/streamer/login');
    }
  }, [isAuthenticated, sessionChecked]);

  // Восстановление сессии из httpOnly cookie при загрузке
  useEffect(() => {
    const currentPath = window.location.pathname;
    const isLoginPath = currentPath === '/streamer/login' || currentPath === '/login';

    // После logout пропускаем проверку один раз (используем ref чтобы выдержать StrictMode)
    if (shouldSkipSessionCheck.current && isLoginPath) {
      sessionStorage.removeItem('skipSessionCheckOnce');
      shouldSkipSessionCheck.current = false;
      hasFetchedSession.current = true;
      markSessionChecked();
      return;
    }

    // Проверяем сессию на всех страницах (включая login) — 
    // это нужно, чтобы авторизованный пользователь был перенаправлен с login на dashboard
    if (!sessionChecked && !isLoading && !hasFetchedSession.current) {
      hasFetchedSession.current = true;
      void fetchMe();
    }
  }, [sessionChecked, isLoading, fetchMe, markSessionChecked]);

  // После OAuth редирект на /auth/callback — кука уже установлена, проверяем сессию и редиректим
  useEffect(() => {
    const isOnCallbackPage = window.location.pathname === '/auth/callback';

    if (!isOnCallbackPage) {
      return;
    }

    // Защита от множественных редиректов
    if (hasRedirectedFromCallback.current) {
      return;
    }

    // Ждем завершения проверки сессии
    if (!sessionChecked || isLoading) {
      return;
    }

    // Успешная авторизация - редирект на dashboard
    if (isAuthenticated) {
      hasRedirectedFromCallback.current = true;
      window.location.replace('/streamer/dashboard');
      return;
    }

    // Не авторизован после проверки - редирект на login
    hasRedirectedFromCallback.current = true;
    window.location.replace('/streamer/login?error=auth_failed');
  }, [isAuthenticated, sessionChecked, isLoading]);

  // Аварийный таймаут: если на /auth/callback больше 5 секунд - принудительный редирект
  useEffect(() => {
    if (window.location.pathname !== '/auth/callback') {
      return;
    }

    const timeoutId = setTimeout(() => {
      if (window.location.pathname === '/auth/callback' && !hasRedirectedFromCallback.current) {
        hasRedirectedFromCallback.current = true;
        window.location.replace(isAuthenticated ? '/streamer/dashboard' : '/streamer/login?error=timeout');
      }
    }, 5000);

    return () => clearTimeout(timeoutId);
  }, [isAuthenticated]);

  return (
    <ErrorBoundary>
    <BrowserRouter>
      <Toaster position="top-right" />
      <Suspense fallback={<AppLoadingFallback />}>
        <Routes>
          {/* Публичные маршруты */}
          {/* Дефолтная страница при открытии сайта — публичный быстрый розыгрыш. */}
          <Route path="/" element={<PublicGiveawayPage />} />
          <Route path="/quick" element={<PublicGiveawayPage />} />
          {/* Прежний лендинг сохранён здесь. */}
          <Route path="/welcome" element={<PublicPage />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/streamer/login" element={<LoginPage />} />
          <Route path="/winner/:token" element={<WinnerResponsePage />} />
          <Route path="/user/:username" element={<UserProfilePage />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/viewer/callback" element={<ViewerCallback />} />
          <Route path="/viewer/dashboard" element={<ViewerDashboardPage />} />
          <Route path="/user/:username/follows" element={<UserFollowsPage />} />

          {/* Стримерские маршруты (требуют авторизации) - единая страница */}
          <Route
            path="/streamer"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/streamer/dashboard" replace />} />
            <Route path="dashboard" element={<StreamerDashboardPage />} />
            <Route path="winner/:winnerId/subscriptions" element={<WinnerSubscriptionsPage />} />
            <Route path="giveaways" element={<Navigate to="/streamer/dashboard?tab=giveaways" replace />} />
            <Route path="giveaways/:id" element={<Navigate to="/streamer/dashboard?tab=giveaways" replace />} />
            <Route path="winners" element={<Navigate to="/streamer/dashboard?tab=winners" replace />} />
          </Route>

          {/* Редирект старых маршрутов для обратной совместимости */}
          <Route path="/dashboard" element={<Navigate to="/streamer/dashboard" replace />} />
          <Route path="/giveaways" element={<Navigate to="/streamer/giveaways" replace />} />
          <Route path="/giveaways/:id" element={<Navigate to="/streamer/giveaways/:id" replace />} />
          <Route path="/winners" element={<Navigate to="/streamer/winners" replace />} />

          {/* 404 - всё остальное, включая /admin (админка вынесена в отдельный SSH-туннель сервис) */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
