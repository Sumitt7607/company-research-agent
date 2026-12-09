import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { api, AUTH_TOKEN_KEY } from '../services/api';
import type { AuthUser, SearchQuota } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  quota: SearchQuota | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [quota, setQuota] = useState<SearchQuota | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await api.getAuthMe();
      setUser(data.user);
      setQuota(data.quota);
      if (!data.user) {
        try {
          localStorage.removeItem(AUTH_TOKEN_KEY);
        } catch {
          // ignore storage errors
        }
      }
    } catch {
      // Keep UI usable even if /api/auth/me fails transiently
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login({ email, password });
    try {
      localStorage.setItem(AUTH_TOKEN_KEY, res.token);
    } catch {
      // ignore storage errors
    }
    setUser(res.user);
    setQuota(res.quota);
  }, []);

  const register = useCallback(
    async (email: string, password: string, name?: string) => {
      const res = await api.register({ email, password, name });
      try {
        localStorage.setItem(AUTH_TOKEN_KEY, res.token);
      } catch {
        // ignore storage errors
      }
      setUser(res.user);
      setQuota(res.quota);
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
    setUser(null);
    await refreshAuth();
  }, [refreshAuth]);

  return (
    <AuthContext.Provider
      value={{ user, quota, isLoading, login, register, logout, refreshAuth }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
