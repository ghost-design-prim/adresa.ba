export const SIGNED_OUT_EVENT = "adresa:signed-out";
export const STAFF_SIGNED_OUT_EVENT = "adresa:admin-signed-out";

async function request(method, url, body) {
  const opts = { method, headers: { "X-Requested-With": "adresa" }, credentials: "same-origin" };
  if (body instanceof FormData) opts.body = body;
  else if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(url, opts);
  } catch {
    throw new Error("Nema konekcije. Provjeri internet i pokušaj ponovo.");
  }
  if (res.status === 401 && !url.startsWith("/api/auth/") && !url.startsWith("/api/admin/auth/")) {
    // the backend says which sign-in is missing: the admin panel's (Google) or the site account's
    const admin = res.headers.get("X-Sign-In") === "admin";
    window.dispatchEvent(new Event(admin ? STAFF_SIGNED_OUT_EVENT : SIGNED_OUT_EVENT));
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    let msg = data?.detail ?? res.statusText;
    if (Array.isArray(msg)) msg = msg.map((d) => `${d.loc?.slice(-1)[0]}: ${d.msg}`).join(", ");
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (url) => request("GET", url),
  post: (url, body) => request("POST", url, body),
  put: (url, body) => request("PUT", url, body),
  patch: (url, body) => request("PATCH", url, body),
  del: (url) => request("DELETE", url),
};

export const photoUrl = (id) => `/api/photos/${id}`;
