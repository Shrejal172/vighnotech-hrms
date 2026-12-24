import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { getMe } from '../services/authService';
import { isTokenExpired, getMsUntilExpiry } from '../utils/tokenUtils';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [sessionMessage, setSessionMessage] = useState('');
  const expiryTimerRef = useRef(null);

  const clearExpiryTimer = useCallback(() => {
    if (expiryTimerRef.current) {
      clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
  }, []);

  const logout = useCallback((message = '') => {
    clearExpiryTimer();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setIsAuthenticated(false);
    setSessionMessage(message);
  }, [clearExpiryTimer]);

  const scheduleExpiryLogout = useCallback((jwtToken) => {
    clearExpiryTimer();
    const runCheck = () => {
      const remaining = getMsUntilExpiry(jwtToken);
      if (remaining <= 0 || isTokenExpired(jwtToken)) {
        logout('Your session has expired due to timeout. Please sign in again.');
        return;
      }
      const delay = Math.min(remaining, 2147483647);
      expiryTimerRef.current = setTimeout(runCheck, delay);
    };
    const initialRemaining = getMsUntilExpiry(jwtToken);
    if (initialRemaining <= 0) {
      logout('Your session has expired. Please sign in again.');
      return;
    }
    expiryTimerRef.current = setTimeout(runCheck, Math.min(initialRemaining, 2147483647));
  }, [clearExpiryTimer, logout]);

  const login = useCallback((newToken, newUser) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setIsAuthenticated(true);
    setSessionMessage('');
    scheduleExpiryLogout(newToken);
  }, [scheduleExpiryLogout]);

  const clearSessionMessage = useCallback(() => setSessionMessage(''), []);

  // Initialize auth state on mount
  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');

    if (storedToken && storedUser) {
      if (isTokenExpired(storedToken)) {
        logout('Your session has expired. Please sign in again.');
        setLoading(false);
        return;
      }

      try {
        const parsedUser = JSON.parse(storedUser);
        setToken(storedToken);
        setUser(parsedUser);
        setIsAuthenticated(true);
        scheduleExpiryLogout(storedToken);
      } catch {
        logout();
        setLoading(false);
        return;
      }

      getMe()
        .then((response) => {
          setUser(response.user);
          localStorage.setItem('user', JSON.stringify(response.user));
        })
        .catch(() => {
          logout('Your session is no longer valid. Please sign in again.');
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      setLoading(false);
    }

    return () => clearExpiryTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Listen for API 401 expiry events
  useEffect(() => {
    const handleExpired = (event) => {
      logout(event.detail?.message || 'Your session has expired. Please sign in again.');
    };
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, [logout]);

  // Double-check token expiration when returning to a tab after sleep/inactivity
  useEffect(() => {
    const checkExpiry = () => {
      const storedToken = localStorage.getItem('token');
      if (storedToken && isTokenExpired(storedToken)) {
        logout('Your session has expired. Please sign in again.');
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkExpiry();
    };
    window.addEventListener('focus', checkExpiry);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', checkExpiry);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [logout]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated,
        sessionMessage,
        clearSessionMessage,
        login,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
