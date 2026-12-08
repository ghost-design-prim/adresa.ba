import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "./api.js";
import { useAuth } from "./auth.jsx";

// Saved listings. Signed in: kept in the account (database). Not signed in: kept in this browser
// ("adresa-favs", a list of listing ids) and moved into the account at the next sign-in.
const KEY = "adresa-favs";
const FavContext = createContext(null);
export const useFavorites = () => useContext(FavContext);

function readLocal() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => Number.isInteger(x)) : [];
  } catch { return []; }
}
function writeLocal(ids) {
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* storage blocked */ }
}

export function FavoritesProvider({ children }) {
  const { user, ready } = useAuth();
  const [ids, setIds] = useState(readLocal);

  const reload = useCallback(async () => {
    if (!user) { setIds(readLocal()); return; }
    const local = readLocal();
    if (local.length) {
      try { await api.post("/api/favorites", { ids: local }); writeLocal([]); } catch { /* keep for later */ }
    }
    try {
      const list = await api.get("/api/favorites");
      setIds(list.map((l) => l.id));
    } catch { /* ignore */ }
  }, [user]);

  useEffect(() => { if (ready) reload(); }, [ready, reload]);

  const isFav = (id) => ids.includes(id);

  const toggle = async (id) => {
    const on = !ids.includes(id);
    const next = on ? [id, ...ids] : ids.filter((x) => x !== id);
    setIds(next);
    if (!user) { writeLocal(next); return on; }
    try {
      if (on) await api.post("/api/favorites", { ids: [id] });
      else await api.del(`/api/favorites/${id}`);
    } catch {
      setIds(ids);
    }
    return on;
  };

  const clear = async () => {
    writeLocal([]);
    setIds([]);
    if (user) { try { await api.del("/api/favorites"); } catch { /* ignore */ } }
  };

  return <FavContext.Provider value={{ ids, isFav, toggle, clear, reload }}>{children}</FavContext.Provider>;
}

/** The saved listings themselves, newest saved first. `null` while loading. */
export function useFavoriteListings() {
  const { ids } = useFavorites();
  const [list, setList] = useState(null);
  const key = ids.join(",");
  useEffect(() => {
    let alive = true;
    if (!key) { setList([]); return; }
    api.get("/api/listings?ids=" + key).then((rows) => {
      if (!alive) return;
      const byId = new Map(rows.map((l) => [l.id, l]));
      setList(key.split(",").map(Number).map((i) => byId.get(i)).filter(Boolean));
    }).catch(() => alive && setList([]));
    return () => { alive = false; };
  }, [key]);
  return list;
}
