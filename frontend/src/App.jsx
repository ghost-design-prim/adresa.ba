import { useEffect, useLayoutEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Admin, { NoAccess } from "./pages/Admin.jsx";
import Homepage from "./pages/Homepage.jsx";
import Kontakt from "./pages/Kontakt.jsx";
import NotFound from "./pages/NotFound.jsx";
import Oglas from "./pages/Oglas.jsx";
import ONama from "./pages/ONama.jsx";
import Postavke from "./pages/Postavke.jsx";
import Pretraga from "./pages/Pretraga.jsx";
import Prijava from "./pages/Prijava.jsx";
import Prodaj from "./pages/Prodaj.jsx";
import Provizija from "./pages/Provizija.jsx";
import Razgledi from "./pages/Razgledi.jsx";
import Sacuvano from "./pages/Sacuvano.jsx";

// Old links to the static HTML pages keep working.
const LEGACY = {
  "/Adresa-Homepage.html": "/", "/Adresa-Pretraga.html": "/pretraga", "/Adresa-Prodaj.html": "/prodaj",
  "/Adresa-O-Nama.html": "/o-nama", "/Adresa-Kontakt.html": "/kontakt", "/Adresa-Provizija.html": "/provizija",
  "/Adresa-Prijava.html": "/prijava", "/Adresa-Admin.html": "/admin", "/Adresa-Sacuvano.html": "/sacuvano",
  "/Adresa-Razgledi.html": "/razgledi", "/Adresa-Postavke.html": "/postavke",
};

function LegacyOglas() {
  const { search } = useLocation();
  const p = new URLSearchParams(search);
  if (p.get("new") === "1") return <Navigate to="/oglas/novi" replace />;
  const id = p.get("id");
  return <Navigate to={id ? `/oglas/${encodeURIComponent(id)}${p.get("edit") === "1" ? "?edit=1" : ""}` : "/pretraga"} replace />;
}

/** Content above a #section can still grow for a moment (listings arriving): keep the section in view
 *  for a second, unless the visitor scrolls on their own. */
function keepInView(el) {
  let stop = false;
  const end = () => { stop = true; ro.disconnect(); };
  const ro = new ResizeObserver(() => { if (!stop) el.scrollIntoView(); });
  ro.observe(document.body);
  const t = setTimeout(end, 1200);
  const opts = { once: true, passive: true };
  ["wheel", "touchstart", "keydown", "mousedown"].forEach((ev) => window.addEventListener(ev, end, opts));
  return () => { clearTimeout(t); end(); ["wheel", "touchstart", "keydown", "mousedown"].forEach((ev) => window.removeEventListener(ev, end)); };
}

/** After each page change: fade back in, then go to the top (or to the #section in the link). */
function PageChange() {
  const { pathname, search, hash, key } = useLocation();
  // keyed on every navigation, even to the address already open (a second click on the same link):
  // otherwise the fade-out that TLink starts is never undone and the page stays blank
  useLayoutEffect(() => {
    document.body.classList.remove("page-exit");
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) { el.scrollIntoView(); return keepInView(el); }
    }
    window.scrollTo(0, 0);
  }, [pathname, search, hash, key]);
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  }, []);
  return null;
}

export default function App() {
  const { pathname, state } = useLocation();
  return (
    <>
      <PageChange />
      <div className={"page-root" + (state?.instant ? " no-fade" : "")} key={pathname}>
        <Routes>
          <Route path="/" element={<Homepage />} />
          <Route path="/pretraga" element={<Pretraga />} />
          <Route path="/oglas/novi" element={<Oglas isNew />} />
          <Route path="/oglas/:id" element={<Oglas />} />
          <Route path="/prodaj" element={<Prodaj />} />
          <Route path="/o-nama" element={<ONama />} />
          <Route path="/kontakt" element={<Kontakt />} />
          <Route path="/provizija" element={<Provizija />} />
          <Route path="/prijava" element={<Prijava />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/nema-pristupa" element={<NoAccess />} />
          <Route path="/sacuvano" element={<Sacuvano />} />
          <Route path="/razgledi" element={<Razgledi />} />
          <Route path="/postavke" element={<Postavke />} />
          <Route path="/Adresa-Oglas.html" element={<LegacyOglas />} />
          {Object.entries(LEGACY).map(([from, to]) => (
            <Route key={from} path={from} element={<Navigate to={to + window.location.search} replace />} />
          ))}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </div>
    </>
  );
}
