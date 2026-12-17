import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, SIGNED_OUT_EVENT } from "./api.js";

/** The signed-in account (Google sign-in), or null. `user.role` is its admin panel role, if any. */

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

  // Everyone signs in with Google: the browser goes to Google and comes back to `next`.
  const signIn = (next = window.location.pathname) => {
    window.location.assign(`/api/auth/google/start?next=${encodeURIComponent(next)}`);
  };
  const logout = async () => {
    try { await api.post("/api/auth/logout"); } catch { /* signed out anyway */ }
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, ready, signIn, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}
