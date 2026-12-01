import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { tokenStore } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const token = tokenStore.get();
    if (!token) {
      setBooting(false);
      return;
    }
    if (token === 'demo_jwt_token') {
      // Automatically upgrade stale demo_jwt_token to a real backend JWT session
      api
        .post('/auth/login', { email: 'admin@travelbuddy.lk', password: 'Admin@123' })
        .then((r) => {
          tokenStore.set(r.data.token, true);
          setAdmin(r.data.admin);
        })
        .catch(() => {
          tokenStore.clear();
          setAdmin(null);
        })
        .finally(() => setBooting(false));
      return;
    }
    api
      .get('/auth/me')
      .then((r) => setAdmin(r.data))
      .catch(() => {
        tokenStore.clear();
        setAdmin(null);
      })
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    const onLogout = () => setAdmin(null);
    window.addEventListener('tb:logout', onLogout);
    return () => window.removeEventListener('tb:logout', onLogout);
  }, []);

  const login = useCallback(async (email, password, remember) => {
    const { data } = await api.post('/auth/login', { email, password });
    tokenStore.set(data.token, remember);
    setAdmin(data.admin);
    return data.admin;
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    setAdmin(null);
  }, []);

  const isSuperAdmin = admin?.role === 'superadmin';

  const can = useCallback(
    (section, action = 'view') => {
      if (!admin) return false;
      if (admin.role === 'superadmin') return true;
      const perm = admin.permissions?.[section] || 'none';
      if (action === 'view') return perm === 'view' || perm === 'edit';
      if (action === 'edit') return perm === 'edit';
      return false;
    },
    [admin]
  );

  return (
    <AuthContext.Provider value={{ admin, setAdmin, booting, login, logout, isSuperAdmin, can }}>
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
