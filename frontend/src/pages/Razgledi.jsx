import { useCallback, useEffect, useState } from "react";
import css from "../styles/pages/razgledi.css?inline";
import Header from "../components/Header.jsx";
import TLink from "../components/TLink.jsx";
import { useAuth } from "../lib/auth.jsx";
import { cancelViewing, fetchMyViewings } from "../lib/myViewings.js";
import { favTick } from "../lib/sound.js";
import { dayLabel, fmtTime, isUpcoming } from "../lib/time.js";
import { Handoff, SkelRows } from "../components/Skeleton.jsx";
import usePageStyle from "../lib/usePageStyle.js";

export default function Razgledi() {
  usePageStyle(css, "Moji razgledi — Adresa");
  const { user, ready } = useAuth();
  const [list, setList] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    fetchMyViewings().then((r) => { setList(r); setError(""); }).catch((e) => { setList([]); setError(e.message); });
  }, []);
  useEffect(() => { if (ready) load(); }, [ready, user, load]);
  useEffect(() => {
    const on = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [load]);

  const up = (list || []).filter((v) => isUpcoming(v.starts_at));
  const past = (list || []).filter((v) => !isUpcoming(v.starts_at)).reverse();

  const act = async (v, isPast) => {
    if (!isPast && !confirm(`Otkazati razgled — ${v.listing_addr || ""}, ${dayLabel(v.starts_at, " ")} u ${fmtTime(v.starts_at)}?`)) return;
    try {
      await cancelViewing(v.id);
      favTick(false);
      load();
    } catch (e) { setError(e.message); }
  };

  const card = (v, isPast) => (
    <div key={v.id} className={"rz-card" + (isPast ? " past" : "")}>
      <div className="rz-time"><b>{fmtTime(v.starts_at)}</b><span>{dayLabel(v.starts_at, " ")}</span></div>
      <div className="rz-main">
        {v.listing_id
          ? <TLink className="rz-addr" to={`/oglas/${v.listing_id}`}>{v.listing_addr || "Oglas"}</TLink>
          : <span className="rz-addr">{v.listing_addr || "Oglas"}</span>}
        <p className="rz-note">RAZGLED · 45 MIN</p>
      </div>
      <div className="rz-act"><button className="mini-btn" onClick={() => act(v, isPast)}>{isPast ? "Ukloni" : "Otkaži"}</button></div>
    </div>
  );

  return (
    <>
      <Header />
      <section className="page-hero">
        <div className="wrap">
          <p className="eyebrow">Tvoji termini</p>
          <h1>Moji razgledi</h1>
        </div>
      </section>

      <main className="wrap rz">
        <p className="rz-count" id="rzCount">
          {up.length ? up.length + (up.length === 1 ? " ZAKAZAN RAZGLED" : " ZAKAZANA RAZGLEDA") : ""}
        </p>
        <Handoff loading={list === null} skeleton={<SkelRows n={3} className="rz-card" thumb={false} />}>
        <div id="rzList">
          {error && <p className="rz-tip">{error}</p>}
          {list && !up.length && !past.length && (
            <div className="empty-state">
              <p>Nema zakazanih razgleda.<br />Izaberi termin na stranici oglasa — dugme „Zakaži razgled“.</p>
              <TLink className="cta-btn" to="/pretraga">Pogledaj nekretnine</TLink>
            </div>
          )}
          {up.map((v) => card(v, false))}
          {past.length > 0 && <p className="rz-h">Prošli razgledi</p>}
          {past.map((v) => card(v, true))}
          {(up.length > 0 || past.length > 0) && (
            <p className="rz-tip">Ako ti termin više ne odgovara, otkaži ga što ranije — oslobađa se za nekog drugog.</p>
          )}
        </div>
        </Handoff>
      </main>
    </>
  );
}
