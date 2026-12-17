import { useEffect, useState } from "react";
import css from "../styles/pages/postavke.css?inline";
import Header from "../components/Header.jsx";
import PageLoader from "../components/PageLoader.jsx";
import TLink from "../components/TLink.jsx";
import { useAuth } from "../lib/auth.jsx";
import { useFavorites } from "../lib/favorites.jsx";
import { ROLE_LABELS } from "../lib/staff.jsx";
import { setThemeMode, themeMode } from "../lib/theme.js";
import usePageStyle from "../lib/usePageStyle.js";

const MODES = [["light", "Svijetla"], ["dark", "Tamna"], ["system", "Sistemska"]];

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
      <PageLoader ready={ready} />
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
            {user ? (
              <>
                <div className="acc-row"><span className="acc-k">Ime</span><span className="acc-v">{user.name || "—"}</span></div>
                <div className="acc-row"><span className="acc-k">Email</span><span className="acc-v">{user.email}</span></div>
                <div className="acc-row"><span className="acc-k">Prijava</span><span className="acc-v">Google račun</span></div>
                <div className="acc-row"><span className="acc-k">Uloga</span><span className="acc-v">{ROLE_LABELS[user.role] || "Korisnik"}</span></div>
              </>
            ) : (
              <p className="login-nudge">Nisi prijavljen/a. <TLink to="/prijava">Prijavi se</TLink> da vidiš podatke računa.</p>
            )}
          </div>
        </div>

        <div className="set-card">
          <h2>Izgled</h2>
          <div className="theme-seg" role="radiogroup" aria-label="Tema">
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
