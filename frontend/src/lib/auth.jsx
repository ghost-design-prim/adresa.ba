import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, SIGNED_OUT_EVENT } from "./api.js";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setUser((await api.get("/api/auth/me")) || null);
    } catch {
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const onOut = () => setUser(null);
    window.addEventListener(SIGNED_OUT_EVENT, onOut);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, onOut);
  }, [refresh]);

  const login = async (email, password) => {
    const u = await api.post("/api/auth/login", { email, password });
    setUser(u);
    return u;
  };
  const register = async (name, email, password) => {
    const u = await api.post("/api/auth/register", { name, email, password });
    setUser(u);
    return u;
  };
  const logout = async () => {
    try { await api.post("/api/auth/logout"); } catch { /* signed out anyway */ }
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, ready, isAdmin: user?.role === "admin", login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}
