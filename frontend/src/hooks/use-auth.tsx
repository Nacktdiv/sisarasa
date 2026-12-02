import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import {
  fetchCurrentUser,
  getAuthToken,
  loginBuyer,
  logoutBuyer,
  registerBuyer,
  type RegisterPayload,
} from '@/services/api';
import type { User } from '@/types/sisarasa';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (payload: RegisterPayload) => Promise<User>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const token = await getAuthToken();
      if (!token) {
        setUser(null);
        return;
      }
      const current = await fetchCurrentUser();
      setUser(current);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const signIn = useCallback(async (email: string, password: string) => {
    const signedIn = await loginBuyer(email, password);
    setUser(signedIn);
    return signedIn;
  }, []);

  const signUp = useCallback(async (payload: RegisterPayload) => {
    const registered = await registerBuyer(payload);
    setUser(registered);
    return registered;
  }, []);

  const signOut = useCallback(async () => {
    await logoutBuyer();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
