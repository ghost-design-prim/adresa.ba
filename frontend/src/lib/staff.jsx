import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api.js";
import { useAuth } from "./auth.jsx";

/** The signed-in account's place on the admin panel's staff list (role), or null. The sign-in itself
 *  is the same Google sign-in as for everyone (auth.jsx). The server checks every admin call anyway. */
const StaffContext = createContext(null);
export const useStaff = () => useContext(StaffContext);

export const ROLE_LABELS = { owner: "Vlasnik", super_admin: "Super admin", admin: "Admin" };

export function StaffProvider({ children }) {
  const { user, ready: userReady } = useAuth();
  const [staff, setStaff] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) { setStaff(null); setReady(userReady); return; }
    try {
      setStaff((await api.get("/api/admin/auth/me")) || null);
    } catch {
      setStaff(null);
    } finally {
      setReady(true);
    }
  }, [user, userReady]);

  useEffect(() => { refresh(); }, [refresh]);

  // super admins and the owner can change things; admins can only look
  const canChange = !!staff?.can_change;

  return (
    <StaffContext.Provider value={{ staff, ready, canChange, refresh }}>
      {children}
    </StaffContext.Provider>
  );
}
