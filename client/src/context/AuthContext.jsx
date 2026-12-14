import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setAdmin(null);
      setLoading(false);
      return;
    }

    try {
      const response = await api.getCurrentAdmin();
      setAdmin(response.admin);
    } catch {
      setStoredToken(null);
      setAdmin(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setStoredToken(null);
      setAdmin(null);
    };

    window.addEventListener('certverify:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('certverify:unauthorized', handleUnauthorized);
    };
  }, []);

  const login = useCallback(async (identifier, password) => {
    const response = await api.login({ identifier, password });
    setStoredToken(response.token);
    setAdmin(response.admin);
    return response;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await api.logout();
      }
    } catch {
      // Clear local session regardless of network response
    } finally {
      setStoredToken(null);
      setAdmin(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        admin,
        isAuthenticated: Boolean(admin),
        loading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return context;
}
