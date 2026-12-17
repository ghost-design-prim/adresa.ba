import { useEffect, useState } from "react";
import css from "../styles/pages/postavke.css?inline";
import Header from "../components/Header.jsx";
import TLink from "../components/TLink.jsx";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { useFavorites } from "../lib/favorites.jsx";
import { ROLE_LABELS } from "../lib/staff.jsx";
import { setThemeMode, themeMode } from "../lib/theme.js";
import Glide from "../components/Glide.jsx";
import { SkelKV } from "../components/Skeleton.jsx";
import usePageStyle from "../lib/usePageStyle.js";

const MODES = [["light", "Svijetla"], ["dark", "Tamna"], ["system", "Sistemska"]];

/** The account's phone number. Google doesn't give one and sign-in doesn't ask for it: it's optional,
    added here (or linked after sending a form) and filled into every form. */
function PhoneRow() {
  const { user, refresh } = useAuth();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState("");

  useEffect(() => {
    if (!ok) return;
    const t = setTimeout(() => setOk(""), 2200);
    return () => clearTimeout(t);
  }, [ok]);

  const save = async (phone) => {
    setBusy(true); setErr("");
    try {
      await api.put("/api/auth/phone", { phone });
      await refresh();
      setEditing(false);
      setOk(phone ? "SAČUVANO ✓" : "UKLONJENO ✓");
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!editing) {
    return (
      <div className="acc-row acc-phone">
        <span className="acc-k">Telefon</span>
        <span className="acc-v">
          <span className={user.phone ? "" : "acc-empty"}>{user.phone || "Nije dodan"}</span>
          <span className={"set-ok" + (ok ? " show" : "")}>{ok}</span>
          <button className="acc-edit" id="phoneEdit" type="button" onClick={() => { setValue(user.phone || ""); setErr(""); setEditing(true); }}>
            {user.phone ? "Promijeni" : "Dodaj"}
          </button>
        </span>
      </div>
    );
  }
  return (
    <form className="acc-row acc-phone-form" onSubmit={(e) => { e.preventDefault(); save(value.trim()); }}>
      <label className="acc-k" htmlFor="phoneInput">Telefon</label>
      <div className="phone-edit">
        <input id="phoneInput" type="tel" autoComplete="tel" placeholder="+387 6x xxx xxx" value={value} required
          autoFocus onChange={(e) => setValue(e.target.value)} />
        <div className="phone-btns">
          <button className="phone-save" type="submit" disabled={busy}>Sačuvaj</button>
          <button className="phone-cancel" type="button" onClick={() => setEditing(false)} disabled={busy}>Otkaži</button>
          {user.phone && <button className="phone-remove" type="button" onClick={() => save("")} disabled={busy}>Ukloni broj</button>}
        </div>
        {err && <p className="phone-err">{err}</p>}
      </div>
    </form>
  );
}

export default function Postavke() {
  usePageStyle(css, "Postavke — Adresa");
  const { user, ready } = useAuth();
  const { clear } = useFavorites();
  const [mode, setMode] = useState(themeMode);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    const on = () => setMode(themeMode());
    window.addEventListener("adresa:theme", on);
    return () => window.removeEventListener("adresa:theme", on);
  }, []);
  useEffect(() => {
    if (!cleared) return;
    const t = setTimeout(() => setCleared(false), 2200);
    return () => clearTimeout(t);
  }, [cleared]);

  return (
    <>
      <Header />
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">Tvoj račun</p>
          <h1>Postavke</h1>
        </div>
      </section>

      <main className="wrap settings">
        <div className="set-card">
          <h2>Račun</h2>
          <div id="accBody">
            {!ready ? <SkelKV n={5} /> : user ? (
              <>
                <div className="acc-row"><span className="acc-k">Ime</span><span className="acc-v">{user.name || "—"}</span></div>
                <div className="acc-row"><span className="acc-k">Email</span><span className="acc-v">{user.email}</span></div>
                <PhoneRow />
                <div className="acc-row"><span className="acc-k">Prijava</span><span className="acc-v">Google račun</span></div>
                <div className="acc-row"><span className="acc-k">Uloga</span><span className="acc-v">{ROLE_LABELS[user.role] || "Korisnik"}</span></div>
              </>
            ) : (
              <p className="login-nudge">Nisi prijavljen/a. <TLink to="/prijava">Prijavi se</TLink> da vidiš podatke računa.</p>
            )}
          </div>
          {user && (
            <p className="set-note">Ime, email i telefon se sami popune u formama. Broj telefona nije obavezan: Google ga ne daje,
              pa ga ne tražimo pri prijavi.</p>
          )}
        </div>

        <div className="set-card">
          <h2>Izgled</h2>
          <div className="theme-seg" role="radiogroup" aria-label="Tema">
            <Glide active={mode} />
            {MODES.map(([m, label]) => (
              <button key={m} className={"theme-opt" + (mode === m ? " on" : "")} data-theme={m} type="button"
                role="radio" aria-checked={mode === m} onClick={() => { setThemeMode(m); setMode(m); }}>{label}</button>
            ))}
          </div>
          <p className="set-note">Sistemska prati podešavanje tvog uređaja i mijenja se zajedno s njim.</p>
        </div>

        <div className="set-card">
          <h2>Sačuvani podaci</h2>
          <button className="danger-btn" id="clearFavs" type="button" onClick={async () => { await clear(); setCleared(true); }}>
            Obriši sačuvane nekretnine
          </button>
          <span className={"set-ok" + (cleared ? " show" : "")} id="clearOk">OBRISANO ✓</span>
          <p className="set-note">
            {user
              ? "Sačuvane nekretnine se čuvaju na tvom računu i vidiš ih na svakom uređaju gdje si prijavljen/a."
              : "Bez prijave, sačuvane nekretnine žive samo u ovom pregledniku. Prijavi se da ih prebaciš na račun."}
          </p>
        </div>
      </main>
    </>
  );
}
