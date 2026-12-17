import { useEffect, useState } from "react";
import { api } from "../lib/api.js";

/** The one way to sign in: "Prijava s Google računom". `next` is where to land afterwards. */
export default function GoogleButton({ next = "/", label = "Prijava s Google računom", onError }) {
  const [config, setConfig] = useState(null);
  useEffect(() => { api.get("/api/auth/config").then(setConfig).catch((e) => onError?.(e.message)); }, [onError]);
  if (!config) return null;
  if (!config.google) {
    return (
      <p className="hint">Google prijava još nije podešena: upiši GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET i OWNER_EMAIL
        u .env (README, „Prijava Google računom”) i ponovo pokreni aplikaciju.</p>
    );
  }
  if (!config.google_here) {
    return <p className="hint">Google prijava ne radi na IP adresi. Otvori stranicu na njenoj adresi (npr. https://localhost ili adresa.ba).</p>;
  }
  return (
    <a className="google-btn" href={`/api/auth/google/start?next=${encodeURIComponent(next)}`}><GoogleLogo />{label}</a>
  );
}

export const SIGN_IN_ERRORS = {
  cancelled: "Prijava je otkazana.",
  expired: "Prijava je trajala predugo ili je prekinuta. Pokušaj ponovo.",
  google: "Google prijava nije uspjela. Pokušaj ponovo.",
  google_off: "Google prijava još nije podešena na ovom serveru.",
  too_many: "Previše pokušaja prijave. Pričekaj 10 minuta i pokušaj ponovo.",
  email_taken: "Ova email adresa već pripada drugom Google računu. Prijavi se tim računom.",
};

export function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.9 6.1C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}
