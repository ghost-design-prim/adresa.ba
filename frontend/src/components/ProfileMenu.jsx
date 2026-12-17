import { useEffect, useRef, useState } from "react";
import { useAuth } from "../lib/auth.jsx";
import TLink, { useTransitionNav } from "./TLink.jsx";
import useOrigin from "../lib/useOrigin.js";

export default function ProfileMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const btn = useRef(null);
  const menu = useRef(null);
  useOrigin(open, btn, menu);
  const go = useTransitionNav();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("click", onDoc);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("click", onDoc); window.removeEventListener("keydown", onKey); };
  }, [open]);

  // the Google photo when there is one; the outline icon otherwise, or if the photo doesn't load
  const [broken, setBroken] = useState(null);
  const photo = user?.picture && user.picture !== broken ? user.picture : null;

  const onBtn = () => (user ? setOpen(!open) : go("/prijava"));

  return (
    <div className={"ppro" + (open ? " open" : "")} id="pPro" ref={wrap}>
      <button ref={btn} className={"ppro-btn" + (user ? " logged" : "") + (photo ? " has-photo" : "")} id="pProBtn" aria-label={user ? "Profil" : "Prijava"}
        aria-haspopup="menu" aria-expanded={open} onClick={onBtn}>
        {photo ? (
          // the Google profile photo; no-referrer, as Google's photo host can refuse requests that send one
          <img className="ppro-photo" src={photo} alt="" referrerPolicy="no-referrer" draggable="false"
            onError={() => setBroken(photo)} />
        ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4,8.2 L4,4 L8.2,4" /><path d="M15.8,4 L20,4 L20,8.2" />
          <path d="M4,15.8 L4,20 L8.2,20" /><path d="M20,15.8 L20,20 L15.8,20" />
          <circle cx="12" cy="10.2" r="2.5" />
          <path d="M7.8,17.4 C8.6,15 10.1,13.8 12,13.8 C13.9,13.8 15.4,15 16.2,17.4" />
        </svg>
        )}
      </button>
      {user && (
        <div ref={menu} className="ppro-menu" id="pProMenu" role="menu" aria-label="Profil meni">
          <div className="ppro-head">
            <p className="ppro-name">{user.name || "Profil"}</p>
            <p className="ppro-mail">{user.email}</p>
          </div>
          <TLink className="ppro-item" to="/sacuvano" role="menuitem">
            <svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
            <span>Sačuvane nekretnine</span>
          </TLink>
          <TLink className="ppro-item" to="/razgledi" role="menuitem">
            <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /></svg>
            <span>Moji razgledi</span>
          </TLink>
          <div className="ppro-item is-off" role="menuitem" aria-disabled="true">
            <svg viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></svg>
            <span>Moje nekretnine</span><em>USKORO</em>
          </div>
          <TLink className="ppro-item" to="/postavke" role="menuitem">
            <svg viewBox="0 0 24 24"><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3" /><circle cx="4" cy="12" r="2" /><circle cx="12" cy="10" r="2" /><circle cx="20" cy="14" r="2" /></svg>
            <span>Postavke</span>
          </TLink>
          {user.role && (  /* owner, super admin, admin; the server checks again on every admin call */
            <TLink className="ppro-item" to="/admin" role="menuitem">
              <svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 4.4-2.9 8.2-7 10-4.1-1.8-7-5.6-7-10V6z" /></svg>
              <span>Admin stranica</span>
            </TLink>
          )}
          <button className="ppro-item ppro-out" type="button" role="menuitem" onClick={() => { setOpen(false); logout(); }}>
            <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
            <span>Odjavi se</span>
          </button>
        </div>
      )}
    </div>
  );
}
