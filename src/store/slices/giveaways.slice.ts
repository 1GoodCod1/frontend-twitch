import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { giveawaysApi, Giveaway, CreateGiveawayDto, UpdateGiveawayDto } from '../../api/giveaways.api';

// const GIVEAWAYS_CACHE_TTL_MS = 60_000; // 1 min — stale-while-revalidate for dashboard (unused)

interface GiveawaysState {
  giveaways: Giveaway[];
  currentGiveaway: Giveaway | null;
  isLoading: boolean;
  error: string | null;
  lastFetchedAt: number | null;
}

const initialState: GiveawaysState = {
  giveaways: [],
  currentGiveaway: null,
  isLoading: false,
  error: null,
  lastFetchedAt: null,
};

export const fetchGiveaways = createAsyncThunk('giveaways/fetchAll', async (_, { rejectWithValue }) => {
  try {
    const giveaways = await giveawaysApi.getAll();
    return giveaways;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to fetch giveaways');
  }
});

export const fetchGiveaway = createAsyncThunk('giveaways/fetchOne', async (id: string, { rejectWithValue }) => {
  try {
    const giveaway = await giveawaysApi.getById(id);
    return giveaway;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to fetch giveaway');
  }
});

export const createGiveaway = createAsyncThunk('giveaways/create', async (data: CreateGiveawayDto, { rejectWithValue }) => {
  try {
    const giveaway = await giveawaysApi.create(data);
    return giveaway;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to create giveaway');
  }
});

export const updateGiveaway = createAsyncThunk('giveaways/update', async ({ id, data }: { id: string; data: UpdateGiveawayDto }, { rejectWithValue }) => {
  try {
    const giveaway = await giveawaysApi.update(id, data);
    return giveaway;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to update giveaway');
  }
});

export const startGiveaway = createAsyncThunk('giveaways/start', async (id: string, { rejectWithValue }) => {
  try {
    const giveaway = await giveawaysApi.start(id);
    return giveaway;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to start giveaway');
  }
});

export const endGiveaway = createAsyncThunk('giveaways/end', async (id: string, { rejectWithValue }) => {
  try {
    const giveaway = await giveawaysApi.end(id);
    return giveaway;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to end giveaway');
  }
});

export const selectWinnerGiveaway = createAsyncThunk('giveaways/selectWinner', async (id: string, { rejectWithValue }) => {
  try {
    const giveaway = await giveawaysApi.selectWinner(id);
    return giveaway;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to select winner');
  }
});

export const cancelGiveaway = createAsyncThunk('giveaways/cancel', async (id: string, { rejectWithValue }) => {
  try {
    const giveaway = await giveawaysApi.cancel(id);
    return giveaway;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to cancel giveaway');
  }
});

export const restartGiveaway = createAsyncThunk('giveaways/restart', async (id: string, { rejectWithValue }) => {
  try {
    const giveaway = await giveawaysApi.restart(id);
    return giveaway;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to restart giveaway');
  }
});

export const extendGiveaway = createAsyncThunk(
  'giveaways/extend',
  async ({ id, additionalMinutes }: { id: string; additionalMinutes: number }, { rejectWithValue }) => {
    try {
      const giveaway = await giveawaysApi.extend(id, additionalMinutes);
      return giveaway;
    } catch (error: any) {
      return rejectWithValue(error.response?.data?.message || 'Ошибка продления розыгрыша');
    }
  },
);

export const deleteGiveaway = createAsyncThunk('giveaways/delete', async (id: string, { rejectWithValue }) => {
  try {
    await giveawaysApi.delete(id);
    return id;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to delete giveaway');
  }
});

const giveawaysSlice = createSlice({
  name: 'giveaways',
  initialState,
  reducers: {
    setCurrentGiveaway: (state, action: PayloadAction<Giveaway | null>) => {
      state.currentGiveaway = action.payload;
    },
    updateGiveawayInList: (state, action: PayloadAction<Giveaway>) => {
      const index = state.giveaways.findIndex((g) => g.id === action.payload.id);
      if (index !== -1) {
        state.giveaways[index] = action.payload;
      }
      if (state.currentGiveaway?.id === action.payload.id) {
        state.currentGiveaway = action.payload;
      }
    },
    clearError: (state) => {
      state.error = null;
    },
    /** Полный сброс состояния (при logout) */
    resetGiveaways: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchGiveaways.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchGiveaways.fulfilled, (state, action) => {
        state.isLoading = false;
        state.giveaways = action.payload;
        state.lastFetchedAt = Date.now();
      })
      .addCase(fetchGiveaways.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchGiveaway.fulfilled, (state, action) => {
        state.currentGiveaway = action.payload;
        const index = state.giveaways.findIndex((g) => g.id === action.payload.id);
        if (index !== -1) {
          state.giveaways[index] = action.payload;
        }
      })
      .addCase(createGiveaway.fulfilled, (state, action) => {
        state.giveaways.push(action.payload);
      })
      .addCase(updateGiveaway.fulfilled, (state, action) => {
        const index = state.giveaways.findIndex((g) => g.id === action.payload.id);
        if (index !== -1) {
          state.giveaways[index] = action.payload;
        }
        if (state.currentGiveaway?.id === action.payload.id) {
          state.currentGiveaway = action.payload;
        }
      })
      .addCase(startGiveaway.fulfilled, (state, action) => {
        const index = state.giveaways.findIndex((g) => g.id === action.payload.id);
        if (index !== -1) {
          state.giveaways[index] = action.payload;
        }
        if (state.currentGiveaway?.id === action.payload.id) {
          state.currentGiveaway = action.payload;
        }
      })
      .addCase(endGiveaway.fulfilled, (state, action) => {
        const index = state.giveaways.findIndex((g) => g.id === action.payload.id);
        if (index !== -1) {
          state.giveaways[index] = action.payload;
        }
        if (state.currentGiveaway?.id === action.payload.id) {
          state.currentGiveaway = action.payload;
        }
      })
      .addCase(selectWinnerGiveaway.fulfilled, (state, action) => {
        const index = state.giveaways.findIndex((g) => g.id === action.payload.id);
        if (index !== -1) {
          state.giveaways[index] = action.payload;
        }
        if (state.currentGiveaway?.id === action.payload.id) {
          state.currentGiveaway = action.payload;
        }
      })
      .addCase(cancelGiveaway.fulfilled, (state, action) => {
        const index = state.giveaways.findIndex((g) => g.id === action.payload.id);
        if (index !== -1) {
          state.giveaways[index] = action.payload;
        }
        if (state.currentGiveaway?.id === action.payload.id) {
          state.currentGiveaway = action.payload;
        }
      })
      .addCase(restartGiveaway.fulfilled, (state, action) => {
        const index = state.giveaways.findIndex((g) => g.id === action.payload.id);
        if (index !== -1) {
          state.giveaways[index] = action.payload;
        }
        if (state.currentGiveaway?.id === action.payload.id) {
          state.currentGiveaway = action.payload;
        }
      })
      .addCase(extendGiveaway.fulfilled, (state, action) => {
        const index = state.giveaways.findIndex((g) => g.id === action.payload.id);
        if (index !== -1) {
          state.giveaways[index] = action.payload;
        }
        if (state.currentGiveaway?.id === action.payload.id) {
          state.currentGiveaway = action.payload;
        }
      })
      .addCase(deleteGiveaway.fulfilled, (state, action) => {
        state.giveaways = state.giveaways.filter((g) => g.id !== action.payload);
        if (state.currentGiveaway?.id === action.payload) {
          state.currentGiveaway = null;
        }
      });
  },
});

export const { setCurrentGiveaway, updateGiveawayInList, clearError, resetGiveaways } = giveawaysSlice.actions;
export default giveawaysSlice.reducer;
