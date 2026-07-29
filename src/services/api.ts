import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import camelcaseKeys from 'camelcase-keys';
import snakecaseKeys from 'snakecase-keys';
import { dispatchAuthEvent } from '../utils/authEvents';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

export const api = axios.create({
  baseURL: API_BASE_URL,
});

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
  // sessionStorage, not localStorage — tokens are cleared the moment
  // the browser tab/window closes, so every new browser session
  // requires a fresh login. This is a deliberate choice, not the
  // more common "stay logged in" pattern.
  const token = sessionStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (isTransformable(config.data)) {
    config.data = snakecaseKeys(config.data, { deep: true, exclude: OPAQUE_PATHS });
  }
  if (isTransformable(config.params)) {
    config.params = snakecaseKeys(config.params, { deep: true });
  }

  return config;
});

let isRefreshing = false;
let refreshSubscribers: Array<(token: string) => void> = [];

function subscribeTokenRefresh(callback: (token: string) => void) {
  refreshSubscribers.push(callback);
}

function onTokenRefreshed(newToken: string) {
  refreshSubscribers.forEach((callback) => callback(newToken));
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
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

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
        const { data } = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, {
          refresh: refreshToken,
        });
        const newAccessToken = data.access;

        sessionStorage.setItem('access_token', newAccessToken);
        isRefreshing = false;
        onTokenRefreshed(newAccessToken);

        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        isRefreshing = false;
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