import { useState } from "react";
import { photoUrl } from "../lib/api.js";
import { useFavorites } from "../lib/favorites.jsx";
import { buildMeta, fmtPrice, gradientsFor, vidikCount } from "../lib/format.js";
import { favTick } from "../lib/sound.js";
import Mark from "./Mark.jsx";
import TLink from "./TLink.jsx";

const HEART = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>;

/** A listing card with the photo carousel, the Vidik badge and the ♥ button (search, saved, homepage). */
export default function ListingCard({ listing: l, carousel = true, fav = true, badge = true, onUnfav }) {
  const { isFav, toggle } = useFavorites();
  const [ci, setCi] = useState(0);
  const [anim, setAnim] = useState(0);
  const [pop, setPop] = useState(0);
  const photos = l.photos || [];
  const bgs = photos.length ? photos.map((p) => `url(${photoUrl(p.id)})`) : gradientsFor(l.photo);
  const n = bgs.length;
  const on = isFav(l.id);

  const step = (e, d) => {
    e.preventDefault(); e.stopPropagation();
    const ni = Math.max(0, Math.min(n - 1, ci + d));
    if (ni !== ci) { setCi(ni); setAnim((a) => a + 1); }
  };
  const onFav = async (e) => {
    e.preventDefault(); e.stopPropagation();
    const now = await toggle(l.id);
    setPop((p) => p + 1);
    favTick(now);
    if (!now) onUnfav?.(l.id);
  };

  const style = ci > 0 || photos.length
    ? { backgroundImage: bgs[ci], backgroundSize: "cover", backgroundPosition: "center" } : undefined;

  return (
    <TLink className="card" to={`/oglas/${l.id}`}>
      <div key={anim} className={`card-photo ${l.photo || "p1"}` + (anim ? " cp-sw" : "")} style={style}>
        {badge && (
          <div className="vidik-badge"><Mark /><span>VIDIK · {vidikCount(l)}</span></div>
        )}
        {fav && (
          <button key={"f" + pop} className={"card-fav" + (on ? " on" : "") + (pop ? " pop" : "")} data-fav={l.id}
            aria-label={on && onUnfav ? "Ukloni iz sačuvanih" : "Sačuvaj oglas"} aria-pressed={on} onClick={onFav}>{HEART}</button>
        )}
        {carousel && n > 1 && (
          <>
            <button type="button" className="cp-nav cp-prev" data-cnav="-1" aria-label="Prethodna fotografija" disabled={ci === 0}
              onClick={(e) => step(e, -1)}><svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg></button>
            <button type="button" className="cp-nav cp-next" data-cnav="1" aria-label="Sljedeća fotografija" disabled={ci === n - 1}
              onClick={(e) => step(e, 1)}><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg></button>
            {n <= 8
              ? <div className="cp-dots">{bgs.map((_, i) => <span key={i} className={"cp-dot" + (i === ci ? " on" : "")} />)}</div>
              : <span className="cp-cnt">{ci + 1}/{n}</span>}
          </>
        )}
      </div>
      <div className="card-body">
        <p className="price">{fmtPrice(l)}</p>
        <p className="addr">{l.addr}</p>
        <p className="meta">{buildMeta(l)}</p>
      </div>
    </TLink>
  );
}
