import { create } from 'zustand';
import { winnersApi, WinnerStatus, type Winner } from '../api/winners.api';
import { getApiErrorMessage } from './api-error';

const initialState = {
  winners: [] as Winner[],
  currentWinner: null as Winner | null,
  giveawayWinner: null as Winner | null,
  isLoading: false,
  error: null as string | null,
};

type WinnersState = typeof initialState;

interface WinnersActions {
  fetchWinners: (streamerId?: string) => Promise<void>;
  fetchWinnersByGiveaway: (giveawayId: string) => Promise<Winner | null>;
  fetchWinner: (id: string) => Promise<void>;
  rerollWinner: (
    id: string,
    reason: NonNullable<Winner['rerollReason']>,
    opts?: { pick?: boolean },
  ) => Promise<Winner | null>;
  blockWinner: (id: string) => Promise<Winner>;
  setCurrentWinner: (w: Winner | null) => void;
  setGiveawayWinner: (w: Winner | null) => void;
  updateWinnerInList: (w: Winner) => void;
  clearError: () => void;
  reset: () => void;
}

export type WinnersStore = WinnersState & WinnersActions;

export const useWinnersStore = create<WinnersStore>((set) => ({
  ...initialState,

  reset: () => set(initialState),

  setCurrentWinner: (currentWinner) => set({ currentWinner }),

  setGiveawayWinner: (giveawayWinner) => set({ giveawayWinner }),

  updateWinnerInList: (payload) =>
    set((state) => {
      const index = state.winners.findIndex((w) => w.id === payload.id);
      const winners =
        index !== -1
          ? state.winners.map((w, i) => (i === index ? payload : w))
          : state.winners;
      const currentWinner =
        state.currentWinner?.id === payload.id ? payload : state.currentWinner;
      return { winners, currentWinner };
    }),

  clearError: () => set({ error: null }),

  fetchWinners: async (streamerId?: string) => {
    set({ isLoading: true, error: null });
    try {
      const winners = await winnersApi.getAll(streamerId);
      set((state) => {
        let giveawayWinner = state.giveawayWinner;
        const currentId = giveawayWinner?.id;
        if (currentId) {
          const updated = winners.find((w: Winner) => w.id === currentId);
          if (updated) {
            giveawayWinner = updated;
          }
        }
        return { isLoading: false, winners, giveawayWinner };
      });
    } catch (error) {
      set({
        isLoading: false,
        error: getApiErrorMessage(error, 'Failed to fetch winners'),
      });
    }
  },

  fetchWinnersByGiveaway: async (giveawayId: string) => {
    const winner = await winnersApi.getByGiveaway(giveawayId);
    set((state) => {
      if (!winner) {
        if (state.giveawayWinner?.giveawayId === giveawayId) {
          return { giveawayWinner: null as Winner | null };
        }
        return {};
      }

      const index = state.winners.findIndex((w) => w.id === winner.id);
      const winners =
        index !== -1
          ? state.winners.map((w, i) => (i === index ? winner : w))
          : [...state.winners, winner];

      let nextGw = state.giveawayWinner;
      const gw = state.giveawayWinner;
      if (gw && (gw.id === winner.id || gw.giveawayId === giveawayId)) {
        nextGw = winner;
      }

      return nextGw !== state.giveawayWinner ? { winners, giveawayWinner: nextGw } : { winners };
    });
    return winner;
  },

  fetchWinner: async (id: string) => {
    const winner = await winnersApi.getById(id);
    set((state) => {
      const next: Partial<WinnersState> = { currentWinner: winner };
      if (state.giveawayWinner?.id === winner.id) {
        next.giveawayWinner = winner;
      }
      const index = state.winners.findIndex((w) => w.id === winner.id);
      if (index !== -1) {
        next.winners = state.winners.map((w, i) => (i === index ? winner : w));
      }
      return next as WinnersState;
    });
  },

  rerollWinner: async (id: string, reason: NonNullable<Winner['rerollReason']>, opts?: { pick?: boolean }) => {
    try {
      const winner = await winnersApi.reroll(id, reason, opts);
      set((state) => {
        const marked = state.winners.map((row) =>
          row.id === id
            ? { ...row, status: WinnerStatus.REROLLED, rerollReason: reason, rerolledAt: new Date().toISOString() }
            : row,
        );
        const winners = !winner
          ? marked
          : marked.some((row) => row.id === winner.id)
            ? marked.map((row) => (row.id === winner.id ? winner : row))
            : [winner, ...marked];
        return {
          winners,
          giveawayWinner: winner ?? state.giveawayWinner,
          currentWinner: winner ?? state.currentWinner,
        };
      });
      return winner;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to reroll winner'), { cause: error });
    }
  },

  blockWinner: async (id: string) => {
    try {
      const winner = await winnersApi.block(id);
      set((state) => {
        const index = state.winners.findIndex((w) => w.id === winner.id);
        const winners =
          index !== -1
            ? state.winners.map((w, i) => (i === index ? winner : w))
            : state.winners;
        const currentWinner =
          state.currentWinner?.id === winner.id ? winner : state.currentWinner;
        return { winners, currentWinner };
      });
      return winner;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Failed to block winner'), { cause: error });
    }
  },
}));
