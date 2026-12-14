import axios, { AxiosError, AxiosRequestConfig } from 'axios';

// В dev mode используем Vite proxy (пустой baseURL)
// В production используем полный URL
export const API_BASE_URL = import.meta.env.VITE_API_URL || '';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Токен передаётся через httpOnly cookie (streamer_session), withCredentials: true уже задан при создании api

const DEV_MODE = !import.meta.env.PROD && import.meta.env.VITE_DEV_MODE === 'true';
let hasRedirectedTo401 = false;

// Публичные пути, которые не требуют редиректа при 401
const PUBLIC_PATHS = [
  '/login',
  '/streamer/login',
  '/winner',
  '/admin',
  '/auth/callback',
  '/auction',
  '/draw',
  '/terms',
  '/privacy',
  '/user',
  '/viewer',
  '/fairness',
  '/drop',
  '/search',
  '/stats',
  '/welcome',
  '/c/',
];

const REFRESH_URL = '/auth/refresh';
const SKIP_REFRESH_URLS = [REFRESH_URL, '/auth/logout', '/auth/twitch', '/auth/viewer', '/public/'];

type RetriableConfig = AxiosRequestConfig & { _retried?: boolean };
function isRouteWithoutStreamerRecovery(pathname: string): boolean {
  return (
    pathname.startsWith('/auction') ||
    pathname.startsWith('/viewer') ||
    pathname.startsWith('/user/') ||
    pathname === '/' ||
    pathname.startsWith('/draw') ||
    pathname.startsWith('/search') ||
    pathname.startsWith('/quick') ||
    pathname.startsWith('/welcome') ||
    pathname.startsWith('/stats') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/terms') ||
    pathname.startsWith('/winner') ||
    pathname.startsWith('/fairness') ||
    pathname.startsWith('/c/') ||
    pathname.startsWith('/drop') ||
    pathname.startsWith('/leaderboard')
  );
}
let refreshPromise: Promise<void> | null = null;

function shouldSkipRefresh(url: string | undefined): boolean {
  if (!url) return true;
  return SKIP_REFRESH_URLS.some((p) => url.includes(p));
}

async function performRefresh(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = api
      .post(REFRESH_URL)
      .then(() => {
        // ok
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

const AUTH_STORAGE_KEYS = ['auth-storage', 'auth-token', 'token', 'user'];

function redirectToLogin(): void {
  if (hasRedirectedTo401) return;
  hasRedirectedTo401 = true;
  try {
    AUTH_STORAGE_KEYS.forEach((k) => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    });
  } catch (e) {
    console.error('Error clearing auth storage:', e);
  }
  setTimeout(() => {
    window.location.replace('/streamer/login');
  }, 100);
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status;
    const originalConfig = error.config as RetriableConfig | undefined;
    const currentPath = window.location.pathname;
    const isPublicPath =
      currentPath === '/' || PUBLIC_PATHS.some((path) => currentPath.startsWith(path));

    if (status !== 401 || DEV_MODE || !originalConfig) {
      return Promise.reject(error);
    }

    const silentRoute = isRouteWithoutStreamerRecovery(currentPath);

    // Не пытаемся рефрешить сам refresh или отказывающие эндпоинты
    if (originalConfig._retried || shouldSkipRefresh(originalConfig.url)) {
      if (!isPublicPath && !silentRoute) redirectToLogin();
      return Promise.reject(error);
    }

    try {
      await performRefresh();
    } catch (refreshError) {
      if (!isPublicPath && !silentRoute) redirectToLogin();
      return Promise.reject(refreshError);
    }

    originalConfig._retried = true;
    return api.request(originalConfig);
  },
);

// Сбрасываем флаг при успешных запросах (например, после logout и нового входа)
api.interceptors.request.use((config) => {
  const currentPath = window.location.pathname;

  if (hasRedirectedTo401 && currentPath.startsWith('/streamer/login')) {
    hasRedirectedTo401 = false;
  }

  return config;
});

// Экспорт функции для ручного сброса флага (для logout)
export const resetRedirectFlag = () => {
  hasRedirectedTo401 = false;
};
