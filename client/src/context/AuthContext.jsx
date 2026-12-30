import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api, { setUnauthorizedHandler } from '../api/axios.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionMessage, setSessionMessage] = useState('');
  const hadSessionRef = useRef(false);

  useEffect(() => {
    hadSessionRef.current = Boolean(user);
  }, [user]);

  useEffect(() => {
    setUnauthorizedHandler((message) => {
      if (hadSessionRef.current) {
        setUser(null);
        setSessionMessage(message || 'Your session has expired. Please log in again.');
      }
    });

    return () => setUnauthorizedHandler(null);
  }, []);

  const refreshUser = useCallback(async ({ silent = false } = {}) => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      return data.user;
    } catch (error) {
      setUser(null);
      if (!silent && error.response?.status === 401 && hadSessionRef.current) {
        setSessionMessage(
          error.response?.data?.message || 'Your session has expired. Please log in again.'
        );
      }
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await api.get('/auth/me');
        if (active) setUser(data.user);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    setSessionMessage('');
    const { data } = await api.post('/auth/login', credentials);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    setSessionMessage('');
    const { data } = await api.post('/auth/register', payload);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
      setSessionMessage('');
    }
  }, []);

  const clearSessionMessage = useCallback(() => setSessionMessage(''), []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      sessionMessage,
      login,
      register,
      logout,
      refreshUser,
      clearSessionMessage,
    }),
    [user, isLoading, sessionMessage, login, register, logout, refreshUser, clearSessionMessage]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
