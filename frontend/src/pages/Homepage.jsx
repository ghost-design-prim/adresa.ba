import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import css from "../styles/pages/homepage.css?inline";
import Footer from "../components/Footer.jsx";
import Header from "../components/Header.jsx";
import ListingCard from "../components/ListingCard.jsx";
import Mark from "../components/Mark.jsx";
import Select from "../components/Select.jsx";
import TLink, { useTransitionNav } from "../components/TLink.jsx";
import { api } from "../lib/api.js";
import { revealSound } from "../lib/sound.js";
import { LOC_OPTIONS, PRICE_RENT, PRICE_SALE, TYPE_OPTIONS } from "../lib/options.js";
import Glide from "../components/Glide.jsx";
import { Handoff, SkelCards } from "../components/Skeleton.jsx";
import usePageStyle from "../lib/usePageStyle.js";

const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// The intro plays once, when a visit starts on the homepage: coming back to it (Kako radi, the logo, Back) skips it.
let introSeen = false;

/** The opening animation (about 1.1 s): corners snap in, the ring pulses, the wordmark opens, then the curtain lifts. */
function Intro({ onHandoff }) {
  // only when the visit starts on the homepage ("default" is the first address the app was opened at)
  const firstPage = useLocation().key === "default";
  const [phase, setPhase] = useState(reduceMotion() || introSeen || !firstPage ? "done" : "idle");
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const reveal = useCallback(() => {
    if (phaseRef.current === "lifting" || phaseRef.current === "done") return;
    introSeen = true;
    revealSound();
    setPhase("lifting");
    onHandoff();
    setTimeout(() => setPhase("done"), 420);
  }, [onHandoff]);

  useEffect(() => {
    if (phase === "done") document.body.classList.remove("intro-lock");
    else document.body.classList.add("intro-lock");
  }, [phase]);
  useEffect(() => () => document.body.classList.remove("intro-lock"), []);

  useEffect(() => {
    if (reduceMotion() || phaseRef.current === "done") return;
    let started = false;
    const timers = [];
    const start = () => {
      if (started) return;
      started = true;
      setPhase((p) => (p === "idle" ? "play" : p));
      timers.push(setTimeout(reveal, 640));
    };
    document.fonts?.ready.then(() => timers.push(setTimeout(start, 60)));
    timers.push(setTimeout(start, 300));
    const onKey = (e) => { if (e.key === "Enter" || e.key === " " || e.key === "Escape") reveal(); };
    window.addEventListener("keydown", onKey);
    return () => { timers.forEach(clearTimeout); window.removeEventListener("keydown", onKey); };
  }, [reveal]);

  const cls = "intro" + (phase === "play" || phase === "lifting" ? " play" : "") +
    (phase === "lifting" ? " lifting" : "") + (phase === "done" ? " done" : "");
  return (
    <div className={cls} id="intro" aria-hidden="true" onClick={reveal}>
      <div className="intro-glow"></div>
      <div className="intro-lockup">
        <div className="intro-markwrap">
          <div className="intro-mark">
            <span className="icorner tl"></span>
            <span className="icorner tr"></span>
            <span className="icorner bl"></span>
            <span className="icorner br"></span>
          </div>
          <div className="intro-ring"></div>
        </div>
        <h1 className="intro-word">adresa</h1>
        <p className="intro-tag">Fer cijena. Prava adresa.</p>
      </div>
    </div>
  );
}

export default function Homepage() {
  usePageStyle(css, "Adresa — Fer cijena. Prava adresa.");
  const go = useTransitionNav();
  const [handoff, setHandoff] = useState(false);
  const [deal, setDeal] = useState("prodaja");
  const [loc, setLoc] = useState("any");
  const [priceP, setPriceP] = useState("any");
  const [priceR, setPriceR] = useState("any");
  const [type, setType] = useState("any");
  const [featured, setFeatured] = useState(null);

  useEffect(() => {
    api.get("/api/listings?featured=true").then(setFeatured).catch(() => setFeatured([]));
  }, []);

  const onHandoff = useCallback(() => setHandoff(true), []);

  // Clicking the logo on the homepage goes back to the top (the intro plays only on the first visit).
  const onBrand = () => {
    window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
  };

  const goSearch = () => {
    const p = new URLSearchParams();
    const price = deal === "najam" ? priceR : priceP;
    if (deal !== "prodaja") p.set("deal", deal);
    if (loc !== "any") p.set("loc", loc);
    if (price !== "any") p.set("price", price);
    if (type !== "any") p.set("type", type);
    const q = p.toString();
    go("/pretraga" + (q ? "?" + q : ""));
  };

  return (
    <>
      <Intro onHandoff={onHandoff} />
      <Header onBrandClick={onBrand} brandClass={handoff ? "handoff" : ""} howHref="#how" />

      <section className="hero">
        <div className="wrap">
          <h1>Fer cijena.<br /><em>Prava adresa.</em></h1>
          <p>Kupi, iznajmi ili prodaj nekretninu u Sarajevu — svaka fotografisana profesionalno, svaka cijena zagarantovana.</p>
          <div className="deal-toggle" role="tablist" aria-label="Vrsta oglasa">
            <Glide active={deal} />
            {[["prodaja", "Kupovina"], ["najam", "Najam"]].map(([d, label]) => (
              <button key={d} type="button" className={"deal-btn" + (deal === d ? " on" : "")} aria-selected={deal === d}
                onClick={() => setDeal(d)}>{label}</button>
            ))}
          </div>
          <div className="search">
            <div className="search-field">
              <label htmlFor="locSel">Lokacija</label>
              <Select id="locSel" value={loc} onChange={setLoc} options={LOC_OPTIONS} onEnter={goSearch} />
            </div>
            {deal === "najam" ? (
              <div className="search-field" id="priceFieldR">
                <label htmlFor="priceSelR">Cijena</label>
                <Select id="priceSelR" value={priceR} onChange={setPriceR} options={PRICE_RENT} onEnter={goSearch} />
              </div>
            ) : (
              <div className="search-field" id="priceFieldP">
                <label htmlFor="priceSel">Cijena</label>
                <Select id="priceSel" value={priceP} onChange={setPriceP} options={PRICE_SALE} onEnter={goSearch} />
              </div>
            )}
            <div className="search-field">
              <label htmlFor="typeSel">Tip</label>
              <Select id="typeSel" value={type} onChange={setType} options={TYPE_OPTIONS} onEnter={goSearch} />
            </div>
            <button className="search-go" id="searchGo" onClick={goSearch}>Pretraži →</button>
          </div>
        </div>
      </section>

      <section className="values">
        <div className="wrap">
          <p className="eyebrow">Zašto Adresa</p>
          <div className="value-grid">
            <div className="value-card">
              <Mark className="vmark mark" />
              <h3>Fer cijena</h3>
              <p>Svaka cijena potkrijepljena tržišnim podacima, ne nagađanjem. Bez nadmudrivanja.</p>
            </div>
            <div className="value-card">
              <Mark className="vmark mark" />
              <h3>Vidik na svaku nekretninu</h3>
              <p>Profesionalne fotografije i video obilazak, prije nego što uopšte odete na licu mjesta.</p>
            </div>
            <div className="value-card">
              <Mark className="vmark mark" />
              <h3>Bez sukoba interesa</h3>
              <p>Ne posjedujemo nijednu nekretninu na platformi. Zarađujemo samo kad vi uspješno zaključite posao.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="listings" id="listings">
        <div className="wrap">
          <div className="sec-head">
            <h2>Istaknute nekretnine</h2>
            <TLink className="see-all" to="/pretraga">Sve nekretnine →</TLink>
          </div>
          <Handoff loading={featured === null} skeleton={<div className="listing-grid"><SkelCards n={4} /></div>}>
            <div className="listing-grid">
              {featured?.map((l) => <ListingCard key={l.id} listing={l} carousel={false} fav={false} />)}
              {featured && !featured.length && (
                <div className="empty-state"><p>Uskoro nove nekretnine.</p></div>
              )}
            </div>
          </Handoff>
        </div>
      </section>

      <section className="how" id="how">
        <div className="wrap">
          <p className="eyebrow">Proces</p>
          <div className="sec-head"><h2>Kako radi</h2></div>
          <div className="step-grid">
            <div className="step">
              <p className="num">01</p>
              <h3>Pretraži</h3>
              <p>Filtriraj po lokaciji, cijeni i tipu. Svaka nekretnina ima stvarne, ažurirane podatke.</p>
            </div>
            <div className="step">
              <p className="num">02</p>
              <h3>Pogledaj Vidik</h3>
              <p>Profesionalne fotografije, mjere, orijentacija — sve prije nego zakažeš razgled.</p>
            </div>
            <div className="step">
              <p className="num">03</p>
              <h3>Zatvori, fer</h3>
              <p>Jasna provizija, jasna cijena. Bez skrivenih troškova na kraju posla.</p>
            </div>
          </div>
        </div>
      </section>

      <Footer brandLink={false} />
    </>
  );
}
