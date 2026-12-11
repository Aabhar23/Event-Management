import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api } from './api.js';
import { PageLoader } from './components/ui.jsx';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/auth/me')
      .then((d) => setOrg(d.organization))
      .catch(() => setOrg(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => setOrg((await api.post('/api/auth/login', { email, password })).organization), []);
  const register = useCallback(async (formData) => setOrg((await api.post('/api/auth/register', formData)).organization), []);
  const logout = useCallback(async () => {
    await api.post('/api/auth/logout').catch(() => {});
    setOrg(null);
  }, []);

  const value = useMemo(() => ({ org, loading, login, register, logout }), [org, loading, login, register, logout]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function RequireAuth({ children }) {
  const { org, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (!org) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}
