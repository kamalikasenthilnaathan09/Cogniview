import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearStoredAuthToken,
  fetchCurrentUser,
  getStoredAuthToken,
  loginUser,
  logoutUser,
  registerUser,
} from '../services/authApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const token = getStoredAuthToken();
    if (!token) {
      setUser(null);
      setIsAuthLoading(false);
      return null;
    }

    try {
      const current = await fetchCurrentUser();
      setUser(current);
      return current;
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        clearStoredAuthToken();
      }
      setUser(null);
      return null;
    } finally {
      setIsAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const register = useCallback(async (payload) => {
    const res = await registerUser(payload);
    setUser(res.user);
    return res.user;
  }, []);

  const login = useCallback(async (payload) => {
    const res = await loginUser(payload);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
  }, []);

  const value = {
    user,
    isAuthLoading,
    isAuthenticated: Boolean(user),
    register,
    login,
    logout,
    refreshUser,
    setUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
