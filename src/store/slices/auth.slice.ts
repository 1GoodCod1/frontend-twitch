import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { authApi, Streamer } from '../../api/auth.api';

interface AuthState {
  user: Streamer | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
  sessionChecked: boolean;
}

const initialState: AuthState = {
  user: null,
  token: null,
  isLoading: false,
  isAuthenticated: false,
  error: null,
  sessionChecked: false,
};

export const fetchMe = createAsyncThunk('auth/fetchMe', async (_, { rejectWithValue }) => {
  try {
    const user = await authApi.getMe();
    return user;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to fetch user');
  }
});

export const refreshToken = createAsyncThunk('auth/refreshToken', async (_, { rejectWithValue }) => {
  try {
    const response = await authApi.refresh();
    return response;
  } catch (error: any) {
    return rejectWithValue(error.response?.data?.message || 'Failed to refresh token');
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setToken: (state, action: PayloadAction<string>) => {
      state.token = action.payload;
      state.isAuthenticated = true;
    },
    setUser: (state, action: PayloadAction<Streamer>) => {
      state.user = action.payload;
    },
    logout: (state) => {
      // Полностью сбрасываем состояние авторизации
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.sessionChecked = false; // Сбрасываем, чтобы при следующей загрузке проверить сессию заново
      state.isLoading = false;
      state.error = null;
    },
    markSessionChecked: (state) => {
      state.sessionChecked = true;
      state.isLoading = false;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchMe.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchMe.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
        state.sessionChecked = true;
      })
      .addCase(fetchMe.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
        state.isAuthenticated = false;
        state.sessionChecked = true;
      })
      .addCase(refreshToken.fulfilled, (state, action) => {
        state.user = action.payload.streamer;
        state.isAuthenticated = true;
      });
  },
});

export const { setToken, setUser, logout, markSessionChecked, clearError } = authSlice.actions;
export default authSlice.reducer;
