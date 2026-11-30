import { configureStore, combineReducers } from '@reduxjs/toolkit';
import { persistStore, persistReducer } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import sessionStorageEngine from 'redux-persist/lib/storage/session';
import { authStorage } from '@/lib/auth-storage';
import authSlice from './auth-slice';
import environmentSlice from './environment-slice';
import workspaceSlice from './workspace-slice';

const persistConfig = {
  key: 'root',
  storage: authStorage === localStorage ? storage : sessionStorageEngine,
  whitelist: ['auth'],
};

const rootReducer = combineReducers({
  auth: authSlice.reducer,
  environment: environmentSlice.reducer,
  workspace: workspaceSlice.reducer,
});

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
      },
    }),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;