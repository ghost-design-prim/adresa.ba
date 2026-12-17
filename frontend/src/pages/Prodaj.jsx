import { useState } from "react";
import css from "../styles/pages/prodaj.css?inline";
import { LinkPhone, LockedEmail, SignInToSend } from "../components/FormAccount.jsx";
import Footer from "../components/Footer.jsx";
import Header from "../components/Header.jsx";
import Mark from "../components/Mark.jsx";
import PageLoader from "../components/PageLoader.jsx";
import Select from "../components/Select.jsx";
import TLink from "../components/TLink.jsx";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { SkelGate } from "../components/Skeleton.jsx";
import usePageStyle from "../lib/usePageStyle.js";

const opts = (a) => a.map((t) => ({ value: t, label: t }));
const WANT = opts(["Prodati", "Iznajmiti"]);
const TIP = opts(["Stan", "Kuća", "Poslovni prostor"]);
const MUN = opts(["Stari Grad", "Centar", "Novo Sarajevo", "Novi Grad", "Ilidža", "Vogošća"]);

export default function Prodaj() {
  usePageStyle(css, "Prodaj — Adresa", "Prodaj ili izdaj nekretninu u Sarajevu uz profesionalne fotografije, fer procjenu cijene i jasnu proviziju.");
  const { user, ready } = useAuth();
  const [want, setWant] = useState("Prodati");
  const [tip, setTip] = useState("Stan");
  const [mun, setMun] = useState("Stari Grad");
  const [sent, setSent] = useState(false);
  const [sentPhone, setSentPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const price = f.get("price").trim();
    const phone = f.get("phone").trim();
    setBusy(true); setError("");
    try {
      await api.post("/api/leads", {
        source: "Prodaj", name: f.get("name").trim(), phone,  // the email is the account's (server side)
        info: `${want} · ${tip}, ${mun}, ${f.get("m2")} m², ${f.get("rooms")} soba` + (price ? `, očekivano ${price} KM` : ""),
      });
      setSentPhone(phone);
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageLoader />
      <Header active="prodaj" ctaHref="#forma" />
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">Prodaj</p>
          <h1>Prodaj ili iznajmi po pravoj cijeni. Bez cirkusa.</h1>
          <p className="lead">Mi fotografišemo, procijenimo prema stvarnim prodajama u tvom kvartu i vodimo posao do primopredaje. Ti platiš proviziju — tek kad se posao zaključi.</p>
          <div className="hero-btns">
            <a className="cta-btn" href="#forma">Pošalji detalje →</a>
            <a className="btn-outline" href="#proces">Kako ide proces</a>
          </div>
        </div>
      </section>

      <section className="why">
        <div className="wrap">
          <h2 className="sec-title">Zašto prodavati na Adresi</h2>
          <div className="why-grid">
            <div className="why-card">
              <p className="num">01</p>
              <h3>Vidik — besplatno</h3>
              <p>Naš fotograf dolazi kod tebe. Svaka soba, mjere, video obilazak. Trošak je naš — i ostaje naš čak i ako se nekretnina ne proda.</p>
            </div>
            <div className="why-card">
              <p className="num">02</p>
              <h3>Cijena koja prodaje</h3>
              <p>Precijenjeno stoji mjesecima. Potcijenjeno je tvoj gubitak. Dobiješ procjenu zasnovanu na stvarnim prodajama u kvartu — s računom na stolu.</p>
            </div>
            <div className="why-card">
              <p className="num">03</p>
              <h3>0 KM dok se ne proda</h3>
              <p>Bez naknade za objavu, bez pretplate, bez avansa. Jedina naplata je 3% po zaključenju. <TLink to="/provizija">Izračunaj unaprijed →</TLink></p>
            </div>
          </div>
        </div>
      </section>

      <section className="steps" id="proces">
        <div className="wrap">
          <h2 className="sec-title">Kako ide proces</h2>
          <div className="step-grid">
            <div className="step">
              <p className="num">01</p>
              <h3>Pošalji detalje</h3>
              <p>Osnovni podaci kroz formu ispod. Javimo se u roku od 24 sata — bez obaveze.</p>
            </div>
            <div className="step">
              <p className="num">02</p>
              <h3>Vidik i procjena</h3>
              <p>Dogovorimo termin, fotografišemo, i dobiješ preporučenu cijenu s podacima kvarta.</p>
            </div>
            <div className="step">
              <p className="num">03</p>
              <h3>Objava i razgledi</h3>
              <p>Oglas ide na platformu. Mi koordiniramo razglede s ozbiljnim, provjerenim kupcima.</p>
            </div>
            <div className="step">
              <p className="num">04</p>
              <h3>Zaključenje</h3>
              <p>Papirologija i primopredaja uz našu podršku. Provizija se naplaćuje tek kad sredstva sjednu.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="prices">
        <div className="wrap">
          <h2 className="sec-title">Orijentacione cijene po opštinama</h2>
          <p className="note">Prosjek nedavnih prodaja, KM po m². Tačna procjena zavisi od stanja, sprata i orijentacije — nju dobiješ nakon Vidik termina, besplatno.</p>
          <div className="price-grid">
            <div className="price-item"><p className="big">3.600</p><p className="lbl">Centar</p></div>
            <div className="price-item"><p className="big">3.250</p><p className="lbl">Stari Grad</p></div>
            <div className="price-item"><p className="big">3.100</p><p className="lbl">Novo Sarajevo</p></div>
            <div className="price-item"><p className="big">2.650</p><p className="lbl">Novi Grad</p></div>
            <div className="price-item"><p className="big">2.400</p><p className="lbl">Ilidža</p></div>
            <div className="price-item"><p className="big">2.250</p><p className="lbl">Vogošća</p></div>
          </div>
        </div>
      </section>

      <section className="forma" id="forma">
        <div className="wrap forma-grid">
          <div className="forma-copy">
            <h2 className="sec-title">Pošalji detalje</h2>
            <p>Bez obaveze — pošalji osnovne podatke o nekretnini, a mi se javimo u roku od 24 sata da dogovorimo besplatan Vidik termin i procjenu.</p>
            <p>Draže ti je direktno? Piši na <a className="mail" href="mailto:zdravo@adresa.ba">zdravo@adresa.ba</a></p>
          </div>
          <div className="form-card">
            <h2>Tvoja nekretnina</h2>
            {!ready && <SkelGate />}
            {ready && !user && <SignInToSend next="/prodaj#forma" />}
            {user && (
            <form id="prodajForm" onSubmit={submit} style={sent ? { display: "none" } : undefined}>
              <div className="form-row">
                <div className="form-field">
                  <label htmlFor="pDeal">Želim</label>
                  <Select id="pDeal" value={want} onChange={setWant} options={WANT} />
                </div>
                <div className="form-field">
                  <label htmlFor="pTip">Tip</label>
                  <Select id="pTip" value={tip} onChange={setTip} options={TIP} />
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="pMun">Opština</label>
                <Select id="pMun" value={mun} onChange={setMun} options={MUN} />
              </div>
              <div className="form-row">
                <div className="form-field">
                  <label htmlFor="pM2">Površina (m²)</label>
                  <input id="pM2" name="m2" type="number" min="10" required />
                </div>
                <div className="form-field">
                  <label htmlFor="pRooms">Broj soba</label>
                  <input id="pRooms" name="rooms" type="number" min="1" required />
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="pPrice">Očekivana cijena, KM (za najam: mjesečno · nije obavezno)</label>
                <input id="pPrice" name="price" type="number" min="0" />
              </div>
              <div className="form-field">
                <label htmlFor="pName">Ime i prezime</label>
                <input id="pName" name="name" type="text" required autoComplete="name" defaultValue={user.name || ""} />
              </div>
              <div className="form-row">
                <LockedEmail id="pMail" />
                <div className="form-field">
                  <label htmlFor="pPhone">Telefon</label>
                  <input id="pPhone" name="phone" type="tel" required autoComplete="tel" defaultValue={user.phone || ""} />
                </div>
              </div>
              <button className="form-submit" type="submit" disabled={busy}>Pošalji →</button>
              {error && <p className="form-note form-error">{error}</p>}
              <p className="form-note">Javimo se u roku od 24 sata. Vidik i procjena su besplatni.</p>
            </form>
            )}
            <div className={"success" + (sent ? " show" : "")} id="prodajSuccess">
              <Mark />
              <h3>Zahtjev primljen</h3>
              <p>Hvala! Javimo se u roku od 24 sata da dogovorimo Vidik termin.</p>
              {sent && <LinkPhone phone={sentPhone} />}
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}
