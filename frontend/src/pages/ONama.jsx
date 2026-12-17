import css from "../styles/pages/o-nama.css?inline";
import Footer from "../components/Footer.jsx";
import Header from "../components/Header.jsx";
import Mark from "../components/Mark.jsx";
import PageLoader from "../components/PageLoader.jsx";
import TLink from "../components/TLink.jsx";
import usePageStyle from "../lib/usePageStyle.js";

export default function ONama() {
  usePageStyle(css, "O nama — Adresa", "Adresa je agencija za nekretnine u Sarajevu: fer cijene, profesionalne fotografije i bez sukoba interesa.");
  return (
    <>
      <PageLoader />
      <Header active="o-nama" />
      <section className="about-hero">
        <svg className="hero-mark mark" viewBox="0 0 100 100" aria-hidden="true">
          <path d="M10,32 L10,10 L32,10" /><path d="M68,10 L90,10 L90,32" />
          <path d="M10,68 L10,90 L32,90" /><path d="M90,68 L90,90 L68,90" />
        </svg>
        <div className="wrap">
          <p className="eyebrow">O nama</p>
          <h1>Kupovina doma ne bi smjela biti igra pogađanja.</h1>
          <p className="lead">Adresa je nastala u Sarajevu iz jednostavne frustracije: oglasi s tri mutne fotografije, cijene izvučene iz zraka i provizije koje saznaš tek na kraju. Mi radimo suprotno.</p>
        </div>
      </section>

      <section className="story">
        <div className="wrap story-grid">
          <p>Ne posjedujemo nijednu nekretninu na platformi — i to je namjerno. Kad platforma posjeduje ono što prodaje, njen interes je što viša cijena. Naš interes je uspješan posao za obje strane, jer jedino tada zarađujemo.</p>
          <p>Zato svaku nekretninu fotografišemo profesionalno, svaku cijenu potkrijepimo tržišnim podacima, a proviziju kažemo unaprijed. Ništa revolucionarno — samo ono što je odavno trebalo biti standard.</p>
        </div>
      </section>

      <section className="pull">
        <div className="wrap">
          <p>„Fer nije marketing. Fer je poslovni model."</p>
        </div>
      </section>

      <section className="principles">
        <div className="wrap">
          <h2 className="sec-title">Kako radimo</h2>
          <div className="prin-grid">
            <div className="prin-card">
              <p className="num">01</p>
              <h3>Cijena s pokrićem</h3>
              <p>Svaka procjena se oslanja na stvarne, uporedive prodaje u kvartu — ne na želje ni nagađanja. Prosjek kvarta stoji pored svake cijene, da sam procijeniš.</p>
            </div>
            <div className="prin-card">
              <p className="num">02</p>
              <h3>Vidik, ne tri mutne slike</h3>
              <p>Naš tim fotografiše svaku nekretninu: svaka soba, mjere, orijentacija, stvarno stanje. Znaš šta gledaš prije nego što zakažeš razgled.</p>
            </div>
            <div className="prin-card">
              <p className="num">03</p>
              <h3>Provizija bez sitnih slova</h3>
              <p>Jedna provizija, poznata unaprijed, naplaćena tek kad se posao zaključi. Nema troškova objave, nema iznenađenja na kraju.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap">
          <p className="eyebrow">Na šta se obavezujemo</p>
          <div className="band-grid">
            <div className="band-item">
              <p className="big">0</p>
              <p className="lbl">skrivenih troškova, za kupce i prodavce</p>
            </div>
            <div className="band-item">
              <p className="big">100%</p>
              <p className="lbl">oglasa sa profesionalnim Vidik fotografijama</p>
            </div>
            <div className="band-item">
              <p className="big">1</p>
              <p className="lbl">jasna provizija, dogovorena unaprijed</p>
            </div>
            <div className="band-item">
              <p className="big">6</p>
              <p className="lbl">opština u Sarajevu — za početak</p>
            </div>
          </div>
        </div>
      </section>

      <section className="earn">
        <div className="wrap">
          <div className="earn-panel">
            <h2>
              <Mark />
              Kako zarađujemo
            </h2>
            <p>Jednostavno: procenat od prodajne cijene, samo kada se prodaja zaključi. Prodavac ne plaća objavu, fotografisanje ni oglašavanje. Ako se nekretnina ne proda — ne duguješ nam ništa. Zato nam je u interesu ista stvar kao i tebi: prava cijena i čist, brz posao.</p>
            <TLink className="more-link" to="/provizija">Detalji o proviziji →</TLink>
          </div>
        </div>
      </section>

      <section className="contact">
        <div className="wrap">
          <h2>Razgovarajmo</h2>
          <p className="sub">Pitanje, prijedlog, ili nekretnina koju želiš prodati?</p>
          <a className="mail" href="mailto:zdravo@adresa.ba">zdravo@adresa.ba</a>
          <div className="contact-btns">
            <TLink className="cta-btn" to="/pretraga" style={{display:'inline-block'}}>Pogledaj nekretnine</TLink>
            <TLink className="btn-outline" to="/prodaj">Objavi nekretninu</TLink>
          </div>
        </div>
      </section>
      <Footer active="o-nama" />
    </>
  );
}
