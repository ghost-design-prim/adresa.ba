import { useState } from "react";
import css from "../styles/pages/provizija.css?inline";
import Footer from "../components/Footer.jsx";
import Header from "../components/Header.jsx";
import PageLoader from "../components/PageLoader.jsx";
import TLink from "../components/TLink.jsx";
import usePageStyle from "../lib/usePageStyle.js";

const RATE = 0.03;
const fmt = (n) => Math.round(n).toLocaleString("de-DE") + " KM";

export default function Provizija() {
  usePageStyle(css, "Provizija — Adresa", "Jedna provizija, bez sitnih slova i skrivenih troškova — koliko košta posao preko Adrese.");
  const [price, setPrice] = useState(245000);
  return (
    <>
      <PageLoader />
      <Header />
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">Provizija</p>
          <h1>Jedna provizija. Bez sitnih slova.</h1>
          <p className="lead">3% od prodajne cijene. Plaća prodavac, samo kad se prodaja zaključi. Kupci ne plaćaju ništa — nikad. Za najam: provizija je jedna mjesečna najamnina, i plaća je stanodavac — ne stanar.</p>
        </div>
      </section>

      <section className="calc">
        <div className="wrap">
          <div className="calc-card">
            <h2>Izračunaj unaprijed</h2>
            <p className="calc-k">Prodajna cijena</p>
            <p className="calc-price" id="calcPrice">{fmt(price)}</p>
            <input type="range" id="priceRange" min="50000" max="1000000" step="5000" value={price} onChange={(e) => setPrice(+e.target.value)} aria-label="Prodajna cijena" />
            <div className="range-ends"><span>50.000 KM</span><span>1.000.000 KM</span></div>
            <div className="calc-row">
              <div>
                <p className="calc-k">Provizija (3%)</p>
                <p className="calc-v copper" id="calcFee">{fmt(price * RATE)}</p>
              </div>
              <div>
                <p className="calc-k">Prodavac dobija</p>
                <p className="calc-v green" id="calcNet">{fmt(price * (1 - RATE))}</p>
              </div>
            </div>
            <p className="calc-note">Bez PDV iznenađenja, bez dodatnih naknada. Ovo je cijeli račun.</p>
          </div>
        </div>
      </section>

      <section className="included">
        <div className="wrap">
          <h2 className="sec-title">Šta je uključeno u 3%</h2>
          <ul className="inc-list">
            <li><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>Vidik fotografisanje — svaka soba, profesionalno</li>
            <li><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>Procjena cijene s tržišnim podacima kvarta</li>
            <li><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>Objava i promocija na platformi</li>
            <li><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>Koordinacija razgleda s kupcima</li>
            <li><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>Vođenje kroz papirologiju do primopredaje</li>
            <li><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12" /></svg>Podrška do zaključenja — i poslije</li>
          </ul>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <p className="eyebrow">Šta ne plaćaš</p>
          <div className="band-grid">
            <div className="band-item"><p className="big">0 KM</p><p className="lbl">objava oglasa</p></div>
            <div className="band-item"><p className="big">0 KM</p><p className="lbl">fotografisanje i Vidik</p></div>
            <div className="band-item"><p className="big">0 KM</p><p className="lbl">oglašavanje i promocija</p></div>
            <div className="band-item"><p className="big">0 KM</p><p className="lbl">ako se ne proda</p></div>
          </div>
        </div>
      </section>

      <section className="faq">
        <div className="wrap">
          <h2 className="sec-title">Česta pitanja</h2>
          <div className="faq-list">
            <details>
              <summary>Ko plaća proviziju?</summary>
              <p>Samo prodavac. Kupci na Adresi ne plaćaju proviziju ni bilo kakve naknade — cijena koju vidiš je cijena koju plaćaš.</p>
            </details>
            <details>
              <summary>Kada se provizija naplaćuje?</summary>
              <p>Tek nakon što se kupoprodaja zaključi i sredstva sjednu. Ne unaprijed, ne u ratama, ne "za rezervaciju".</p>
            </details>
            <details>
              <summary>Šta ako se nekretnina ne proda?</summary>
              <p>Ne duguješ ništa. Fotografisanje, objava i promocija ostaju naš trošak — to je naš rizik, ne tvoj.</p>
            </details>
            <details>
              <summary>Kolika je provizija za najam?</summary>
              <p>Jedna mjesečna najamnina, i plaća je stanodavac — nikad stanar. Vidik fotografisanje i objava su uključeni, kao i kod prodaje.</p>
            </details>
            <details>
              <summary>Ima li skrivenih troškova?</summary>
              <p>Ne. Tri posto od prodajne cijene je cijeli iznos. Ako ti bilo ko ikad pomene dodatni trošak, javi nam — to nije naša praksa.</p>
            </details>
          </div>
        </div>
      </section>

      <section className="cta-strip">
        <div className="wrap">
          <TLink className="cta-btn" to="/prodaj">Objavi nekretninu</TLink>
          <TLink className="btn-outline" to="/kontakt">Pitaj nas bilo šta</TLink>
        </div>
      </section>
      <Footer active="provizija" />
    </>
  );
}
