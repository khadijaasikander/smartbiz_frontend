import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import camelcaseKeys from 'camelcase-keys';
import snakecaseKeys from 'snakecase-keys';
import { dispatchAuthEvent } from '../utils/authEvents';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// The main axios instance — every API call in the app goes through this.
export const api = axios.create({
  baseURL: API_BASE_URL,
});

// ===== Case conversion =====
// Django/DRF speaks snake_case; the React codebase speaks camelCase.
// This is the single choke point where that translation happens — see
// PR review from Nasim for the full reasoning. Everything below this
// comment exists to make that translation safe, not just present.

// Fields whose KEYS are runtime/user data, not field names — e.g. an
// LLM tool-call log where keys come from whatever the model returned.
// Transforming these would corrupt the data itself, not just rename it.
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

// ===== Request interceptor: JWT + camelCase -> snake_case =====
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Both data AND params need conversion — query params never go
  // through config.data, so { pageSize: 20 } silently never reaches
  // DRF as page_size if only the body is transformed.
  if (isTransformable(config.data)) {
    config.data = snakecaseKeys(config.data, { deep: true, exclude: OPAQUE_PATHS });
  }
  if (isTransformable(config.params)) {
    config.params = snakecaseKeys(config.params, { deep: true });
  }

  return config;
});

// ===== Token refresh handling =====
let isRefreshing = false;
let refreshSubscribers: Array<(token: string) => void> = [];

function subscribeTokenRefresh(callback: (token: string) => void) {
  refreshSubscribers.push(callback);
}

function onTokenRefreshed(newToken: string) {
  refreshSubscribers.forEach((callback) => callback(newToken));
  refreshSubscribers = [];
}

// ===== Response interceptor: snake_case -> camelCase (success AND error) =====
api.interceptors.response.use(
  (response) => {
    if (isTransformable(response.data)) {
      response.data = camelcaseKeys(response.data, { deep: true, stopPaths: OPAQUE_PATHS });
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    // DRF validation errors are keyed by field name — a 400 from
    // register returns {"business_name": [...], "otp_code": [...]}.
    // Without this, error bodies would stay snake_case while success
    // bodies became camelCase — two conventions, no way to tell which
    // one you're holding. This must transform on EVERY error path
    // below, not just get skipped because we're in a catch block.
    if (error.response && isTransformable(error.response.data)) {
      error.response.data = camelcaseKeys(error.response.data, { deep: true });
    }

    const status = error.response?.status;

    if (status === 401 && originalRequest && !originalRequest._retry) {
      const refreshToken = localStorage.getItem('refresh_token');

      if (!refreshToken) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        dispatchAuthEvent('logout');
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve) => {
          subscribeTokenRefresh((newToken: string) => {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            resolve(api(originalRequest));
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Deliberately raw axios.post, NOT api.post — going through
        // this same instance would re-enter these interceptors and
        // risk infinite recursion. Its response body is just
        // {access, refresh}, single-word keys, so it needs no case
        // conversion anyway. Do not "fix" this into api.post().
        const { data } = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, {
          refresh: refreshToken,
        });
        const newAccessToken = data.access;

        localStorage.setItem('access_token', newAccessToken);
        isRefreshing = false;
        onTokenRefreshed(newAccessToken);

        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        isRefreshing = false;
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        dispatchAuthEvent('logout');
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// ===== Helper for snake_case field names carried as STRING VALUES =====
// Some values are field names themselves, and key-transformation won't
// touch them — e.g. ?ordering=-created_at, django-filter lookups, or a
// sparse-fieldset ?fields= param. Those must stay snake_case since
// they're values, not keys. Use this helper instead of hand-typing
// the field name, so the snake_case-ness is explicit and intentional
// rather than an easy-to-miss exception to the rule above.
export function orderByField(field: string, descending = false): string {
  const snakeField = field.replace(/([A-Z])/g, '_$1').toLowerCase();
  return `${descending ? '-' : ''}${snakeField}`;
}