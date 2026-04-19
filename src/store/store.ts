import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/auth.slice';
import giveawaysReducer from './slices/giveaways.slice';
import winnersReducer from './slices/winners.slice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    giveaways: giveawaysReducer,
    winners: winnersReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
