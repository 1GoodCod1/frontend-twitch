import { create } from 'zustand';
import { viewerAuthApi, type ViewerProfile } from '../api/viewerAuth.api';

interface ViewerAuthState {
  viewer: ViewerProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  sessionChecked: boolean;
}

interface ViewerAuthActions {
  fetchMe: () => Promise<void>;
  logout: () => Promise<void>;
  markSessionChecked: () => void;
}

export type ViewerAuthStore = ViewerAuthState & ViewerAuthActions;

export const useViewerAuthStore = create<ViewerAuthStore>((set) => ({
  viewer: null,
  isAuthenticated: false,
  isLoading: false,
  sessionChecked: false,

  fetchMe: async () => {
    set({ isLoading: true });
    try {
      const viewer = await viewerAuthApi.getMe();
      set({ viewer, isAuthenticated: true, isLoading: false, sessionChecked: true });
    } catch {
      set({ viewer: null, isAuthenticated: false, isLoading: false, sessionChecked: true });
    }
  },

  logout: async () => {
    try {
      await viewerAuthApi.logout();
    } catch {
      // ignore
    }
    set({ viewer: null, isAuthenticated: false, sessionChecked: false });
  },

  markSessionChecked: () => set({ sessionChecked: true, isLoading: false }),
}));
