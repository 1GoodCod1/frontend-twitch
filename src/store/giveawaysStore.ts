import { create } from 'zustand';
import {
  giveawaysApi,
  type Giveaway,
  type CreateGiveawayDto,
  type UpdateGiveawayDto,
} from '../api/giveaways.api';
import { getApiErrorMessage } from './api-error';
import i18n from '../i18n';

function replaceGiveawayInList(giveaways: Giveaway[], payload: Giveaway): Giveaway[] {
  const index = giveaways.findIndex((g) => g.id === payload.id);
  if (index === -1) return giveaways;
  const next = [...giveaways];
  next[index] = payload;
  return next;
}

const initialState = {
  giveaways: [] as Giveaway[],
  currentGiveaway: null as Giveaway | null,
  isLoading: false,
  error: null as string | null,
  lastFetchedAt: null as number | null,
};

type GiveawaysState = typeof initialState;

interface GiveawaysActions {
  fetchGiveaways: () => Promise<void>;
  fetchGiveaway: (id: string) => Promise<void>;
  createGiveaway: (data: CreateGiveawayDto) => Promise<Giveaway>;
  updateGiveaway: (args: { id: string; data: UpdateGiveawayDto }) => Promise<Giveaway>;
  startGiveaway: (id: string) => Promise<Giveaway>;
  endGiveaway: (id: string) => Promise<Giveaway>;
  selectWinnerGiveaway: (id: string) => Promise<Giveaway>;
  cancelGiveaway: (id: string) => Promise<Giveaway>;
  restartGiveaway: (id: string) => Promise<Giveaway>;
  extendGiveaway: (args: { id: string; additionalMinutes: number }) => Promise<Giveaway>;
  deleteGiveaway: (id: string) => Promise<string>;
  setCurrentGiveaway: (g: Giveaway | null) => void;
  updateGiveawayInList: (g: Giveaway) => void;
  clearError: () => void;
  reset: () => void;
}

export type GiveawaysStore = GiveawaysState & GiveawaysActions;

export const useGiveawaysStore = create<GiveawaysStore>((set) => ({
  ...initialState,

  reset: () => set(initialState),

  setCurrentGiveaway: (currentGiveaway) => set({ currentGiveaway }),

  updateGiveawayInList: (payload) =>
    set((state) => ({
      giveaways: replaceGiveawayInList(state.giveaways, payload),
      currentGiveaway:
        state.currentGiveaway?.id === payload.id ? payload : state.currentGiveaway,
    })),

  clearError: () => set({ error: null }),

  fetchGiveaways: async () => {
    set({ isLoading: true, error: null });
    try {
      const giveaways = await giveawaysApi.getAll();
      set({ isLoading: false, giveaways, lastFetchedAt: Date.now() });
    } catch (error) {
      set({
        isLoading: false,
        error: getApiErrorMessage(error, 'Failed to fetch giveaways'),
      });
    }
  },

  fetchGiveaway: async (id: string) => {
    const giveaway = await giveawaysApi.getById(id);
    set((state) => {
      const index = state.giveaways.findIndex((g) => g.id === giveaway.id);
      const giveaways =
        index !== -1
          ? state.giveaways.map((g, i) => (i === index ? giveaway : g))
          : state.giveaways;
      return { currentGiveaway: giveaway, giveaways };
    });
  },

  createGiveaway: async (data: CreateGiveawayDto) => {
    try {
      const giveaway = await giveawaysApi.create(data);
      set((state) => ({ giveaways: [...state.giveaways, giveaway] }));
      return giveaway;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to create giveaway'), { cause: error });
    }
  },

  updateGiveaway: async ({ id, data }) => {
    try {
      const giveaway = await giveawaysApi.update(id, data);
      set((state) => ({
        giveaways: replaceGiveawayInList(state.giveaways, giveaway),
        currentGiveaway:
          state.currentGiveaway?.id === giveaway.id ? giveaway : state.currentGiveaway,
      }));
      return giveaway;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to update giveaway'), { cause: error });
    }
  },

  startGiveaway: async (id: string) => {
    try {
      const giveaway = await giveawaysApi.start(id);
      set((state) => ({
        giveaways: replaceGiveawayInList(state.giveaways, giveaway),
        currentGiveaway:
          state.currentGiveaway?.id === giveaway.id ? giveaway : state.currentGiveaway,
      }));
      return giveaway;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to start giveaway'), { cause: error });
    }
  },

  endGiveaway: async (id: string) => {
    try {
      const giveaway = await giveawaysApi.end(id);
      set((state) => ({
        giveaways: replaceGiveawayInList(state.giveaways, giveaway),
        currentGiveaway:
          state.currentGiveaway?.id === giveaway.id ? giveaway : state.currentGiveaway,
      }));
      return giveaway;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to end giveaway'), { cause: error });
    }
  },

  selectWinnerGiveaway: async (id: string) => {
    try {
      const giveaway = await giveawaysApi.selectWinner(id);
      set((state) => ({
        giveaways: replaceGiveawayInList(state.giveaways, giveaway),
        currentGiveaway:
          state.currentGiveaway?.id === giveaway.id ? giveaway : state.currentGiveaway,
      }));
      return giveaway;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to select winner'), { cause: error });
    }
  },

  cancelGiveaway: async (id: string) => {
    try {
      const giveaway = await giveawaysApi.cancel(id);
      set((state) => ({
        giveaways: replaceGiveawayInList(state.giveaways, giveaway),
        currentGiveaway:
          state.currentGiveaway?.id === giveaway.id ? giveaway : state.currentGiveaway,
      }));
      return giveaway;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to cancel giveaway'), { cause: error });
    }
  },

  restartGiveaway: async (id: string) => {
    try {
      const giveaway = await giveawaysApi.restart(id);
      set((state) => ({
        giveaways: replaceGiveawayInList(state.giveaways, giveaway),
        currentGiveaway:
          state.currentGiveaway?.id === giveaway.id ? giveaway : state.currentGiveaway,
      }));
      return giveaway;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to restart giveaway'), { cause: error });
    }
  },

  extendGiveaway: async ({ id, additionalMinutes }) => {
    try {
      const giveaway = await giveawaysApi.extend(id, additionalMinutes);
      set((state) => ({
        giveaways: replaceGiveawayInList(state.giveaways, giveaway),
        currentGiveaway:
          state.currentGiveaway?.id === giveaway.id ? giveaway : state.currentGiveaway,
      }));
      return giveaway;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, i18n.t('giveawaysStore.extendError')), { cause: error });
    }
  },

  deleteGiveaway: async (id: string) => {
    try {
      await giveawaysApi.delete(id);
      set((state) => ({
        giveaways: state.giveaways.filter((g) => g.id !== id),
        currentGiveaway: state.currentGiveaway?.id === id ? null : state.currentGiveaway,
      }));
      return id;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to delete giveaway'), { cause: error });
    }
  },
}));
