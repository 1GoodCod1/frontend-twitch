import { lazy, Suspense, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from './store/authStore';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import Layout from './components/Layout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ThemeCustomizerModal } from './components/ThemeCustomizer';
import { ASK_TRADE_AFTER_LOGIN, TradeUrlAfterLogin } from './components/viewer/TradeUrlAfterLogin';

const WelcomePage = lazy(() => import('./pages/WelcomePage'));
const PublicGiveawayPage = lazy(() => import('./pages/PublicGiveawayPage'));
const AuctionPage = lazy(() => import('./pages/AuctionPage'));
const UserProfilePage = lazy(() => import('./pages/UserProfilePage'));
const StreamerDashboardPage = lazy(() => import('./pages/StreamerDashboardPage'));
const WinnerResponsePage = lazy(() => import('./pages/WinnerResponsePage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const ViewerDashboardPage = lazy(() => import('./pages/ViewerDashboardPage'));
const UserWinHistoryPage = lazy(() => import('./pages/UserWinHistoryPage'));
const DepositStatsPage = lazy(() => import('./pages/DepositStatsPage'));
const StreamerWinnersPage = lazy(() => import('./pages/StreamerWinnersPage'));
const StreamerBlocklistPage = lazy(() => import('./pages/StreamerBlocklistPage'));
const StreamerBotPage = lazy(() => import('./pages/StreamerBotPage'));
const StreamerCommandsPage = lazy(() => import('./pages/StreamerCommandsPage'));
const StreamerHomePage = lazy(() => import('./pages/StreamerHomePage'));
const StreamerAirdropPage = lazy(() => import('./pages/StreamerAirdropPage'));
const StreamerAdminPage = lazy(() => import('./pages/StreamerAdminPage'));
const FairnessPage = lazy(() => import('./pages/FairnessPage'));
const FairnessIndexPage = lazy(() => import('./pages/FairnessIndexPage'));
const FairnessHowPage = lazy(() => import('./pages/FairnessHowPage'));
const StreamerPublicPage = lazy(() => import('./pages/StreamerPublicPage'));
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'));
const SkinDropPage = lazy(() => import('./pages/SkinDropPage'));
const StreamerSkinDropsPage = lazy(() => import('./pages/StreamerSkinDropsPage'));

function UserFollowsLegacyRedirect() {
  const { username } = useParams<{ username: string }>();
  if (!username) return <Navigate to="/" replace />;
  return <Navigate to={`/user/${username}#channels`} replace />;
}

function AuthCallback() {
  const { t } = useTranslation();
  return (
    <div className="vl flex min-h-screen items-center justify-center">
      <div className="text-center">
        <div className="mx-auto mb-5 h-12 w-12 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
        <p className="font-num text-[11px] uppercase tracking-[0.16em] text-shade">{t('app.redirecting')}</p>
      </div>
    </div>
  );
}

function DocumentTitle() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    const streamerName = user?.displayName || user?.twitchChannelName || user?.twitchUsername || '';
    document.title = documentTitleFor(pathname, streamerName, t);
  }, [pathname, t, user]);

  return null;
}

function documentTitleFor(pathname: string, streamerName: string, t: (key: string) => string): string {
  const brand = '1MP Studio';
  if (pathname === '/streamer/dashboard' || pathname === '/dashboard') {
    return streamerName ? `${streamerName} — ${brand}` : brand;
  }
  if (pathname === '/streamer/giveaways') return `${t('depositStats.giveawaysNav')} — ${brand}`;
  if (pathname === '/streamer/commands') return `${t('botCommands.title')} — ${brand}`;
  if (pathname === '/streamer/deposits') return `${t('depositStats.title')} — ${brand}`;
  if (pathname === '/streamer/airdrop') return `Аирдроп — ${brand}`;
  if (pathname === '/streamer/admin' || pathname === '/admin') return `Админка — ${brand}`;
  if (pathname === '/streamer/winners' || pathname === '/winners') return `${t('winnersHistory.title')} — ${brand}`;
  if (pathname === '/streamer/blocklist' || pathname === '/blocklist') return `${t('blockedUsers.title')} — ${brand}`;
  if (pathname === '/' || pathname === '/search' || pathname === '/welcome' || pathname === '/stats') {
    return brand;
  }
  if (pathname === '/draw' || pathname === '/quick') return `${t('publicGiveaway.title')} — ${brand}`;
  if (pathname === '/auction') return `${t('auction.navAuction')} — ${brand}`;
  if (pathname === '/privacy') return `${t('privacy.title')} — ${brand}`;
  if (pathname === '/terms') return `${t('terms.title')} — ${brand}`;
  if (pathname === '/login' || pathname === '/streamer/login') return `${t('login.title')} — ${brand}`;
  if (pathname.startsWith('/winner/')) return `${t('winnerResponse.title')} — ${brand}`;
  if (/^\/user\/[^/]+\/history\/?$/.test(pathname)) return `${t('viewerDashboard.winHistory')} — ${brand}`;
  const profile = pathname.match(/^\/user\/([^/]+)\/?$/);
  if (profile) return `${decodeURIComponent(profile[1])} — ${brand}`;
  if (pathname === '/viewer/dashboard') return `${t('viewerDashboard.title')} — ${brand}`;
  if (pathname === '/fairness') return `Проверка честности — ${brand}`;
  if (pathname.startsWith('/fairness/')) return `Честность розыгрыша — ${brand}`;
  if (pathname === '/auth/callback' || pathname === '/viewer/callback') return `${t('app.redirecting')} — ${brand}`;
  return `${t('notFound.title')} — ${brand}`;
}

function AppLoadingFallback() {
  const { t } = useTranslation();
  return (
    <div className="vl flex min-h-screen items-center justify-center">
      <p className="font-num text-[11px] uppercase tracking-[0.16em] text-shade">{t('app.loading')}</p>
    </div>
  );
}

// Viewer OAuth callback: кука уже установлена бэкендом → идём на дашборд
function ViewerCallback() {
  useEffect(() => {
    // Вход со страницы раздачи — возвращаем туда же
    let back = '/viewer/dashboard';
    try {
      // Сразу после входа спросим трейд-ссылку, если её нет
      sessionStorage.setItem(ASK_TRADE_AFTER_LOGIN, '1');
      const saved = sessionStorage.getItem('viewerReturnTo');
      sessionStorage.removeItem('viewerReturnTo');
      if (saved && saved.startsWith('/') && !saved.startsWith('//')) back = saved;
    } catch {
      /* ignore */
    }
    window.location.replace(back);
  }, []);
  return (
    <div className="vl flex min-h-screen items-center justify-center">
      <div className="h-12 w-12 animate-spin rounded-full border-2 border-mist/10 border-t-peach" />
    </div>
  );
}

function App() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoggingOut = useAuthStore((s) => s.isLoggingOut);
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

  // Защита от доступа к защищённым страницам после logout и через bfcache (кнопка "Назад" в браузере)
  useEffect(() => {
    const path = window.location.pathname;
    const isProtectedPath = path.startsWith('/streamer') && path !== '/streamer/login';

    if (!isLoggingOut && !isAuthenticated && sessionChecked && isProtectedPath) {
      window.location.replace('/streamer/login');
    }
  }, [isAuthenticated, isLoggingOut, sessionChecked]);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      const path = window.location.pathname;
      const isProtectedPath = path.startsWith('/streamer') && path !== '/streamer/login';
      if (event.persisted && isProtectedPath) {
        useAuthStore.getState().beginLogout();
        void fetchMe();
      }
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [fetchMe]);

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
      <DocumentTitle />
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: 'var(--color-elevated)',
            color: 'var(--color-ink)',
            border: '1px solid var(--color-line)',
          },
        }}
      />
      <ThemeCustomizerModal />
      <TradeUrlAfterLogin />
      <Suspense fallback={<AppLoadingFallback />}>
        <Routes>
          {/* Главная — поиск и быстрый доступ к отбору и панели */}
          <Route path="/" element={<WelcomePage />} />
          <Route path="/draw" element={<PublicGiveawayPage />} />
          <Route path="/auction" element={<AuctionPage />} />
          <Route path="/search" element={<Navigate to="/" replace />} />

          {/* Старые адреса ведут на новые, чтобы сохранённые ссылки не ломались. */}
          <Route path="/welcome" element={<Navigate to="/" replace />} />
          <Route path="/quick" element={<Navigate to="/draw" replace />} />
          <Route path="/stats" element={<Navigate to="/" replace />} />
          <Route path="/privacy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/streamer/login" element={<LoginPage />} />
          <Route path="/winner/:token" element={<WinnerResponsePage />} />
          <Route path="/user/:username" element={<UserProfilePage />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/viewer/callback" element={<ViewerCallback />} />
          <Route path="/viewer/dashboard" element={<ViewerDashboardPage />} />
          <Route path="/drop/:slug" element={<SkinDropPage />} />
          <Route path="/fairness" element={<FairnessIndexPage />} />
          <Route path="/fairness/how" element={<FairnessHowPage />} />
          <Route path="/c/:login" element={<StreamerPublicPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/fairness/:giveawayId" element={<FairnessPage />} />
          <Route path="/user/:username/follows" element={<UserFollowsLegacyRedirect />} />
          <Route path="/user/:username/history" element={<UserWinHistoryPage />} />
          <Route
            path="/streamer"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/streamer/dashboard" replace />} />
            <Route path="dashboard" element={<StreamerHomePage />} />
            <Route path="airdrop" element={<StreamerAirdropPage />} />
            <Route path="skin-drops" element={<StreamerSkinDropsPage />} />
            <Route path="admin" element={<StreamerAdminPage />} />
            <Route path="bot" element={<StreamerBotPage />} />
            <Route path="commands" element={<StreamerCommandsPage />} />
            <Route path="deposits" element={<DepositStatsPage />} />
            <Route path="winners" element={<StreamerWinnersPage />} />
            <Route path="blocklist" element={<StreamerBlocklistPage />} />
            <Route path="giveaways" element={<StreamerDashboardPage />} />
            <Route path="giveaways/:id" element={<Navigate to="/streamer/giveaways" replace />} />
          </Route>

          <Route path="/dashboard" element={<Navigate to="/streamer/dashboard" replace />} />
          <Route path="/giveaways" element={<Navigate to="/streamer/giveaways" replace />} />
          <Route path="/giveaways/:id" element={<Navigate to="/streamer/giveaways/:id" replace />} />
          <Route path="/winners" element={<Navigate to="/streamer/winners" replace />} />
          <Route path="/blocklist" element={<Navigate to="/streamer/blocklist" replace />} />
          <Route path="/admin" element={<Navigate to="/streamer/admin" replace />} />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
