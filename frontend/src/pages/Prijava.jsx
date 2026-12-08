import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import css from "../styles/pages/prijava.css?inline";
import Header from "../components/Header.jsx";
import Mark from "../components/Mark.jsx";
import PageLoader from "../components/PageLoader.jsx";
import TLink from "../components/TLink.jsx";
import { photoUrl } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { useFavoriteListings, useFavorites } from "../lib/favorites.jsx";
import { buildMeta, fmtPrice } from "../lib/format.js";
import usePageStyle from "../lib/usePageStyle.js";

function FavList() {
  const list = useFavoriteListings();
  const { toggle } = useFavorites();
  if (list === null) return null;
  return (
    <div className="fav-sec">
      <h3>Sačuvane nekretnine <span id="favCount">{list.length ? `(${list.length})` : ""}</span></h3>
      <div id="favList">
        {!list.length && <p className="fav-empty">Još nema sačuvanih — dodirni ♥ na oglasu.</p>}
        {list.map((x) => (
          <div className="fav-row" key={x.id}>
            <div className={"fav-sw " + (x.photo || "p1")}
              style={x.photos?.[0] ? { backgroundImage: `url(${photoUrl(x.photos[0].id)})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}></div>
            <TLink className="fav-main" to={`/oglas/${x.id}`}>
              <p className="fav-addr">{x.addr}</p><p className="fav-meta">{buildMeta(x)}</p>
            </TLink>
            <span className="fav-price">{fmtPrice(x)}</span>
            <button className="fav-x" aria-label="Ukloni" onClick={() => toggle(x.id)}>✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Prijava() {
  usePageStyle(css, "Prijava — Adresa");
  const { user, ready, login, register, logout } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const wantAdmin = params.get("next") === "admin";
  const [tab, setTab] = useState("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && wantAdmin && user?.role === "admin") navigate("/admin", { replace: true });
  }, [ready, user, wantAdmin, navigate]);
  useEffect(() => {
    if (ready && wantAdmin && user?.role !== "admin") setError("Prijavi se admin računom za pristup panelu.");
  }, [ready, wantAdmin, user]);

  const finish = (u) => navigate(u.role === "admin" ? "/admin" : "/");

  const onLogin = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError("");
    try { finish(await login(f.get("email").trim(), f.get("password"))); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const onRegister = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError("");
    try { finish(await register(f.get("name").trim(), f.get("email").trim(), f.get("password"))); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const switchTab = (t) => { setTab(t); setError(""); };

  return (
    <>
      <PageLoader ready={ready} />
      <Header variant="minimal" />
      <main className="auth-wrap">
        <div className="auth-card">
          <Mark />

          {user && (
            <div className="logged-in show" id="loggedIn">
              <h2 id="liName">Zdravo, {user.name || user.email}</h2>
              <p id="liMail">{user.email}{user.role === "admin" ? " · admin" : ""}</p>
              <div className="row">
                {user.role === "admin" && <TLink className="cta-btn" id="liAdminBtn" to="/admin">Admin panel</TLink>}
                <TLink className="btn-outline" to="/pretraga">Pogledaj nekretnine</TLink>
                <button className="btn-outline" id="logoutBtn" type="button" onClick={logout}>Odjavi se</button>
              </div>
              <FavList />
            </div>
          )}

          {ready && !user && (
            <div id="authForms">
              <div className="auth-tabs" role="tablist">
                <button className={"auth-tab" + (tab === "login" ? " on" : "")} id="tabLogin" type="button" role="tab"
                  aria-selected={tab === "login"} onClick={() => switchTab("login")}>Prijava</button>
                <button className={"auth-tab" + (tab === "reg" ? " on" : "")} id="tabReg" type="button" role="tab"
                  aria-selected={tab === "reg"} onClick={() => switchTab("reg")}>Registracija</button>
              </div>

              <p className={"auth-err" + (error ? " show" : "")} id="authErr">{error}</p>

              {tab === "login" ? (
                <form id="loginForm" onSubmit={onLogin}>
                  <div className="form-field">
                    <label htmlFor="lMail">Email</label>
                    <input id="lMail" name="email" type="email" required autoComplete="email" />
                  </div>
                  <div className="form-field">
                    <label htmlFor="lPass">Lozinka</label>
                    <input id="lPass" name="password" type="password" required autoComplete="current-password" />
                  </div>
                  <button className="form-submit" type="submit" disabled={busy}>Prijavi se →</button>
                </form>
              ) : (
                <form id="regForm" onSubmit={onRegister}>
                  <div className="form-field">
                    <label htmlFor="rName">Ime i prezime</label>
                    <input id="rName" name="name" type="text" required autoComplete="name" />
                  </div>
                  <div className="form-field">
                    <label htmlFor="rMail">Email</label>
                    <input id="rMail" name="email" type="email" required autoComplete="email" />
                  </div>
                  <div className="form-field">
                    <label htmlFor="rPass">Lozinka (min. 8 znakova)</label>
                    <input id="rPass" name="password" type="password" required minLength="8" autoComplete="new-password" />
                  </div>
                  <button className="form-submit" type="submit" disabled={busy}>Napravi račun →</button>
                </form>
              )}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
