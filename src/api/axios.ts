import axios from 'axios';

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

// Interceptor для обработки ошибок
const DEV_MODE = !import.meta.env.PROD && import.meta.env.VITE_DEV_MODE === 'true';
let hasRedirectedTo401 = false;

// Публичные пути, которые не требуют редиректа при 401
const PUBLIC_PATHS = ['/login', '/streamer/login', '/winner', '/admin', '/auth/callback'];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const currentPath = window.location.pathname;
    // Точное сравнение для '/' или startsWith для остальных
    const isPublicPath = currentPath === '/' || PUBLIC_PATHS.some(path => currentPath.startsWith(path));
    
    if (
      status === 401 && 
      !DEV_MODE && 
      !hasRedirectedTo401 &&
      !isPublicPath // НЕ редиректим с публичных страниц
    ) {
      hasRedirectedTo401 = true;
      // Очищаем storage при 401
      try {
        localStorage.clear();
        sessionStorage.clear();
      } catch (e) {
        console.error('Error clearing storage:', e);
      }
      setTimeout(() => {
        // Используем replace чтобы не добавлять в историю
        window.location.replace('/streamer/login');
      }, 100);
    }
    return Promise.reject(error);
  }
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
