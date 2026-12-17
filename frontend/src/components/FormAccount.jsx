import { useState } from "react";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import GoogleButton from "./GoogleButton.jsx";
import TLink from "./TLink.jsx";

/* Every public form (Prodaj, Kontakt, a message or viewing on a listing) needs a signed-in account.
   The server checks it too (401). Signed-in users get their name, email and phone filled in; the
   email is locked to the account, and the server uses the account's email whatever the form sends. */

/** Shown instead of a form to visitors who aren't signed in. `next` is where Google sends them back. */
export function SignInToSend({ next = window.location.pathname + window.location.hash }) {
  return (
    <div className="gate" role="note">
      <p className="gate-t">Prijavi se da pošalješ</p>
      <p className="gate-s">Forme šalju samo prijavljeni korisnici. Ime, email i broj telefona se tada popune sami.</p>
      <GoogleButton next={next} />
    </div>
  );
}

/** The account's email in a form: shown, but it can't be changed. */
export function LockedEmail({ id, className = "form-field" }) {
  const { user } = useAuth();
  return (
    <div className={className}>
      <label htmlFor={id}>Email</label>
      <input id={id} type="email" value={user?.email || ""} readOnly aria-readonly="true" className="locked"
        title="Email tvog računa. Promijeniti ga možeš samo prijavom drugim Google računom." />
    </div>
  );
}

/** After a form is sent: if the account has no phone yet, offer to link the number that was typed. */
export function LinkPhone({ phone }) {
  const { user, refresh } = useAuth();
  const [state, setState] = useState("ask"); // ask | busy | done | no
  const [err, setErr] = useState("");
  phone = (phone || "").trim();
  if (!user || !phone || state === "no" || (user.phone && state !== "done")) return null;

  const link = async () => {
    setState("busy"); setErr("");
    try {
      await api.put("/api/auth/phone", { phone });
      await refresh();
      setState("done");
    } catch (e) {
      setErr(e.message);
      setState("ask");
    }
  };

  if (state === "done") {
    return (
      <div className="link-phone">
        <p className="link-phone-ok">Broj je povezan s profilom ✓</p>
        <p className="link-phone-s">Promijeniti ga možeš u <TLink to="/postavke">Postavkama</TLink>.</p>
      </div>
    );
  }
  return (
    <div className="link-phone">
      <p className="link-phone-q">Je li ovo tvoj broj ({phone})? Želiš li ga povezati s profilom?</p>
      <p className="link-phone-s">Onda se sam popuni u svakoj formi.</p>
      <div className="link-phone-btns">
        <button type="button" className="lp-yes" onClick={link} disabled={state === "busy"}>Da, poveži</button>
        <button type="button" className="lp-no" onClick={() => setState("no")} disabled={state === "busy"}>Ne</button>
      </div>
      {err && <p className="link-phone-err">{err}</p>}
    </div>
  );
}
