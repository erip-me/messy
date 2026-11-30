import { createSlice, PayloadAction } from '@reduxjs/toolkit';
import { authStorage, SIGN_IN_AS_KEY } from '@/lib/auth-storage';

interface User {
  id: string;
  name: string;
  email: string;
  role?: 'admin' | 'member';
  is_super_admin: boolean;
  account_id: string;
}

interface Account {
  id: string;
  name: string;
  plan: string;
  status: string;
  onboarding_step: number;
  onboarding_completed_at: string | null;
  trial_ends_at?: string;
  payment_status?: string;
  tracking_domain?: string;
  message_retention_days?: number;
  logo_url?: string | null;
}

interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  account: Account | null;
  token: string | null;
}

const savedToken = authStorage.getItem('messy_token');
const savedUser = authStorage.getItem('messy_user');
const savedAccount = authStorage.getItem('messy_account');

const initialState: AuthState = {
  isAuthenticated: !!savedToken,
  user: savedUser ? JSON.parse(savedUser) : null,
  account: savedAccount ? JSON.parse(savedAccount) : null,
  token: savedToken,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action: PayloadAction<{ user: User; account?: Account | null; token?: string }>) => {
      state.isAuthenticated = true;
      state.user = action.payload.user;
      // Only overwrite the account when one is provided. Token-refresh calls
      // (request.ts) dispatch without an account; preserving the existing one
      // avoids wrongly redirecting to onboarding after an idle session.
      if ('account' in action.payload) state.account = action.payload.account || null;
      if (action.payload.token) state.token = action.payload.token;
      if (action.payload.token) authStorage.setItem('messy_token', action.payload.token);
      if (action.payload.user) authStorage.setItem('messy_user', JSON.stringify(action.payload.user));
      if (action.payload.account) authStorage.setItem('messy_account', JSON.stringify(action.payload.account));
    },
    logout: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.account = null;
      state.token = null;
      authStorage.removeItem('messy_token');
      authStorage.removeItem('messy_user');
      authStorage.removeItem('messy_account');
      authStorage.removeItem(SIGN_IN_AS_KEY);
    },
    updateUser: (state, action: PayloadAction<Partial<User>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
        authStorage.setItem('messy_user', JSON.stringify(state.user));
      }
    },
  },
});

export const { setCredentials, logout, updateUser } = authSlice.actions;
export default authSlice;