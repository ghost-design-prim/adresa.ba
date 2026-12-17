import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import css from "../styles/pages/pretraga.css?inline";
import Footer from "../components/Footer.jsx";
import Header from "../components/Header.jsx";
import ListingCard from "../components/ListingCard.jsx";
import Select from "../components/Select.jsx";
import TLink from "../components/TLink.jsx";
import { api } from "../lib/api.js";
import { LOC_OPTIONS, PRICE_RENT, PRICE_SALE, TYPE_OPTIONS } from "../lib/options.js";
import Glide from "../components/Glide.jsx";
import { Handoff, SkelCards } from "../components/Skeleton.jsx";
import usePageStyle from "../lib/usePageStyle.js";

const SORT_OPTIONS = [
  { value: "default", label: "Preporučeno" },
  { value: "price-asc", label: "Cijena, najniža prvo" },
  { value: "price-desc", label: "Cijena, najviša prvo" },
  { value: "m2-desc", label: "Najveća površina" },
];
const valid = (opts, v) => (opts.some((o) => o.value === v) ? v : "any");

export default function Pretraga() {
  usePageStyle(css, "Pretraga — Adresa", "Stanovi, kuće i poslovni prostori na prodaju i za najam u Sarajevu. Filtriraj po lokaciji, cijeni i tipu.");
  const [params] = useSearchParams();
  const initialDeal = params.get("deal") === "najam" ? "najam" : "prodaja";
  const [deal, setDeal] = useState(initialDeal);
  const [loc, setLoc] = useState(valid(LOC_OPTIONS, params.get("loc")));
  const [priceP, setPriceP] = useState(initialDeal === "prodaja" ? valid(PRICE_SALE, params.get("price")) : "any");
  const [priceR, setPriceR] = useState(initialDeal === "najam" ? valid(PRICE_RENT, params.get("price")) : "any");
  const [type, setType] = useState(valid(TYPE_OPTIONS, params.get("type")));
  const [sort, setSort] = useState("default");
  const fields = (d = deal) => ({ deal: d, loc, price: d === "najam" ? priceR : priceP, type });
  const [query, setQuery] = useState(() => fields());
  const [list, setList] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const p = new URLSearchParams({ deal: query.deal });
    if (query.loc !== "any") p.set("mun", query.loc);
    if (query.type !== "any") p.set("type", query.type);
    if (query.price !== "any") {
      const [min, max] = query.price.split("-");
      p.set("min_price", min);
      p.set("max_price", max);
    }
    if (sort !== "default") p.set("sort", sort);
    let alive = true;
    api.get("/api/listings?" + p).then((r) => { if (alive) { setList(r); setError(""); } })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [query, sort]);

  const search = () => setQuery(fields());
  const changeDeal = (d) => { setDeal(d); setQuery(fields(d)); };

  // Kupi / Najam in the top bar link to this same page: follow the address when they're clicked here
  const { key: navKey } = useLocation();
  const urlDeal = params.get("deal") === "najam" ? "najam" : "prodaja";
  const firstNav = useRef(navKey);
  useEffect(() => {
    if (navKey === firstNav.current) return;
    if (urlDeal !== deal) changeDeal(urlDeal);
  }, [navKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const resetAll = () => {
    setLoc("any"); setPriceP("any"); setPriceR("any"); setType("any"); setSort("default");
    setQuery({ deal, loc: "any", price: "any", type: "any" });
  };

  const active = query.loc !== "any" || query.price !== "any" || query.type !== "any";
  const n = list?.length ?? 0;
  const title = list === null ? "Sve nekretnine"
    : active ? `Rezultati (${n})` : `${deal === "najam" ? "Najam" : "Prodaja"} (${n})`;
  const showReset = active || sort !== "default";

  return (
    <>
      <Header active={deal === "najam" ? "najam" : "kupi"} />

      <section className="search-head">
        <div className="wrap">
          <p className="crumb"><TLink to="/">← Početna</TLink></p>
          <h1>Pronađi svoju adresu</h1>
          <div className="deal-toggle" role="tablist" aria-label="Vrsta oglasa">
            <Glide active={deal} />
            {[["prodaja", "Kupovina"], ["najam", "Najam"]].map(([d, label]) => (
              <button key={d} type="button" className={"deal-btn" + (deal === d ? " on" : "")} aria-selected={deal === d}
                onClick={() => changeDeal(d)}>{label}</button>
            ))}
          </div>
          <div className="search">
            <div className="search-field">
              <label htmlFor="locSel">Lokacija</label>
              <Select id="locSel" value={loc} onChange={setLoc} options={LOC_OPTIONS} onEnter={search} />
            </div>
            {deal === "najam" ? (
              <div className="search-field" id="priceFieldR">
                <label htmlFor="priceSelR">Cijena</label>
                <Select id="priceSelR" value={priceR} onChange={setPriceR} options={PRICE_RENT} onEnter={search} />
              </div>
            ) : (
              <div className="search-field" id="priceFieldP">
                <label htmlFor="priceSel">Cijena</label>
                <Select id="priceSel" value={priceP} onChange={setPriceP} options={PRICE_SALE} onEnter={search} />
              </div>
            )}
            <div className="search-field">
              <label htmlFor="typeSel">Tip</label>
              <Select id="typeSel" value={type} onChange={setType} options={TYPE_OPTIONS} onEnter={search} />
            </div>
            <button className="search-go" id="searchGo" onClick={search}>Pretraži →</button>
          </div>
        </div>
      </section>

      <main className="results">
        <div className="wrap">
          <div className="sec-head">
            <h2 id="resultsTitle" aria-live="polite">{title}</h2>
            <div className="results-tools">
              <Select id="sortSel" pill value={sort} onChange={setSort} options={SORT_OPTIONS} ariaLabel="Sortiraj rezultate" />
              <a className="reset-link" id="resetLink" hidden={!showReset} onClick={resetAll}>Poništi ✕</a>
            </div>
          </div>
          <Handoff loading={list === null && !error} skeleton={<div className="listing-grid"><SkelCards n={8} /></div>}>
            <div className="listing-grid" id="listingGrid">
              {error && <div className="empty-state"><p>{error}</p></div>}
              {list?.map((l) => <ListingCard key={l.id} listing={l} />)}
              {list && !list.length && (
                <div className="empty-state">
                  <p>Nema nekretnina za ove filtere — probaj proširiti pretragu.</p>
                  <button className="reset-btn" id="emptyReset" onClick={resetAll}>Poništi filtere</button>
                </div>
              )}
            </div>
          </Handoff>
        </div>
      </main>

      <Footer />
    </>
  );
}
