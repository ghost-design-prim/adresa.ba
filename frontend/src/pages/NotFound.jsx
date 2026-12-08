import css from "../styles/pages/oglas.css?inline";
import Footer from "../components/Footer.jsx";
import Header from "../components/Header.jsx";
import TLink from "../components/TLink.jsx";
import usePageStyle from "../lib/usePageStyle.js";

export default function NotFound() {
  usePageStyle(css, "Stranica nije pronađena — Adresa");
  return (
    <>
      <Header />
      <div className="nf show">
        <h1>Stranica nije pronađena</h1>
        <p>Možda je link pogrešan ili stranica više ne postoji.</p>
        <TLink className="cta-btn" to="/">Na početnu</TLink>
      </div>
      <Footer />
    </>
  );
}
