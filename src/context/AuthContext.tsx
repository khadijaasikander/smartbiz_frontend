import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import { api } from '../services/api';
import { subscribeToAuthEvents } from '../utils/authEvents';
import type { User, Business } from '../types';

interface AuthContextValue {
  user: User | null;
  business: Business | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (identifier: string, password: string) => Promise<{ otpRequired: boolean; email: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

// Response shapes for the two endpoints this file calls directly —
// keeping them here (rather than in types/index.ts) since they're
// specific to how AuthContext consumes these two routes, not
// general-purpose API models.
interface MeResponse {
  user: User;
  business: Business | null;
}

interface LoginResponse {
  otpRequired: boolean;
  email: string;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearAuthState = useCallback(() => {
    setUser(null);
    setBusiness(null);
    sessionStorage.removeItem('access_token');
    sessionStorage.removeItem('refresh_token');
  }, []);

  const refreshUser = useCallback(async () => {
    const token = sessionStorage.getItem('access_token');
    if (!token) {
      clearAuthState();
      setIsLoading(false);
      return;
    }
    try {
      // Typed generic so a backend field rename on /me/ surfaces as a
      // TypeScript error here instead of a silent `undefined` in the UI.
      const { data } = await api.get<MeResponse>('/auth/me/');
      setUser(data.user);
      setBusiness(data.business);
    } catch {
      clearAuthState();
    } finally {
      setIsLoading(false);
    }
  }, [clearAuthState]);

  const login = useCallback(async (identifier: string, password: string) => {
    const { data } = await api.post<LoginResponse>('/auth/login/', { identifier, password });
    return data;
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = sessionStorage.getItem('refresh_token');
    try {
      if (refreshToken) {
        await api.post('/auth/logout/', { refresh: refreshToken });
      }
    } catch {
      // Still clear local state even if server-side blacklisting fails.
    } finally {
      clearAuthState();
    }
  }, [clearAuthState]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const unsubscribe = subscribeToAuthEvents((type) => {
      if (type === 'logout') clearAuthState();
    });
    return unsubscribe;
  }, [clearAuthState]);

  // Memoized — without this, every AuthProvider render (even ones not
  // caused by user/business changing) handed every useAuth() consumer
  // a brand-new object reference, forcing an unnecessary re-render.
  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      business,
      isAuthenticated: !!user,
      isLoading,
      login,
      logout,
      refreshUser,
    }),
    [user, business, isLoading, login, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}