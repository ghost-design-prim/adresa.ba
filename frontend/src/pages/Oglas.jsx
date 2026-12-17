import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import css from "../styles/pages/oglas.css?inline";
import { LinkPhone, LockedEmail, SignInToSend } from "../components/FormAccount.jsx";
import Footer from "../components/Footer.jsx";
import Header from "../components/Header.jsx";
import Mark from "../components/Mark.jsx";
import Select from "../components/Select.jsx";
import TLink from "../components/TLink.jsx";
import { api, photoUrl } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import { useStaff } from "../lib/staff.jsx";
import { useFavorites } from "../lib/favorites.jsx";
import { buildMeta, fmtM2, fmtPrice, gradientsFor, MUN_LABEL, roomsWord, TYPE_LABEL } from "../lib/format.js";
import { cancelViewing, fetchMyViewings, rememberViewing } from "../lib/myViewings.js";
import { MUN_OPTIONS } from "../lib/options.js";
import { favTick } from "../lib/sound.js";
import { DAY_SHORT, dayLabel, dm, fmtTime, isUpcoming, todaySarajevo, addDays, weekday } from "../lib/time.js";
import Glide from "../components/Glide.jsx";
import { Bone, Handoff, SkelGate } from "../components/Skeleton.jsx";
import usePageStyle from "../lib/usePageStyle.js";

const MAX_ACTIVE = 3;
const DEAL_EDIT = [{ value: "prodaja", label: "Prodaja" }, { value: "najam", label: "Najam (mjesečno)" }];
const TYPE_EDIT = [{ value: "stan", label: "Stan" }, { value: "kuca", label: "Kuća" }, { value: "poslovni", label: "Poslovni prostor" }];
const EMPTY = { addr: "", deal: "prodaja", type: "stan", mun: "stari-grad", price: "", m2: "", rooms: "", floor: "", description: "", photo: null, photos: [] };

/* ---------------- lightbox ---------------- */

function Lightbox({ items, start, onClose }) {
  const [idx, setIdx] = useState(start);
  const [instant, setInstant] = useState(true);
  const xRef = useRef(null);
  const thumbs = useRef(null);
  const touchX = useRef(null);

  const nav = useCallback((d) => {
    setInstant(false);
    setIdx((i) => Math.max(0, Math.min(items.length - 1, i + d)));
  }, [items.length]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    xRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onClose(idx);
      else if (e.key === "ArrowRight") { e.preventDefault(); nav(1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); nav(-1); }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [idx, nav, onClose]);

  useEffect(() => {
    thumbs.current?.children[idx]?.scrollIntoView?.({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [idx]);

  const bg = (it) => (it.img ? `url(${it.img})` : it.grad);
  return (
    <div className={"lb" + (items.length < 2 ? " single" : "")} id="lb" role="dialog" aria-modal="true"
      aria-label="Fotografije u punoj veličini"
      onClick={(e) => { if (e.target === e.currentTarget || e.target.classList.contains("lb-slide")) onClose(idx); }}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 40) nav(dx < 0 ? 1 : -1);
      }}>
      <div className="lb-count">
        <Mark />
        <span>VIDIK · <b id="lbCur">{idx + 1}</b> / <b id="lbTot">{items.length}</b></span>
      </div>
      <button ref={xRef} className="lb-x" id="lbX" type="button" aria-label="Zatvori" onClick={() => onClose(idx)}>✕</button>
      <button className="lb-arrow lb-prev" id="lbPrev" type="button" aria-label="Prethodna fotografija" disabled={idx === 0} onClick={() => nav(-1)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="#201A16" strokeWidth="2.5" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <div className="lb-stage">
        <div className="lb-track" id="lbTrack" style={{ transform: `translateX(-${idx * 100}%)`, transition: instant ? "none" : undefined }}>
          {items.map((it, i) => (
            <div className="lb-slide" key={i}>
              {it.img ? <img src={it.img} alt="Fotografija nekretnine" /> : <div className="lb-grad" style={{ background: it.grad }}></div>}
            </div>
          ))}
        </div>
      </div>
      <div className="lb-thumbs" id="lbThumbs" ref={thumbs}>
        {items.map((it, k) => (
          <button key={k} type="button" className={"lb-th" + (k === idx ? " on" : "")} aria-label={`Fotografija ${k + 1}`}
            style={{ backgroundImage: bg(it) }} onClick={() => { setInstant(false); setIdx(k); }}></button>
        ))}
      </div>
      <button className="lb-arrow lb-next" id="lbNext" type="button" aria-label="Sljedeća fotografija" disabled={idx === items.length - 1} onClick={() => nav(1)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="#201A16" strokeWidth="2.5" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
      </button>
    </div>
  );
}

/* ---------------- gallery ---------------- */

function Gallery({ listing, isFav, onFav, favPop, onOpen, trackRef }) {
  const bgs = listing.photos.length ? listing.photos.map((p) => `url(${photoUrl(p.id)})`) : gradientsFor(listing.photo);
  const [cur, setCur] = useState(0);
  const timer = useRef(null);

  const width = () => trackRef.current?.clientWidth || 1;
  const currentIndex = () => Math.round((trackRef.current?.scrollLeft || 0) / width());
  const goTo = (i) => {
    i = Math.max(0, Math.min(bgs.length - 1, i));
    trackRef.current?.scrollTo({ left: i * width(), behavior: "smooth" });
  };
  useEffect(() => {
    const onResize = () => goTo(currentIndex());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });

  const share = () => {
    try {
      if (navigator.share) navigator.share({ title: listing.addr, url: location.href }).catch(() => {});
      else navigator.clipboard?.writeText(location.href);
    } catch { /* ignore */ }
  };

  return (
    <section className="gallery-wrap wrap">
      <div className="gallery">
        <div className="g-track" id="track" tabIndex="0" ref={trackRef} aria-label="Fotografije nekretnine — koristi strelice za navigaciju"
          onScroll={() => { clearTimeout(timer.current); timer.current = setTimeout(() => setCur(currentIndex()), 80); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") { e.preventDefault(); goTo(currentIndex() + 1); }
            if (e.key === "ArrowLeft") { e.preventDefault(); goTo(currentIndex() - 1); }
          }}
          onClick={() => onOpen(bgs.map((bg) => (bg.startsWith("url(") ? { img: bg.slice(4, -1) } : { grad: bg })), currentIndex())}>
          {bgs.map((bg, i) => (
            <div className="slide" key={i} style={{ background: bg, backgroundSize: "cover", backgroundPosition: "center" }}></div>
          ))}
        </div>

        <div className="g-top">
          <div className="g-counter">
            <Mark />
            <span>VIDIK · <b id="gCur">{cur + 1}</b> / <b id="gTot">{bgs.length}</b></span>
          </div>
          <div className="g-actions">
            <button key={favPop} className={"g-icon-btn" + (isFav ? " saved" : "") + (favPop ? " pop" : "")} id="saveBtn"
              aria-label="Sačuvaj oglas" aria-pressed={isFav} onClick={onFav}>
              <svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
            </button>
            <button className="g-icon-btn" id="shareBtn" aria-label="Podijeli oglas" onClick={share}>
              <svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.4" /><circle cx="6" cy="12" r="2.4" /><circle cx="18" cy="19" r="2.4" /><path d="M8.1 10.7 15.9 6.3M8.1 13.3l7.8 4.4" /></svg>
            </button>
          </div>
        </div>

        <button className="g-arrow g-prev" id="prevBtn" aria-label="Prethodna fotografija" onClick={() => goTo(currentIndex() - 1)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="#201A16" strokeWidth="2.5" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <button className="g-arrow g-next" id="nextBtn" aria-label="Sljedeća fotografija" onClick={() => goTo(currentIndex() + 1)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="#201A16" strokeWidth="2.5" strokeLinecap="round"><path d="M9 6l6 6-6 6" /></svg>
        </button>

        <div className="g-dots" id="dots">
          {bgs.map((_, i) => (
            <button key={i} className={"g-dot" + (i === cur ? " active" : "")} aria-label={`Fotografija ${i + 1}`} onClick={() => goTo(i)}></button>
          ))}
        </div>
      </div>
      <div className="thumbs" id="thumbs">
        <Glide active={cur} kind="ring" />
        {bgs.map((bg, i) => (
          <button key={i} className={"thumb" + (i === cur ? " active" : "")} aria-label={`Fotografija ${i + 1}`}
            style={{ background: bg, backgroundSize: "cover", backgroundPosition: "center" }} onClick={() => goTo(i)}></button>
        ))}
      </div>
    </section>
  );
}

/* ---------------- booking ---------------- */

function BookModal({ listing, slots, mine, onClose, onBooked }) {
  const { user, ready } = useAuth();
  const upcoming = mine.filter((v) => isUpcoming(v.starts_at));
  const limit = (() => {
    const per = upcoming.find((v) => v.listing_id === listing.id);
    if (per) return { t: "Već imaš zakazan razgled za ovaj oglas.", list: [per] };
    if (upcoming.length >= MAX_ACTIVE) return { t: `Imaš već ${MAX_ACTIVE} zakazana razgleda — to je trenutni maksimum.`, list: upcoming };
    return null;
  })();
  const days = slots?.days || [];
  const firstFree = days.find((d) => d.slots.length)?.date ?? days[0]?.date;
  const [day, setDay] = useState(firstFree);
  const [slot, setSlot] = useState(null);
  const [stage, setStage] = useState(limit ? "limit" : "pick");
  const [limitInfo, setLimitInfo] = useState(limit);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [okText, setOkText] = useState("");
  const [sentPhone, setSentPhone] = useState("");
  const nameRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => { if (stage === "fields") nameRef.current?.focus(); }, [stage]);

  const free = days.find((d) => d.date === day)?.slots || [];
  const t0 = todaySarajevo();

  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const phone = f.get("phone").trim();
    setBusy(true); setErr("");
    try {
      const v = await api.post("/api/viewings", {
        listing_id: listing.id, starts_at: slot, name: f.get("name").trim(), phone,
      });
      setSentPhone(phone);
      rememberViewing(v.id, v.token);
      setOkText(`✓ Razgled zakazan — ${dayLabel(v.starts_at)} u ${fmtTime(v.starts_at)}.`);
      setStage("ok");
      favTick(true);
      onBooked();
    } catch (ex) {
      setErr(ex.message);
      if (ex.status === 409 && /maksimum|ovaj oglas/.test(ex.message)) {
        setLimitInfo({ t: ex.message, list: [] });
        setStage("limit");
      } else if (ex.status === 409) {
        setSlot(null);
        setStage("pick");
        onBooked(); // refresh the free slots
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="msg-modal" id="bookModal" role="dialog" aria-modal="true" aria-label="Zakaži razgled"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="msg-card">
        <button className="msg-x" id="bookClose" type="button" aria-label="Zatvori" onClick={onClose}>✕</button>
        <h3>Zakaži razgled</h3>
        <p className="msg-sub" id="bookSub">RAZGLED ZA: {listing.addr || "oglas"}</p>

        {!ready && <SkelGate />}
        {ready && !user && <SignInToSend next={`/oglas/${listing.id}`} />}

        {user && stage === "limit" && limitInfo && (
          <div className="bk-limit" id="bkLimit">
            <p className="bk-limit-t" id="bkLimitT">{limitInfo.t}</p>
            <ul className="bk-limit-list" id="bkLimitList">
              {limitInfo.list.map((v) => (
                <li key={v.id}>
                  {v.listing_id === listing.id || !v.listing_id ? v.listing_addr : <TLink to={`/oglas/${v.listing_id}`}>{v.listing_addr}</TLink>}
                  {" — "}{dayLabel(v.starts_at)} u {fmtTime(v.starts_at)}
                </li>
              ))}
            </ul>
            <p className="bk-limit-s">Otkaži postojeći razgled na stranici tog oglasa, pa izaberi novi termin.</p>
          </div>
        )}

        {user && stage === "pick" && (
          <div id="bookPick">
            {err && <p className="msg-err" id="bkErr">{err}</p>}
            <div className="bk-days" id="bkDays">
              <Glide active={day} kind="ring" />
              {days.map((d, i) => {
                const n = d.slots.length;
                return (
                  <button key={d.date} type="button" className={"bk-day" + (d.date === day ? " on" : "") + (n ? "" : " off")}
                    disabled={!n} onClick={() => { setDay(d.date); setSlot(null); }}>
                    <span className="w">{d.date === t0 ? "danas" : d.date === addDays(t0, 1) ? "sutra" : DAY_SHORT[weekday(d.date)]}</span>
                    <span className="d">{dm(d.date)}</span>
                  </button>
                );
              })}
            </div>
            <div className="bk-slots" id="bkSlots">
              {free.length
                ? free.map((ts) => (
                  <button key={ts} type="button" className={"bk-slot" + (ts === slot ? " on" : "")}
                    onClick={() => { setSlot(ts); setErr(""); setStage("fields"); }}>{fmtTime(ts)}</button>
                ))
                : <div className="bk-empty">Nema slobodnih termina za ovaj dan.</div>}
            </div>
            <p className="bk-note">Razgled traje ~45 minuta. Termini se zakazuju najranije za sutra; zauzeti se ne prikazuju.</p>
          </div>
        )}

        {user && stage === "fields" && slot && (
          <form id="bkFields" onSubmit={submit}>
            <p className="bk-chosen" id="bkChosen">{dayLabel(slot).toUpperCase()} · {fmtTime(slot)}</p>
            <div className="m-field">
              <label htmlFor="bName">Ime i prezime</label>
              <input ref={nameRef} id="bName" name="name" type="text" required autoComplete="name" defaultValue={user.name || ""} />
            </div>
            <LockedEmail id="bMail" className="m-field" />
            <div className="m-field">
              <label htmlFor="bPhone">Telefon</label>
              <input id="bPhone" name="phone" type="tel" required autoComplete="tel" placeholder="+387 6x xxx xxx" defaultValue={user.phone || ""} />
            </div>
            <button className="btn-primary" type="submit" disabled={busy}>Potvrdi razgled →</button>
            <button className="bk-back" id="bkBack" type="button" onClick={() => { setSlot(null); setStage("pick"); }}>← Promijeni termin</button>
            {err && <p className="msg-err" id="bkErr">{err}</p>}
          </form>
        )}

        {user && stage === "ok" && (
          <div className="msg-ok" id="bkOk">
            <p id="bkOkText">{okText}</p>
            <p className="bk-ok-sub">Ako se planovi promijene, možeš otkazati ovdje na oglasu ili u Moji razgledi.</p>
            <LinkPhone phone={sentPhone} />
            <button className="btn-primary msg-ok-btn" id="bkOkBtn" type="button" onClick={onClose}>U redu</button>
            <TLink className="bk-ok-link" to="/razgledi">Moji razgledi →</TLink>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- message ---------------- */

function MessageModal({ listing, onClose }) {
  const { user, ready } = useAuth();
  const [sent, setSent] = useState(false);
  const [sentPhone, setSentPhone] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const nameRef = useRef(null);
  useEffect(() => {
    nameRef.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const phone = f.get("phone").trim();
    setBusy(true); setErr("");
    try {
      await api.post("/api/leads", {
        source: "Oglas", listing_id: listing.id, name: f.get("name").trim(),
        phone, info: f.get("text").trim(),  // the email is the account's (server side)
      });
      setSentPhone(phone);
      setSent(true);
      favTick(true);
    } catch (ex) {
      setErr(ex.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="msg-modal" id="msgModal" role="dialog" aria-modal="true" aria-label="Pošalji poruku"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="msg-card">
        <button className="msg-x" id="msgClose" type="button" aria-label="Zatvori" onClick={onClose}>✕</button>
        <h3>Pošalji poruku</h3>
        <p className="msg-sub" id="msgSub">UPIT ZA: {listing.addr || "oglas"}</p>
        {!ready && <SkelGate />}
        {ready && !user && <SignInToSend next={`/oglas/${listing.id}`} />}
        {user && (!sent ? (
          <form id="msgForm" onSubmit={submit}>
            <div className="m-field">
              <label htmlFor="mName">Ime i prezime</label>
              <input ref={nameRef} id="mName" name="name" type="text" required autoComplete="name" defaultValue={user.name || ""} />
            </div>
            <LockedEmail id="mMail" className="m-field" />
            <div className="m-field">
              <label htmlFor="mPhone">Telefon</label>
              <input id="mPhone" name="phone" type="tel" required autoComplete="tel" placeholder="+387 6x xxx xxx" defaultValue={user.phone || ""} />
            </div>
            <div className="m-field">
              <label htmlFor="mText">Poruka</label>
              <textarea id="mText" name="text" required rows="4"></textarea>
            </div>
            <button className="btn-primary" type="submit" disabled={busy}>Pošalji →</button>
            {err && <p className="msg-err" id="msgErr">{err}</p>}
          </form>
        ) : (
          <div className="msg-ok" id="msgOk">
            <p>✓ Poslano — javljamo se u roku od 2h.</p>
            <LinkPhone phone={sentPhone} />
            <button className="btn-primary msg-ok-btn" id="msgOkBtn" type="button" onClick={onClose}>U redu</button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- photo manager (edit mode) ---------------- */

function measure(url) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight });
    im.onerror = () => res(null);
    im.src = url;
  });
}

function PhotoManager({ items, setItems, onOpen }) {
  const fileRef = useRef(null);
  const addFiles = async (files) => {
    const added = await Promise.all(Array.from(files).map(async (file) => {
      const url = URL.createObjectURL(file);
      const d = await measure(url);
      return { key: "n" + Math.random().toString(36).slice(2), file, url, w: d?.w, h: d?.h };
    }));
    setItems((cur) => [...cur, ...added]);
  };
  const remove = (key) => setItems((cur) => cur.filter((x) => x.key !== key));
  const makeCover = (key) => setItems((cur) => [cur.find((x) => x.key === key), ...cur.filter((x) => x.key !== key)]);

  return (
    <section className="pm wrap" id="pmSec">
      <h2>Fotografije</h2>
      <p className="pm-note">Dodaj fotografije u punoj rezoluciji — 4K i veće su dobrodošle, čuvaju se u 4K kvaliteti. Prva fotografija je naslovna.</p>
      <div className="pm-grid" id="pmGrid">
        {items.map((it, i) => {
          const is4k = it.w && (it.w >= 3840 || it.h >= 2160);
          return (
            <div className="pm-tile" key={it.key}>
              <img alt="" src={it.url} onClick={() => onOpen(items.map((x) => ({ img: x.url })), i)} />
              {i === 0
                ? <span className="pm-cover">NASLOVNA</span>
                : <button className="pm-mk" type="button" onClick={() => makeCover(it.key)}>NASLOVNA ↑</button>}
              <div className="pm-res"><span>{it.w ? `${it.w}×${it.h}` : "…"}</span>{is4k && <span className="is4k">4K</span>}</div>
              <button className="pm-x" type="button" aria-label="Ukloni" onClick={() => remove(it.key)}>✕</button>
            </div>
          );
        })}
        <button className="pm-add" id="pmAdd" type="button" onClick={(e) => { if (e.target !== fileRef.current) fileRef.current?.click(); }}>
          <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg><span>Dodaj fotografije</span>
          <input ref={fileRef} type="file" id="pmFile" accept="image/jpeg,image/png,image/webp,image/heic" multiple
            onChange={(e) => { addFiles(e.target.files || []); e.target.value = ""; }} />
        </button>
      </div>
    </section>
  );
}

/* ---------------- page ---------------- */

/** The listing page's shape while it loads: photo, title lines, facts and the contact card. */
function OglasSkel() {
  return (
    <>
      <section className="gallery-wrap wrap">
        <div className="gallery skel skel-gallery" />
        <div className="thumbs">{Array.from({ length: 4 }, (_, i) => <Bone key={i} w={64} h={48} r={10} style={{ flex: "0 0 auto" }} />)}</div>
      </section>
      <main className="detail wrap">
        <div className="detail-grid">
          <div className="main-col">
            <Bone w={150} h={22} style={{ marginBottom: 12 }} />
            <Bone w="62%" h={30} style={{ marginBottom: 12 }} />
            <Bone w="44%" h={13} style={{ marginBottom: 34 }} />
            <Bone w={130} h={18} style={{ marginBottom: 16 }} />
            <div className="facts-grid">
              {Array.from({ length: 6 }, (_, i) => (
                <div className="fact" key={i}><Bone w="50%" h={10} style={{ marginBottom: 8 }} /><Bone w="70%" h={15} /></div>
              ))}
            </div>
          </div>
          <aside className="sidebar">
            <div className="contact-card">
              <Bone w="58%" h={24} style={{ marginBottom: 14 }} />
              <Bone w="80%" h={12} style={{ marginBottom: 18 }} />
              <Bone w="100%" h={48} r={100} style={{ marginBottom: 10 }} />
              <Bone w="100%" h={48} r={100} />
            </div>
          </aside>
        </div>
      </main>
    </>
  );
}

export default function Oglas({ isNew = false }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { ready, canChange } = useStaff();
  const { isFav, toggle } = useFavorites();

  const [listing, setListing] = useState(isNew ? EMPTY : null);
  usePageStyle(css, isNew ? "Novi oglas — Adresa" : listing?.addr ? `${listing.addr} — Adresa` : "Oglas — Adresa",
    listing?.addr && !isNew ? `${fmtPrice(listing)} · ${buildMeta(listing)} · ${MUN_LABEL[listing.mun] || listing.mun}, Sarajevo.` : undefined);
  const [notFound, setNotFound] = useState(false);
  const [lb, setLb] = useState(null); // { items, start, fromGallery }
  const [modal, setModal] = useState(null); // "book" | "msg"
  const [slots, setSlots] = useState(null);
  const [mine, setMine] = useState([]);
  const [favPop, setFavPop] = useState(0);
  const [savedChip, setSavedChip] = useState(params.get("saved") === "1");
  const trackRef = useRef(null);

  const editing = isNew || (params.get("edit") === "1" && canChange);
  const [form, setForm] = useState(EMPTY);
  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [editErr, setEditErr] = useState("");

  useEffect(() => {
    document.title = (isNew ? "Novi oglas" : listing?.addr || "Oglas") + " — Adresa";
  }, [isNew, listing]);

  // new listings are for super admins and the owner only
  useEffect(() => {
    if (isNew && ready && !canChange) navigate("/admin", { replace: true });
  }, [isNew, ready, canChange, navigate]);

  useEffect(() => {
    if (isNew) return;
    let alive = true;
    setListing(null); setNotFound(false);
    api.get(`/api/listings/${encodeURIComponent(id)}`)
      .then((l) => alive && setListing(l))
      .catch(() => alive && setNotFound(true));
    return () => { alive = false; };
  }, [id, isNew]);

  const refreshViewings = useCallback(() => {
    api.get("/api/viewings/slots").then(setSlots).catch(() => {});
    fetchMyViewings().then(setMine).catch(() => {});
  }, []);
  useEffect(() => {
    if (!ready) return;
    refreshViewings();
    const on = () => { if (!document.hidden) refreshViewings(); };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [ready, refreshViewings]);

  // fill the edit form
  useEffect(() => {
    if (!editing || !listing) return;
    setForm({ ...EMPTY, ...listing, description: listing.description || "" });
    setItems(listing.photos.map((p) => ({ key: "s" + p.id, id: p.id, url: photoUrl(p.id), w: p.orig_width, h: p.orig_height })));
  }, [editing, listing]);
  useEffect(() => {
    document.body.classList.toggle("editing", !!editing);
    return () => document.body.classList.remove("editing");
  }, [editing]);

  useEffect(() => {
    if (!savedChip) return;
    const t = setTimeout(() => setSavedChip(false), 2600);
    return () => clearTimeout(t);
  }, [savedChip]);

  const myHere = useMemo(() => mine.find((v) => v.listing_id === listing?.id && isUpcoming(v.starts_at)), [mine, listing]);

  if (notFound) {
    return (
      <>
        <Header />
        <div className="nf show" id="notFound">
          <h1>Oglas nije pronađen</h1>
          <p>Možda je obrisan ili je link pogrešan.</p>
          <TLink className="cta-btn" to="/pretraga">Pogledaj nekretnine</TLink>
        </div>
        <Footer />
      </>
    );
  }

  const l = listing;
  const fav = l && l.id ? isFav(l.id) : false;
  const onFav = async () => {
    const now = await toggle(l.id);
    favTick(now);
    setFavPop((p) => p + 1);
  };

  const cancelMine = async () => {
    if (!myHere) return;
    if (!confirm(`Otkazati razgled ${dayLabel(myHere.starts_at)} u ${fmtTime(myHere.starts_at)}?`)) return;
    try { await cancelViewing(myHere.id); favTick(false); } catch (e) { alert(e.message); }
    refreshViewings();
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  const save = async () => {
    const data = {
      addr: form.addr.trim(), deal: form.deal, type: form.type, mun: form.mun,
      price: +form.price, m2: +form.m2, rooms: +form.rooms, floor: String(form.floor).trim(),
      description: form.description.trim() || null, featured: l?.featured ?? null,
    };
    if (!data.addr || !(data.price > 0) || !(data.m2 > 0) || !(data.rooms > 0) || !data.floor) {
      alert("Popuni naslov, cijenu, površinu, broj soba i sprat.");
      return;
    }
    setSaving(true); setEditErr("");
    try {
      let saved = isNew ? await api.post("/api/listings", data) : await api.put(`/api/listings/${l.id}`, data);
      const keep = new Set(items.filter((x) => x.id).map((x) => x.id));
      for (const p of saved.photos) {
        if (!keep.has(p.id)) saved = await api.del(`/api/listings/${saved.id}/photos/${p.id}`);
      }
      const fresh = items.filter((x) => x.file);
      if (fresh.length) {
        const before = new Set(saved.photos.map((p) => p.id));
        const fd = new FormData();
        fresh.forEach((x) => fd.append("files", x.file));
        saved = await api.post(`/api/listings/${saved.id}/photos`, fd);
        const newIds = saved.photos.map((p) => p.id).filter((pid) => !before.has(pid));
        fresh.forEach((x, i) => { x.id = newIds[i]; });
      }
      const order = items.map((x) => x.id).filter(Boolean);
      if (order.length) saved = await api.put(`/api/listings/${saved.id}/photos/order`, { ids: order });
      navigate(`/oglas/${saved.id}?saved=1`, { replace: true });
      setListing(saved);
      setSavedChip(true);
    } catch (e) {
      setEditErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  const del = async () => {
    if (!confirm(`Obrisati "${l.addr || "oglas"}"? Fotografije se također brišu. Ovo se ne može poništiti.`)) return;
    try { await api.del(`/api/listings/${l.id}`); navigate("/admin"); } catch (e) { setEditErr(e.message); }
  };
  const cancelEdit = () => navigate(isNew ? "/admin" : `/oglas/${l.id}`);

  const facts = l ? [
    ["Površina", fmtM2(l.m2) + " m²"],
    [l.type === "poslovni" ? "Prostorije" : "Sobe", l.rooms],
    ["Sprat", l.floor],
    ["Opština", MUN_LABEL[l.mun] || l.mun],
    ["Tip", TYPE_LABEL[l.type] || l.type],
    ["Vrsta", l.deal === "najam" ? "Najam" : "Prodaja"],
  ] : [];
  const next = slots?.next_free;

  return (
    <>
      <Header />

      <div className="wrap">
        <p className="crumb">
          <TLink to="/pretraga">← Sve nekretnine</TLink>{" "}
          <span className={"saved-chip" + (savedChip ? " show" : "")} id="savedChip">SAČUVANO ✓</span>
        </p>
        <div className="edit-bar" id="editBar">
          <span className="edit-chip" id="editChip">{isNew ? "NOVI OGLAS" : "UREĐIVANJE"}</span>
          <span className="sp"></span>
          {editErr && <span className="msg-err" style={{ margin: 0 }}>{editErr}</span>}
          <button className="ebtn" id="ebCancel" type="button" onClick={cancelEdit}>Otkaži</button>
          {!isNew && <button className="ebtn ebtn-del" id="ebDelete" type="button" onClick={del}>Obriši oglas</button>}
          <button className="ebtn ebtn-save" id="ebSave" type="button" onClick={save} disabled={saving}>{saving ? "Čuvam…" : "Sačuvaj →"}</button>
        </div>
      </div>

      <Handoff loading={!l} skeleton={<OglasSkel />}>
      {l && (
        <div id="pageBody">
          {!editing && l.id && (
            <Gallery listing={l} isFav={fav} onFav={onFav} favPop={favPop} trackRef={trackRef}
              onOpen={(its, i) => setLb({ items: its, start: i, fromGallery: true })} />
          )}

          {editing && <PhotoManager items={items} setItems={setItems} onOpen={(its, i) => setLb({ items: its, start: i })} />}

          <main className="detail wrap">
            <div className="detail-grid">
              <div className="main-col">
                {!editing && (
                  <div id="viewMain">
                    <div className="head-row">
                      <div>
                        <div className="price-line">
                          <p className="price" id="vPrice">{fmtPrice(l)}</p>
                          <span className="fer-tag">FER CIJENA ✓</span>
                        </div>
                        <h1 className="addr" id="vAddr">{l.addr}</h1>
                        <p className="specs-line" id="vSpecs">{buildMeta(l)} · {MUN_LABEL[l.mun] || l.mun}</p>
                      </div>
                    </div>

                    {l.description?.trim() && (
                      <>
                        <div className="block" id="vDescBlock">
                          <h2>O nekretnini</h2>
                          <div className="desc"><p id="vDesc">{l.description}</p></div>
                        </div>
                        <hr className="divider" id="vDescHr" />
                      </>
                    )}

                    <div className="block">
                      <h2>Osnovni podaci</h2>
                      <div className="facts-grid" id="factsGrid">
                        {facts.map(([k, v]) => (
                          <div className="fact" key={k}><p className="flabel">{k}</p><p className="fval">{v}</p></div>
                        ))}
                      </div>
                    </div>
                    <hr className="divider" />

                    <div className="block">
                      <h2>Lokacija</h2>
                      <div className="map-block">
                        <div className="map-visual">
                          <div className="map-pin">
                            <svg viewBox="0 0 24 24" fill="none"><path d="M12 21s-7-7.5-7-12a7 7 0 0 1 14 0c0 4.5-7 12-7 12z" fill="#B85C34" stroke="#B85C34" /><circle cx="12" cy="9" r="2.6" fill="#F7F2E9" /></svg>
                          </div>
                        </div>
                        <p className="map-caption" id="vMapCap">{l.addr} · Sarajevo</p>
                      </div>
                    </div>
                  </div>
                )}

                {editing && (
                  <div id="editMain">
                    <div className="e-field">
                      <label className="e-lbl" htmlFor="eAddr">Naslov / lokacija</label>
                      <input className="e-inp e-title" id="eAddr" type="text" placeholder="npr. Logavina, Stari Grad" value={form.addr} onChange={set("addr")} />
                    </div>
                    <div className="e-row2">
                      <div>
                        <label className="e-lbl" htmlFor="ePrice">Cijena (KM · najam: mjesečno)</label>
                        <input className="e-inp e-price" id="ePrice" type="number" min="1" value={form.price} onChange={set("price")} />
                      </div>
                      <div>
                        <label className="e-lbl" htmlFor="eDeal">Vrsta oglasa</label>
                        <div className="e-inp"><Select id="eDeal" value={form.deal} onChange={set("deal")} options={DEAL_EDIT} /></div>
                      </div>
                    </div>
                    <div className="e-row">
                      <div>
                        <label className="e-lbl" htmlFor="eTip">Tip</label>
                        <div className="e-inp"><Select id="eTip" value={form.type} onChange={set("type")} options={TYPE_EDIT} /></div>
                      </div>
                      <div>
                        <label className="e-lbl" htmlFor="eMun">Opština</label>
                        <div className="e-inp"><Select id="eMun" value={form.mun} onChange={set("mun")} options={MUN_OPTIONS} /></div>
                      </div>
                      <div>
                        <label className="e-lbl" htmlFor="eFloor">Sprat / etaže</label>
                        <input className="e-inp" id="eFloor" type="text" placeholder="npr. 2. sprat" value={form.floor} onChange={set("floor")} />
                      </div>
                    </div>
                    <div className="e-row2">
                      <div>
                        <label className="e-lbl" htmlFor="eM2">Površina (m²)</label>
                        <input className="e-inp" id="eM2" type="number" min="10" value={form.m2} onChange={set("m2")} />
                      </div>
                      <div>
                        <label className="e-lbl" htmlFor="eRooms">Broj soba / prostorija</label>
                        <input className="e-inp" id="eRooms" type="number" min="1" value={form.rooms} onChange={set("rooms")} />
                      </div>
                    </div>
                    <div className="e-field">
                      <label className="e-lbl" htmlFor="eDesc">Opis (nije obavezno)</label>
                      <textarea className="e-inp e-area" id="eDesc" placeholder="Kratak, iskren opis nekretnine…" value={form.description} onChange={set("description")}></textarea>
                    </div>
                  </div>
                )}
              </div>

              {!editing && (
                <aside className="sidebar">
                  <div className="contact-card">
                    <p className="cc-price price" id="sPrice">{fmtPrice(l)}</p>
                    <div className="cc-specs" id="sSpecs">
                      <span>{fmtM2(l.m2)} m²</span><span>{l.rooms} {roomsWord(l.rooms, l.type)}</span><span>{l.floor}</span>
                    </div>
                    <p className="cc-next" id="ccNext">
                      {slots && (next
                        ? <>SLJEDEĆI TERMIN: <b>{dayLabel(next).toUpperCase()} U {fmtTime(next)}</b></>
                        : "TRENUTNO NEMA SLOBODNIH TERMINA")}
                    </p>
                    <button className="btn-primary" id="ccBook" type="button" onClick={() => setModal("book")} disabled={!slots}>Zakaži razgled</button>
                    <button className="btn-secondary" id="msgBtn" type="button" onClick={() => setModal("msg")}>Pošalji poruku</button>
                    {myHere && (
                      <div className="my-view" id="myView">
                        <span>Tvoj razgled: <b id="myViewWhen">{dayLabel(myHere.starts_at)} u {fmtTime(myHere.starts_at)}</b></span>
                        <button className="my-x" id="myViewX" type="button" onClick={cancelMine}>Otkaži</button>
                      </div>
                    )}
                    <p className="cc-note">Odgovor u roku od 2h, radnim danima</p>
                    {canChange && (
                      <p className="cc-note"><TLink to={`/oglas/${l.id}?edit=1`}>Uredi oglas →</TLink></p>
                    )}
                  </div>
                </aside>
              )}
            </div>
          </main>

          {!editing && (
            <div className="mobile-bar">
              <div>
                <p className="mb-price price" id="mPrice">{fmtPrice(l)}</p>
              </div>
              <button className="cta-btn" id="mBook" type="button" onClick={() => setModal("book")} disabled={!slots}>Zakaži razgled</button>
            </div>
          )}
        </div>
      )}
      </Handoff>

      {modal === "book" && l && slots && (
        <BookModal listing={l} slots={slots} mine={mine} onClose={() => setModal(null)} onBooked={refreshViewings} />
      )}
      {modal === "msg" && l && <MessageModal listing={l} onClose={() => setModal(null)} />}
      {lb && (
        <Lightbox items={lb.items} start={lb.start} onClose={(idx) => {
          const fromGallery = lb.fromGallery;
          setLb(null);
          if (fromGallery && trackRef.current) {
            trackRef.current.scrollTo({ left: idx * trackRef.current.clientWidth });
            try { trackRef.current.focus({ preventScroll: true }); } catch { /* ignore */ }
          }
        }} />
      )}

      <Footer />
    </>
  );
}
