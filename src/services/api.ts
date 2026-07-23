import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { dispatchAuthEvent } from '../utils/authEvents';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// The main axios instance — every API call in the app goes through this.
export const api = axios.create({
  baseURL: API_BASE_URL,
});

// ===== Request interceptor: attach JWT access token to every request =====
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ===== Token refresh handling =====
// If a request fails with 401, we try ONCE to refresh the access token
// using the refresh token, then retry the original request. If refresh
// itself fails, we clear storage and tell the rest of the app (via
// authEvents) that the user needs to log in again.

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
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    // Never touch CanceledError — SpendWise lesson: stripping error
    // identity here caused spurious "Failed to load" toasts when a
    // component unmounted mid-request (e.g. fast page navigation).
    if (axios.isCancel(error)) {
      return Promise.reject(error);
    }

    const status = error.response?.status;

    if (status === 401 && originalRequest && !originalRequest._retry) {
      const refreshToken = localStorage.getItem('refresh_token');

      // No refresh token at all — nothing we can do, force logout.
      if (!refreshToken) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        dispatchAuthEvent('logout');
        return Promise.reject(error);
      }

      if (isRefreshing) {
        // A refresh is already in flight (e.g. two requests failed at
        // once) — queue this request to retry once the refresh finishes,
        // instead of firing a second redundant refresh call.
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