import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  const refresh = useCallback(async () => {
    if (!getToken()) return setLoading(false);
    try {
      const data = await api('/auth/me');
      setUser(data.user);
      setAccount(data.account);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const applySession = (data) => {
    setToken(data.token);
    setUser(data.user);
    setAccount(data.account);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setAccount(null);
  };

  // Atualiza o contador de buscas depois de uma busca.
  const setUsage = (usage) => setAccount((a) => (a && usage ? { ...a, searchesUsed: usage.used } : a));

  return (
    <AuthContext.Provider value={{ user, account, loading, refresh, applySession, logout, setUsage, setUser, setAccount }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
