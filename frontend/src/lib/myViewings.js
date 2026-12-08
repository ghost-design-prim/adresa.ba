import { api } from "./api.js";

// A visitor without an account can still cancel their own viewing: the server returns a private token
// at booking, kept in this browser. Signed-in visitors' viewings are also linked to their account.
const KEY = "adresa-my-viewings";

export function myTokens() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((x) => x && typeof x.token === "string") : [];
  } catch { return []; }
}
export function rememberViewing(id, token) {
  try { localStorage.setItem(KEY, JSON.stringify([...myTokens(), { id, token }].slice(-50))); } catch { /* ignore */ }
}
function forget(id) {
  try { localStorage.setItem(KEY, JSON.stringify(myTokens().filter((x) => x.id !== id))); } catch { /* ignore */ }
}
export const tokenFor = (id) => myTokens().find((x) => x.id === id)?.token ?? null;

export async function fetchMyViewings() {
  const list = await api.post("/api/viewings/mine", { tokens: myTokens().map((x) => x.token) });
  // forget tokens of viewings that no longer exist (cancelled by the agent)
  const alive = new Set(list.map((v) => v.id));
  myTokens().filter((x) => !alive.has(x.id)).forEach((x) => forget(x.id));
  return list;
}

export async function cancelViewing(id) {
  await api.post(`/api/viewings/${id}/cancel`, { token: tokenFor(id) });
  forget(id);
}
