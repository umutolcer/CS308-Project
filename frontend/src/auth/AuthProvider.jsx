import { useCallback, useEffect, useMemo, useState } from 'react';
import { getCurrentUser, loginUser } from '../api/auth';
import { AuthContext } from './authContext';
import { onSessionExpired } from './sessionEvents';
import { clearToken, getToken, setToken } from './tokenStorage';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Only "loading" while a stored token is being checked against /api/auth/me
  const [loading, setLoading] = useState(() => Boolean(getToken()));
  // True after the server rejected the token, until the user logs in again
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => onSessionExpired(() => {
    clearToken();
    setUser(null);
    setSessionExpired(true);
  }), []);

  useEffect(() => {
    if (!getToken()) return undefined;

    let cancelled = false;
    getCurrentUser()
      .then((me) => {
        if (!cancelled) setUser(me);
      })
      .catch((err) => {
        // Only drop the token when the server rejects it, not on network errors
        if (err.status === 401) clearToken();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const { token, user: loggedInUser } = await loginUser({ email, password });
    setToken(token);
    setUser(loggedInUser);
    setSessionExpired(false);
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    setSessionExpired(false);
  }, []);

  const value = useMemo(
    () => ({ user, loading, sessionExpired, login, logout }),
    [user, loading, sessionExpired, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}