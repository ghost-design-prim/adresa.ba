import { useState } from "react";
import css from "../styles/pages/kontakt.css?inline";
import { LinkPhone, LockedEmail, SignInToSend } from "../components/FormAccount.jsx";
import Footer from "../components/Footer.jsx";
import Header from "../components/Header.jsx";
import Mark from "../components/Mark.jsx";
import PageLoader from "../components/PageLoader.jsx";
import Select from "../components/Select.jsx";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { SkelGate } from "../components/Skeleton.jsx";
import usePageStyle from "../lib/usePageStyle.js";

const TOPICS = ["Kupovina", "Prodaja", "Saradnja", "Ostalo"].map((t) => ({ value: t, label: t }));

export default function Kontakt() {
  usePageStyle(css, "Kontakt — Adresa", "Pitanje o nekretnini, prodaji ili saradnji? Odgovaramo u roku od 24 sata, radnim danima obično mnogo brže.");
  const { user, ready } = useAuth();
  const [topic, setTopic] = useState("Kupovina");
  const [sent, setSent] = useState(false);
  const [sentPhone, setSentPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const phone = f.get("phone").trim();
    setBusy(true); setError("");
    try {
      await api.post("/api/leads", {
        source: "Kontakt", name: f.get("name").trim(), phone,  // the email is the account's (server side)
        info: `${topic} — ${f.get("msg").trim()}`,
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
      <Header />
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">Kontakt</p>
          <h1>Tu smo — javi se.</h1>
          <p className="lead">Pitanje o nekretnini, prodaji ili saradnji? Odgovaramo u roku od 24 sata, radnim danima obično mnogo brže.</p>
        </div>
      </section>

      <section className="contact-body">
        <div className="wrap contact-grid">

          <div className="contact-info">
            <div className="info-row">
              <p className="info-k">Email</p>
              <a className="info-v" href="mailto:zdravo@adresa.ba">zdravo@adresa.ba</a>
              <p className="info-sub">Za sva pitanja — kupovina, prodaja, saradnja</p>
            </div>
            <div className="info-row">
              <p className="info-k">Telefon</p>
              <p className="info-v">+387 33 000 000</p>
              <p className="info-sub">Pon–pet, 9:00–17:00</p>
            </div>
            <div className="info-row">
              <p className="info-k">Adresa</p>
              <p className="info-v">Sarajevo, Centar</p>
              <p className="info-sub">Sastanci po dogovoru</p>
            </div>
            <div className="map-block">
              <div className="map-visual">
                <div className="map-pin">
                  <svg viewBox="0 0 24 24" fill="none"><path d="M12 21s-7-7.5-7-12a7 7 0 0 1 14 0c0 4.5-7 12-7 12z" fill="#B85C34" stroke="#B85C34" /><circle cx="12" cy="9" r="2.6" fill="#F7F2E9" /></svg>
                </div>
              </div>
              <p className="map-caption">Sarajevo, Centar · tačna adresa po dogovoru</p>
            </div>
          </div>

          <div className="form-card">
            <h2>Pošalji poruku</h2>
            {!ready && <SkelGate />}
            {ready && !user && <SignInToSend next="/kontakt" />}
            {user && (
            <form id="contactForm" onSubmit={submit} style={sent ? { display: "none" } : undefined}>
              <div className="form-field">
                <label htmlFor="cName">Ime i prezime</label>
                <input id="cName" name="name" type="text" required autoComplete="name" defaultValue={user.name || ""} />
              </div>
              <LockedEmail id="cMail" />
              <div className="form-field">
                <label htmlFor="cPhone">Telefon</label>
                <input id="cPhone" name="phone" type="tel" required autoComplete="tel" placeholder="+387 6x xxx xxx" defaultValue={user.phone || ""} />
              </div>
              <div className="form-field">
                <label htmlFor="cTopic">Tema</label>
                <Select id="cTopic" value={topic} onChange={setTopic} options={TOPICS} />
              </div>
              <div className="form-field">
                <label htmlFor="cMsg">Poruka</label>
                <textarea id="cMsg" name="msg" required></textarea>
              </div>
              <button className="form-submit" type="submit" disabled={busy}>Pošalji →</button>
              {error && <p className="form-note form-error">{error}</p>}
              <p className="form-note">Odgovaramo u roku od 24 sata.</p>
            </form>
            )}
            <div className={"success" + (sent ? " show" : "")} id="contactSuccess">
              <Mark />
              <h3>Poruka primljena</h3>
              <p>Hvala! Javit ćemo se u roku od 24 sata.</p>
              {sent && <LinkPhone phone={sentPhone} />}
            </div>
          </div>

        </div>
      </section>
      <Footer active="kontakt" />
    </>
  );
}
