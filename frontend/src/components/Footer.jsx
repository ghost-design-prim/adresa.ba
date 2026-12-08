import Mark from "./Mark.jsx";
import TLink from "./TLink.jsx";
import { VERSION, versionLabel } from "../lib/version.js";

const LINKS = [
  { key: "o-nama", to: "/o-nama", label: "O nama" },
  { key: "kontakt", to: "/kontakt", label: "Kontakt" },
  { key: "provizija", to: "/provizija", label: "Provizija" },
  { key: "prijava", to: "/prijava", label: "Prijava" },
];

export default function Footer({ active, brandLink = true }) {
  const brand = <><Mark /><span>adresa</span></>;
  return (
    <footer>
      <div className="wrap">
        <div className="foot-top">
          <div className="foot-brand">
            {brandLink ? <TLink className="brand" to="/">{brand}</TLink> : <div className="brand">{brand}</div>}
            <p>Fer cijena. Prava adresa.</p>
          </div>
          <div className="foot-links">
            {LINKS.map((l) => l.key === active
              ? <a key={l.key} href="#" className="active" onClick={(e) => e.preventDefault()}>{l.label}</a>
              : <TLink key={l.key} to={l.to}>{l.label}</TLink>)}
          </div>
        </div>
        <div className="foot-bottom">
          <span>© 2026 ADRESA — SARAJEVO · <span title={`v${VERSION}`}>{versionLabel().toUpperCase()}</span></span>
          <span>NE POSJEDUJEMO NEKRETNINE · SAMO POVEZUJEMO</span>
        </div>
      </div>
    </footer>
  );
}
