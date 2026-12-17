import css from "../styles/pages/sacuvano.css?inline";
import Header from "../components/Header.jsx";
import ListingCard from "../components/ListingCard.jsx";
import TLink from "../components/TLink.jsx";
import { useFavoriteListings } from "../lib/favorites.jsx";
import { Handoff, SkelCards } from "../components/Skeleton.jsx";
import usePageStyle from "../lib/usePageStyle.js";

export default function Sacuvano() {
  usePageStyle(css, "Sačuvano — Adresa");
  const list = useFavoriteListings();
  const n = list?.length ?? 0;
  return (
    <>
      <Header />
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">Tvoj izbor</p>
          <h1>Sačuvane nekretnine</h1>
        </div>
      </section>

      <main className="saved">
        <div className="wrap">
          <p className="saved-count" id="savedCount">
            {n ? n + (n === 1 ? " SAČUVANA NEKRETNINA" : " SAČUVANE NEKRETNINE") : ""}
          </p>
          <Handoff loading={list === null} skeleton={<div className="listing-grid"><SkelCards n={4} /></div>}>
          <div className="listing-grid" id="savedGrid">
            {list?.map((l) => <ListingCard key={l.id} listing={l} badge={false} onUnfav={() => {}} />)}
            {list && !n && (
              <div className="empty-state" style={{ gridColumn: "1/-1" }}>
                <p>Još nema sačuvanih nekretnina.<br />Dodirni ♥ na bilo kojem oglasu i pojavit će se ovdje.</p>
                <TLink className="cta-btn" to="/pretraga">Pogledaj nekretnine</TLink>
              </div>
            )}
          </div>
          </Handoff>
        </div>
      </main>
    </>
  );
}
