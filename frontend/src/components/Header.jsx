import Glide from "./Glide.jsx";
import Mark from "./Mark.jsx";
import ProfileMenu from "./ProfileMenu.jsx";
import ThemeToggle from "./ThemeToggle.jsx";
import TLink from "./TLink.jsx";

const LINKS = [
  { key: "kupi", to: "/pretraga", label: "Kupi" },
  { key: "najam", to: "/pretraga?deal=najam", label: "Najam" },
  { key: "prodaj", to: "/prodaj", label: "Prodaj" },
  { key: "how", to: "/#how", label: "Kako radi" },
  { key: "o-nama", to: "/o-nama", label: "O nama" },
];

/** The site header. variant "minimal" (login page) has no menu links and no "Objavi" button. */
export default function Header({ active, variant = "full", onBrandClick, brandRef, brandClass = "", howHref, ctaHref }) {
  const brand = (
    <>
      <Mark />
      <span>adresa</span>
    </>
  );
  return (
    <header className="nav">
      <div className="wrap nav-row">
        {onBrandClick ? (
          <a className={"brand " + brandClass} id="navBrand" ref={brandRef} href="/" aria-label="Adresa — početna strana"
            onClick={(e) => { e.preventDefault(); onBrandClick(); }}>{brand}</a>
        ) : (
          <TLink className="brand" to="/" aria-label="Adresa — početna strana">{brand}</TLink>
        )}
        {variant === "full" && (
          <nav className="nav-links">
            <Glide active={active} kind="nav" memory="topbar" />
            {LINKS.map((l) => {
              if (l.key === active) return <a key={l.key} href="#" className="active" onClick={(e) => e.preventDefault()}>{l.label}</a>;
              if (l.key === "how" && howHref) return <a key={l.key} href={howHref}>{l.label}</a>;
              return <TLink key={l.key} to={l.to} instant>{l.label}</TLink>;
            })}
          </nav>
        )}
        <div className="nav-right">
          <ThemeToggle />
          {variant === "full" && (ctaHref
            ? <a className="cta-btn" href={ctaHref}>Objavi nekretninu</a>
            : <TLink className="cta-btn" to="/prodaj">Objavi nekretninu</TLink>)}
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
