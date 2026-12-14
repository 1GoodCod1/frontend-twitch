import { create } from 'zustand';
import { authApi, type Streamer } from '../api/auth.api';
import { getApiErrorMessage } from './api-error';

interface AuthState {
  user: Streamer | null;
  token: string | null;
  isLoading: boolean;
  isLoggingOut: boolean;
  isAuthenticated: boolean;
  error: string | null;
  sessionChecked: boolean;
}

interface AuthActions {
  fetchMe: () => Promise<void>;
  refreshToken: () => Promise<void>;
  setToken: (token: string) => void;
  setUser: (user: Streamer) => void;
  beginLogout: () => void;
  logout: () => void;
  markSessionChecked: () => void;
  clearError: () => void;
}

const initialState: AuthState = {
  user: null,
  token: null,
  isLoading: false,
  isLoggingOut: false,
  isAuthenticated: false,
  error: null,
  sessionChecked: false,
};

export type AuthStore = AuthState & AuthActions;

export const useAuthStore = create<AuthStore>((set) => ({
  ...initialState,

  fetchMe: async () => {
    set({ isLoading: true, error: null });
    try {
      const user = await authApi.getMe();
      set({
        isLoading: false,
        isLoggingOut: false,
        user,
        isAuthenticated: true,
        sessionChecked: true,
      });
    } catch (error) {
      set({
        isLoading: false,
        isLoggingOut: false,
        user: null,
        error: getApiErrorMessage(error, 'Failed to fetch user'),
        isAuthenticated: false,
        sessionChecked: true,
      });
    }
  },

  refreshToken: async () => {
    try {
      const response = await authApi.refresh();
      set({ user: response.streamer, isAuthenticated: true });
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to refresh token'), { cause: error });
    }
  },

  setToken: (token) => set({ token, isAuthenticated: true }),

  setUser: (user) => set({ user }),

  beginLogout: () =>
    set({
      isLoggingOut: true,
      user: null,
      token: null,
      isAuthenticated: false,
      error: null,
    }),

  logout: () =>
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoggingOut: false,
      sessionChecked: true,
      isLoading: false,
      error: null,
    }),

  markSessionChecked: () => set({ sessionChecked: true, isLoading: false }),

  clearError: () => set({ error: null }),
}));
