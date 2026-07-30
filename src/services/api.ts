import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import camelcaseKeys from 'camelcase-keys';
import snakecaseKeys from 'snakecase-keys';
import { dispatchAuthEvent } from '../utils/authEvents';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
if (!API_BASE_URL) {
  throw new Error('VITE_API_BASE_URL is not set — check your .env against .env.example');
}

export const api = axios.create({ baseURL: API_BASE_URL });

const OPAQUE_PATHS = ['tool_calls_log', 'toolCallsLog'];

function isTransformable(value: unknown): value is Record<string, unknown> {
  return (
    value != null &&
    typeof value === 'object' &&
    !(value instanceof FormData) &&
    !(value instanceof Blob) &&
    !(value instanceof ArrayBuffer) &&
    !(value instanceof URLSearchParams)
  );
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = sessionStorage.getItem('access_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;

  if (isTransformable(config.data)) {
    config.data = snakecaseKeys(config.data, { deep: true, exclude: OPAQUE_PATHS });
  }
  if (isTransformable(config.params)) {
    config.params = snakecaseKeys(config.params, { deep: true });
  }
  return config;
});

interface RefreshSubscriber {
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}

let isRefreshing = false;
let refreshSubscribers: RefreshSubscriber[] = [];

function onTokenRefreshed(token: string) {
  refreshSubscribers.forEach((s) => s.resolve(token));
  refreshSubscribers = [];
}

// Previously missing entirely — queued requests had no way to ever
// fail, so a refresh failure left every parallel caller's promise
// pending forever (permanent loading spinners, no error state).
function onRefreshFailed(err: unknown) {
  refreshSubscribers.forEach((s) => s.reject(err));
  refreshSubscribers = [];
}

api.interceptors.response.use(
  (response) => {
    if (isTransformable(response.data)) {
      response.data = camelcaseKeys(response.data, { deep: true, stopPaths: OPAQUE_PATHS });
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    if (error.response && isTransformable(error.response.data)) {
      error.response.data = camelcaseKeys(error.response.data, { deep: true });
    }

    const status = error.response?.status;

    if (status === 401 && originalRequest && !originalRequest._retry) {
      const refreshToken = sessionStorage.getItem('refresh_token');

      if (!refreshToken) {
        sessionStorage.removeItem('access_token');
        sessionStorage.removeItem('refresh_token');
        dispatchAuthEvent('logout');
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // Queued while a refresh from another request is already in
        // flight. Mark _retry on the replay too — without this, a
        // queued request that 401s again would re-enter this whole
        // branch and fire a second refresh call with an
        // already-rotated (now stale) token, forcing an unnecessary
        // logout instead of just failing this one request.
        return new Promise((resolve, reject) => {
          refreshSubscribers.push({
            resolve: (newToken: string) => {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
              originalRequest._retry = true;
              resolve(api(originalRequest));
            },
            reject,
          });
        });
      }

      // This is the request that actually triggers the refresh call
      // (as opposed to one that gets queued above while it's in
      // flight). Marking _retry here stops THIS request from
      // re-entering this branch if the retried call somehow 401s again.
      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Deliberately raw axios.post, not api.post — going through
        // this instance would re-enter these interceptors.
        const { data } = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, {
          refresh: refreshToken,
        });
        const newAccessToken = data.access;

        sessionStorage.setItem('access_token', newAccessToken);

        // The backend rotates refresh tokens and blacklists the old
        // one (ROTATE_REFRESH_TOKENS + BLACKLIST_AFTER_ROTATION).
        // If we don't persist the replacement here, sessionStorage
        // keeps holding the now-blacklisted refresh token — the next
        // time the access token expires, this same call submits a
        // dead token, gets a 401, and forces a mid-session logout
        // with no explanation to the user.
        if (data.refresh) {
          sessionStorage.setItem('refresh_token', data.refresh);
        }

        isRefreshing = false;
        onTokenRefreshed(newAccessToken);

        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        isRefreshing = false;
        onRefreshFailed(refreshError);
        sessionStorage.removeItem('access_token');
        sessionStorage.removeItem('refresh_token');
        dispatchAuthEvent('logout');
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export function orderByField(field: string, descending = false): string {
  const snakeField = field.replace(/([A-Z])/g, '_$1').toLowerCase();
  return `${descending ? '-' : ''}${snakeField}`;
}