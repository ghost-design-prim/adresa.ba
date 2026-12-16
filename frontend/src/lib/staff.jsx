import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, STAFF_SIGNED_OUT_EVENT } from "./api.js";

/** The admin panel sign-in (Google), separate from the site account in auth.jsx. */
const StaffContext = createContext(null);
export const useStaff = () => useContext(StaffContext);

export const ROLE_LABELS = { owner: "Vlasnik", super_admin: "Super admin", admin: "Admin" };

export function StaffProvider({ children }) {
  const [staff, setStaff] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setStaff((await api.get("/api/admin/auth/me")) || null);
    } catch {
      setStaff(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const onOut = () => setStaff(null);
    window.addEventListener(STAFF_SIGNED_OUT_EVENT, onOut);
    return () => window.removeEventListener(STAFF_SIGNED_OUT_EVENT, onOut);
  }, [refresh]);

  const logout = async () => {
    try { await api.post("/api/admin/auth/logout"); } catch { /* signed out anyway */ }
    setStaff(null);
  };

  // super admins and the owner can change things; admins can only look
  const canChange = !!staff?.can_change;

  return (
    <StaffContext.Provider value={{ staff, ready, canChange, logout, refresh }}>
      {children}
    </StaffContext.Provider>
  );
}
