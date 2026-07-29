import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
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
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  // isLoading starts true — we don't know yet if there's a valid
  // session until we've checked. Prevents a flash of "logged out"
  // UI before the /me/ check finishes.
  const [isLoading, setIsLoading] = useState(true);

  const clearAuthState = useCallback(() => {
    setUser(null);
    setBusiness(null);
    // sessionStorage, not localStorage — deliberate choice so every
    // new browser session requires a fresh login, rather than
    // persisting across browser restarts.
    sessionStorage.removeItem('access_token');
    sessionStorage.removeItem('refresh_token');
  }, []);

  // Fetches the current user from /me/ using whatever token is
  // stored. Used both on initial app load AND after login/verify.
  const refreshUser = useCallback(async () => {
    const token = sessionStorage.getItem('access_token');
    if (!token) {
      clearAuthState();
      setIsLoading(false);
      return;
    }

    try {
      const { data } = await api.get('/auth/me/');
      setUser(data.user);
      setBusiness(data.business);
    } catch {
      // Token invalid/expired and refresh already failed (interceptor
      // would have tried first) — clear everything.
      clearAuthState();
    } finally {
      setIsLoading(false);
    }
  }, [clearAuthState]);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const { data } = await api.post('/auth/login/', { identifier, password });
      sessionStorage.setItem('access_token', data.access);
      sessionStorage.setItem('refresh_token', data.refresh);
      setUser(data.user);
      setBusiness(data.business);
    },
    []
  );

  const logout = useCallback(async () => {
    const refreshToken = sessionStorage.getItem('refresh_token');
    try {
      if (refreshToken) {
        await api.post('/auth/logout/', { refresh: refreshToken });
      }
    } catch {
      // Even if the blacklist call fails (e.g. token already expired),
      // we still want to clear local state — the user's intent is to
      // log out regardless of server-side cleanup succeeding.
    } finally {
      clearAuthState();
    }
  }, [clearAuthState]);

  // On mount: try to restore session from a stored token.
  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  // Listen for forced logouts dispatched by the axios interceptor
  // (e.g. refresh token expired/blacklisted while making some
  // unrelated API call deep in the app).
  useEffect(() => {
    const unsubscribe = subscribeToAuthEvents((type) => {
      if (type === 'logout') {
        clearAuthState();
      }
    });
    return unsubscribe;
  }, [clearAuthState]);

  const value: AuthContextValue = {
    user,
    business,
    isAuthenticated: !!user,
    isLoading,
    login,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Custom hook — components call useAuth() instead of useContext(AuthContext)
// directly. Throws a clear error if used outside the provider, instead of
// a confusing "Cannot read property 'user' of undefined" deep in some
// unrelated component.
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}