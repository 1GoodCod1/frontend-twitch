import { AuthProvider } from 'react-admin';
import { api } from '../api/axios';

/**
 * Auth provider для React-Admin
 * Использует существующую систему аутентификации через JWT cookies
 */
export const adminAuthProvider: AuthProvider = {
  // Проверка авторизации при загрузке
  checkAuth: async () => {
    try {
      const response = await api.get('/auth/me');
      const userRole = response.data?.role;
      // Авторизован, но не админ — редирект в кабинет стримера, не на логин
      if (userRole !== 'ADMIN') {
        window.location.replace('/streamer/dashboard');
        return Promise.reject({ message: 'Access denied: admin role required', redirectToDashboard: true });
      }

      return Promise.resolve();
    } catch (_error) {
      // Не авторизован вообще — тогда редирект на страницу входа
      return Promise.reject({ message: 'Not authenticated' });
    }
  },

  // Вход (перенаправление на страницу входа стримера)
  login: async () => {
    // Перенаправляем на основную страницу входа
    window.location.href = '/streamer/login';
    return Promise.resolve();
  },

  // Выход
  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch (_error) {
      // Игнорируем ошибки logout
    }
    
    window.location.href = '/login';
    return Promise.resolve();
  },

  // Проверка ошибок (например, 401)
  checkError: async (error) => {
    const status = error.status || error.response?.status;
    
    if (status === 401 || status === 403) {
      return Promise.reject({ message: 'Unauthorized' });
    }
    
    return Promise.resolve();
  },

  // Получение прав доступа
  getPermissions: async () => {
    try {
      const response = await api.get('/auth/me');
      return Promise.resolve(response.data?.role);
    } catch (_error) {
      return Promise.reject();
    }
  },

  // Получение идентификатора пользователя
  getIdentity: async () => {
    try {
      const response = await api.get('/auth/me');
      const user = response.data;
      
      return Promise.resolve({
        id: user.id,
        fullName: user.twitchUsername || user.twitchChannelName,
        avatar: user.twitchAvatar,
      });
    } catch (_error) {
      return Promise.reject();
    }
  },
};
