import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import css from "../styles/pages/prijava.css?inline";
import GoogleButton, { SIGN_IN_ERRORS } from "../components/GoogleButton.jsx";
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
  const { user, ready, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState(() => SIGN_IN_ERRORS[new URLSearchParams(window.location.search).get("error")] || "");

  // a failed sign-in lands on /prijava?error=…: drop it from the address once shown
  useEffect(() => {
    if (window.location.search) navigate("/prijava", { replace: true });
  }, [navigate]);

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
              <p id="liMail">{user.email}</p>
              <div className="row">
                <TLink className="btn-outline" to="/pretraga">Pogledaj nekretnine</TLink>
                <button className="btn-outline" id="logoutBtn" type="button" onClick={logout}>Odjavi se</button>
              </div>
              <FavList />
            </div>
          )}

          {ready && !user && (
            <div id="authForms" className="auth-google">
              <h2>Prijava</h2>
              <p className="auth-lead">Prijavi se ili napravi račun jednim klikom, svojim Google računom. Sačuvane nekretnine
                i razgledi tada te prate na svakom uređaju.</p>
              <p className={"auth-err" + (error ? " show" : "")} id="authErr">{error}</p>
              <GoogleButton next="/" onError={setError} />
            </div>
          )}
        </div>
      </main>
    </>
  );
}
