import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { winnersApi, Winner } from '../../api/winners.api';

interface WinnersState {
  winners: Winner[];
  currentWinner: Winner | null;
  giveawayWinner: Winner | null; // Победитель конкретного розыгрыша
  isLoading: boolean;
  error: string | null;
}

const initialState: WinnersState = {
  winners: [],
  currentWinner: null,
  giveawayWinner: null,
  isLoading: false,
  error: null,
};

export const fetchWinners = createAsyncThunk(
  'winners/fetchAll',
  async (streamerId: string | undefined = undefined, { rejectWithValue }) => {
    try {
      const winners = await winnersApi.getAll(streamerId);
      return winners;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Failed to fetch winners');
    }
  }
);

export const fetchWinnersByGiveaway = createAsyncThunk('winners/fetchByGiveaway', async (giveawayId: string, { rejectWithValue }) => {
  try {
    const winner = await winnersApi.getByGiveaway(giveawayId);
    return winner; // Winner | null
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to fetch winner');
  }
});

export const fetchWinner = createAsyncThunk('winners/fetchOne', async (id: string, { rejectWithValue }) => {
  try {
    const winner = await winnersApi.getById(id);
    return winner;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to fetch winner');
  }
});

export const rerollWinner = createAsyncThunk('winners/reroll', async (id: string, { rejectWithValue }) => {
  try {
    const winner = await winnersApi.reroll(id);
    return winner;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to reroll winner');
  }
});

export const blockWinner = createAsyncThunk('winners/block', async (id: string, { rejectWithValue }) => {
  try {
    const winner = await winnersApi.block(id);
    return winner;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to block winner');
  }
});

const winnersSlice = createSlice({
  name: 'winners',
  initialState,
  reducers: {
    setCurrentWinner: (state, action: PayloadAction<Winner | null>) => {
      state.currentWinner = action.payload;
    },
    setGiveawayWinner: (state, action: PayloadAction<Winner | null>) => {
      state.giveawayWinner = action.payload;
    },
    updateWinnerInList: (state, action: PayloadAction<Winner>) => {
      const index = state.winners.findIndex((w) => w.id === action.payload.id);
      if (index !== -1) {
        state.winners[index] = action.payload;
      }
      if (state.currentWinner?.id === action.payload.id) {
        state.currentWinner = action.payload;
      }
    },
    clearError: (state) => {
      state.error = null;
    },
    /** Полный сброс состояния (при logout) */
    resetWinners: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWinners.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchWinners.fulfilled, (state, action) => {
        state.isLoading = false;
        state.winners = action.payload;
        // Обновить открытого победителя в модалке, чтобы «Ответ победителя» подтягивался без перезагрузки
        const currentId = state.giveawayWinner?.id;
        if (currentId) {
          const updated = action.payload.find((w: Winner) => w.id === currentId);
          if (updated && (state.giveawayWinner?.responseMessage !== updated.responseMessage || state.giveawayWinner?.respondedAt !== updated.respondedAt)) {
            state.giveawayWinner = updated;
          }
        }
      })
      .addCase(fetchWinners.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchWinnersByGiveaway.fulfilled, (state, action) => {
        state.giveawayWinner = action.payload;
        // Если есть победитель, обновляем список
        if (action.payload) {
          const index = state.winners.findIndex((w) => w.id === action.payload!.id);
          if (index !== -1) {
            state.winners[index] = action.payload;
          } else {
            state.winners.push(action.payload);
          }
        }
      })
      .addCase(fetchWinner.fulfilled, (state, action) => {
        state.currentWinner = action.payload;
        if (state.giveawayWinner?.id === action.payload.id) {
          const prev = state.giveawayWinner;
          const next = action.payload;
          // Обновляем giveawayWinner только если изменился ответ — меньше ре-рендеров модалки и чата
          const responseChanged =
            (prev?.responseMessage !== next.responseMessage) || (prev?.respondedAt !== next.respondedAt);
          if (responseChanged) {
            state.giveawayWinner = action.payload;
          }
        }
      })
      .addCase(rerollWinner.fulfilled, (state, action) => {
        if (action.payload) {
          const index = state.winners.findIndex((w) => w.id === action.payload!.id);
          if (index !== -1) {
            state.winners[index] = action.payload;
          } else {
            state.winners.unshift(action.payload);
          }
          state.giveawayWinner = action.payload;
          state.currentWinner = action.payload;
        }
      })
      .addCase(blockWinner.fulfilled, (state, action) => {
        const index = state.winners.findIndex((w) => w.id === action.payload.id);
        if (index !== -1) {
          state.winners[index] = action.payload;
        }
        if (state.currentWinner?.id === action.payload.id) {
          state.currentWinner = action.payload;
        }
      });
  },
});

export const { setCurrentWinner, setGiveawayWinner, updateWinnerInList, clearError, resetWinners } = winnersSlice.actions;
export default winnersSlice.reducer;
