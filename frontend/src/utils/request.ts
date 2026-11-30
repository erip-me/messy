import axios from 'axios';
import { appSettings } from './constants';
import { store } from '../store';
import { logout, setCredentials } from '../store/auth-slice';
import { clearEnvironment } from '../store/environment-slice';
import { clearWorkspace } from '../store/workspace-slice';
import { authStorage } from '@/lib/auth-storage';

const request = axios.create({
  baseURL: appSettings.apiBaseUrl,
  withCredentials: true,
});

// Refresh the JWT when it has less than 2 hours remaining.
// Decodes the exp claim without a library (JWT payload is base64url).
const TOKEN_REFRESH_MARGIN = 2 * 60 * 60; // seconds
let refreshInFlight = false;

function tokenExpiresWithin(token: string, seconds: number): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return payload.exp - Date.now() / 1000 < seconds;
  } catch {
    return false;
  }
}

function refreshTokenIfNeeded() {
  const token = store.getState().auth.token || authStorage.getItem("messy_token");
  if (!token || refreshInFlight || !tokenExpiresWithin(token, TOKEN_REFRESH_MARGIN)) return;

  refreshInFlight = true;
  request
    .get("/users/me")
    .then((res) => {
      const { user, token: newToken } = res.data;
      if (newToken && user) {
        store.dispatch(setCredentials({ user, token: newToken }));
      }
    })
    .catch(() => {})
    .finally(() => { refreshInFlight = false; });
}

// Attach JWT token and active environment to every request.
// Read token from Redux store first (always up-to-date), fall back to localStorage.
request.interceptors.request.use((config) => {
  const token = store.getState().auth.token || authStorage.getItem('messy_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
    // Keep localStorage in sync
    authStorage.setItem('messy_token', token);
  }
  const activeWorkspaceId =
    store.getState().workspace?.activeWorkspaceId?.toString() ||
    authStorage.getItem('messy_active_workspace');
  if (activeWorkspaceId) {
    config.headers['X-Account-Id'] = activeWorkspaceId;
  }
  const activeEnvId =
    store.getState().environment?.activeEnvironmentId?.toString() ||
    authStorage.getItem('messy_active_env');
  if (activeEnvId) {
    config.headers['X-Environment-Id'] = activeEnvId;
  }
  return config;
});

// On every successful response, check if the token needs refreshing.
// This keeps the JWT (and therefore WebSocket connections) alive as long
// as the user is actively using the app.
request.interceptors.response.use(
  (response) => {
    refreshTokenIfNeeded();
    return response;
  },
  (error) => {
    // A stale workspace/environment selection (switched workspace, or removed
    // from one) would otherwise wedge every request. Clear the offending
    // selection and retry once so the app self-heals instead of erroring out.
    const code = error.response?.data?.code;
    if (error.response?.status === 403 && !error.config?.__retriedAfterScopeReset) {
      if (code === 'unknown_environment') {
        store.dispatch(clearEnvironment());
      } else if (code === 'unknown_workspace') {
        store.dispatch(clearWorkspace());
        store.dispatch(clearEnvironment());
      }
      if (code === 'unknown_environment' || code === 'unknown_workspace') {
        const retryConfig = { ...error.config, __retriedAfterScopeReset: true };
        delete retryConfig.headers?.['X-Environment-Id'];
        if (code === 'unknown_workspace') delete retryConfig.headers?.['X-Account-Id'];
        return request(retryConfig);
      }
    }

    const isAuthPage = window.location.pathname.startsWith('/login') ||
                       window.location.pathname.startsWith('/validate') ||
                       window.location.pathname.startsWith('/sign-in-as');
    if (error.response?.status === 401 && !isAuthPage) {
      // Dispatch logout so Redux state + localStorage are cleared atomically
      store.dispatch(logout());
      // Also wipe persist:root so redux-persist doesn't rehydrate stale session
      authStorage.removeItem('persist:root');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default request;
