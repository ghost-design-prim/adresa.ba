import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import css from "../styles/pages/admin.css?inline";
import Mark from "../components/Mark.jsx";
import PageLoader from "../components/PageLoader.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import TLink, { useTransitionNav } from "../components/TLink.jsx";
import { api, photoUrl } from "../lib/api.js";
import GoogleButton, { GoogleLogo } from "../components/GoogleButton.jsx";
import { useAuth } from "../lib/auth.jsx";
import { ROLE_LABELS, useStaff } from "../lib/staff.jsx";
import { buildMeta, MUN_LABEL, num, vidikCount } from "../lib/format.js";
import { DAY_FULL, DAY_SHORT, addDays, dateOf, dm, fmtTime, todaySarajevo, weekday } from "../lib/time.js";
import Glide from "../components/Glide.jsx";
import { Bone, Handoff, SkelRows } from "../components/Skeleton.jsx";
import usePageStyle from "../lib/usePageStyle.js";

const fmt = (n, deal) => num(n) + (deal === "najam" ? " KM/mj" : " KM");

function fmtWhen(iso) {
  return `${+iso.slice(8, 10)}.${+iso.slice(5, 7)}.${iso.slice(0, 4)} ${fmtTime(iso)}`;
}

/* ---------------- listings tab ---------------- */

function ListingsPanel({ listings, onChanged, ro }) {
  const go = useTransitionNav();
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const view = listings.filter((l) => !query || `${l.addr} ${MUN_LABEL[l.mun] || l.mun} ${l.type} ${l.deal} ${buildMeta(l)} ${l.price}`.toLowerCase().includes(query));

  const del = async (l) => {
    if (!confirm(`Obrisati "${l.addr}"? Fotografije se također brišu. Ovo se ne može poništiti.`)) return;
    try { await api.del(`/api/listings/${l.id}`); onChanged(); } catch (e) { alert(e.message); }
  };

  return (
    <div className="wrap panel" id="panelListings">
      <div className="panel-tools">
        {ro ? <span /> : <TLink className="cta-btn" to="/oglas/novi">+ Novi oglas</TLink>}
        <input className="tool-search search-expand" id="listSearch" type="search" placeholder="Pretraži oglase…" aria-label="Pretraži oglase"
          value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <p className="hint tools-hint">{ro ? "Klik na oglas otvara njegovu stranicu." : "Klik na oglas otvara uređivanje. Promjene se odmah vide na Pretrazi."}</p>
      <div id="listingRows">
        {!listings.length && <div className="empty-state">Nema oglasa — dodaj prvi.</div>}
        {listings.length > 0 && !view.length && <div className="empty-state">Nema rezultata za “{q.trim()}”.</div>}
        {view.map((l) => (
          <div className="row-card" key={l.id} onClick={(e) => { if (!e.target.closest("[data-act=del]")) go(ro ? `/oglas/${l.id}` : `/oglas/${l.id}?edit=1`); }}>
            <div className={"row-swatch " + l.photo}
              style={l.photos[0] ? { backgroundImage: `url(${photoUrl(l.photos[0].id)})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}></div>
            <div className="row-main">
              <p className="row-title">{l.addr}</p>
              <p className="row-sub">{l.deal === "najam" ? "NAJAM · " : ""}{MUN_LABEL[l.mun] || l.mun} · {buildMeta(l)} · VIDIK {vidikCount(l)}</p>
            </div>
            <span className="row-price">{fmt(l.price, l.deal)}</span>
            {!ro && <div className="row-actions">
              <button className="icon-act" data-act="edit" aria-label="Uredi"><svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg></button>
              <button className="icon-act danger" data-act="del" aria-label="Obriši" onClick={() => del(l)}><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg></button>
            </div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- leads tab ---------------- */

function LeadsPanel({ leads, onChanged, ro }) {
  const toggle = async (l) => { try { await api.patch(`/api/leads/${l.id}`, { done: !l.done }); onChanged(); } catch (e) { alert(e.message); } };
  const del = async (l) => { try { await api.del(`/api/leads/${l.id}`); onChanged(); } catch (e) { alert(e.message); } };
  return (
    <div className="wrap panel" id="panelLeads">
      <div id="leadRows">
        {!leads.length && <div className="empty-state">Još nema upita — stižu ovdje s Prodaj, Kontakt i formi na oglasima.</div>}
        {leads.map((l) => (
          <div className={"lead-card" + (l.done ? " done" : "")} key={l.id}>
            <div className="lead-top"><span className="lead-src">{l.source}</span><span className="lead-time">{fmtWhen(l.created_at)}</span></div>
            {l.listing_addr && (l.listing_id
              ? <TLink className="lead-listing" to={ro ? `/oglas/${l.listing_id}` : `/oglas/${l.listing_id}?edit=1`}><Mark className="" />{l.listing_addr}</TLink>
              : <span className="lead-listing"><Mark className="" />{l.listing_addr}</span>)}
            <p className="lead-name">{l.name}</p>
            <p className="lead-contact">{l.contact}</p>
            <p className="lead-info">{l.info}</p>
            {ro ? (l.done && <p className="hint">Riješeno ✓</p>) : (
              <div className="lead-actions">
                <button className="mini-btn" onClick={() => toggle(l)}>{l.done ? "Vrati u aktivne" : "Riješeno ✓"}</button>
                <button className="mini-btn" onClick={() => del(l)}>Obriši</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- viewings tab ---------------- */

function BlockPanel({ onDone, onCancel, upcoming }) {
  const t0 = todaySarajevo();
  const [free, setFree] = useState([]);
  const [day, setDay] = useState(t0);
  const [all, setAll] = useState(false);
  const [sel, setSel] = useState([]);
  useEffect(() => { api.get("/api/admin/free-slots").then(setFree).catch(() => {}); }, []);
  const slots = free.find((d) => d.date === day)?.slots || [];

  const save = async () => {
    if (all) {
      const n = upcoming.filter((v) => dateOf(v.starts_at) === day).length;
      if (!confirm("Blokirati cijeli dan?" + (n ? ` Postoji ${n} zakazanih razgleda taj dan — ostaju zakazani.` : ""))) return;
    } else if (!sel.length) {
      alert("Izaberi termine ili označi cijeli dan.");
      return;
    }
    try {
      await api.post("/api/admin/blocks", { day, all_day: all, starts_at: all ? [] : sel });
      onDone();
    } catch (e) { alert(e.message); }
  };

  return (
    <div className="block-panel" id="blockPanel">
      <div className="bk-days" id="blDays">
        <Glide active={day} kind="ring" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const d = addDays(t0, i);
          return (
            <button key={d} type="button" className={"bk-day" + (d === day ? " on" : "")} onClick={() => { setDay(d); setSel([]); }}>
              <span className="w">{i === 0 ? "danas" : i === 1 ? "sutra" : DAY_SHORT[weekday(d)]}</span>
              <span className="d">{dm(d)}</span>
            </button>
          );
        })}
      </div>
      <label className="bl-all"><input type="checkbox" id="blAll" checked={all} onChange={(e) => setAll(e.target.checked)} /> Blokiraj cijeli dan</label>
      <div className="bk-slots" id="blSlots">
        {all ? <div className="bk-empty">Blokira se cijeli dan — svi termini.</div>
          : slots.length ? slots.map((ts) => (
            <button key={ts} type="button" className={"bk-slot" + (sel.includes(ts) ? " on" : "")}
              onClick={() => setSel((s) => (s.includes(ts) ? s.filter((x) => x !== ts) : [...s, ts]))}>{fmtTime(ts)}</button>
          )) : <div className="bk-empty">Nema slobodnih termina za blokiranje ovaj dan.</div>}
      </div>
      <div className="bl-actions">
        <button className="cta-btn" id="blSave" type="button" onClick={save}>Blokiraj →</button>
        <button className="mini-btn" id="blCancel" type="button" onClick={onCancel}>Otkaži</button>
      </div>
    </div>
  );
}

function ViewingsPanel({ data, blocks, onChanged, ro }) {
  const t0 = todaySarajevo();
  const [filter, setFilter] = useState(null);
  const [blockOpen, setBlockOpen] = useState(false);
  const up = data.upcoming;
  const perDay = {};
  up.forEach((v) => { const k = dateOf(v.starts_at); perDay[k] = (perDay[k] || 0) + 1; });

  const shown = filter === null ? up : up.filter((v) => dateOf(v.starts_at) === filter);
  const shownBlocks = blocks.filter((b) => filter === null || b.day === filter);
  const byDay = {};
  shown.forEach((v) => (byDay[dateOf(v.starts_at)] ||= []).push({ t: "v", key: v.starts_at, v }));
  shownBlocks.forEach((b) => (byDay[b.day] ||= []).push({ t: "b", key: b.all_day ? "" : b.starts_at, b }));

  const cancel = async (v, isPast) => {
    if (!isPast && !confirm(`Otkazati razgled — ${v.name}, ${fmtTime(v.starts_at)}? Termin se oslobađa.`)) return;
    try { await api.del(`/api/admin/viewings/${v.id}`); onChanged(); } catch (e) { alert(e.message); }
  };
  const unblock = async (b) => { try { await api.del(`/api/admin/blocks/${b.id}`); onChanged(); } catch (e) { alert(e.message); } };

  const dayHeader = (d, n) => {
    const label = d === t0 ? "Danas" : d === addDays(t0, 1) ? "Sutra" : DAY_FULL[weekday(d)];
    return <p className="vw-day-h" key={"h" + d}>{label} — {dm(d)} <b>({n})</b></p>;
  };
  const chip = (v) => (v.listing_id
    ? <TLink className="lead-listing" to={`/oglas/${v.listing_id}`}><Mark className="" />{v.listing_addr}</TLink>
    : <span className="lead-listing"><Mark className="" />{v.listing_addr}</span>);
  const vwCard = (v, isPast) => (
    <div className={"vw-card" + (isPast ? " past" : "")} key={"v" + v.id}>
      <div className="vw-time"><b>{fmtTime(v.starts_at)}</b><span>45 MIN</span></div>
      <div className="vw-main">
        {chip(v)}
        <p className="vw-name">{v.name}</p>
        <p className="vw-phone"><a href={"tel:" + (v.phone || "").replace(/\s+/g, "")}>{v.phone}</a></p>
      </div>
      {!ro && <div className="vw-act"><button className="mini-btn" onClick={() => cancel(v, isPast)}>{isPast ? "Obriši" : "Otkaži"}</button></div>}
    </div>
  );

  return (
    <div className="wrap panel" id="panelView">
      <div className="vw-strip" id="vwStrip">
        <Glide active={filter} kind="ring" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const d = addDays(t0, i);
          const n = perDay[d] || 0;
          const blk = blocks.some((b) => b.all_day && b.day === d);
          return (
            <button key={d} type="button" className={"vw-cell" + (i === 0 ? " today" : "") + (filter === d ? " on" : "") + (blk ? " blk" : "")}
              onClick={() => setFilter(filter === d ? null : d)}>
              <span className="w">{DAY_SHORT[weekday(d)]}</span>
              <span className="d">{+d.slice(8, 10)}.</span>
              <span className="vw-ticks">
                {n ? <>{Array.from({ length: Math.min(n, 4) }, (_, k) => <i key={k}></i>)}{n > 4 && <span className="more">+{n - 4}</span>}</>
                  : <span className="none"></span>}
              </span>
            </button>
          );
        })}
      </div>
      <div className="vw-tools">
        {!ro && <button className="mini-btn" id="blockBtn" type="button" onClick={() => setBlockOpen(!blockOpen)}>⊘ Blokiraj termin</button>}
        <span className="hint">Blokirani termini se ne nude posjetiocima. Već zakazani razgledi ostaju.</span>
      </div>
      {blockOpen && !ro && <BlockPanel upcoming={up} onCancel={() => setBlockOpen(false)} onDone={() => { setBlockOpen(false); onChanged(); }} />}
      <div id="vwList">
        {filter !== null && <button className="mini-btn vw-clear" type="button" onClick={() => setFilter(null)}>← Svi dani</button>}
        {!shown.length && !shownBlocks.length && (
          <div className="empty-state">
            {filter === null ? "Još nema zakazanih razgleda — termini se biraju na stranici oglasa." : "Nema razgleda za ovaj dan."}
          </div>
        )}
        {Object.keys(byDay).sort().map((d) => {
          const items = byDay[d].sort((a, b) => (a.key < b.key ? -1 : 1));
          return [
            dayHeader(d, items.filter((x) => x.t === "v").length),
            ...items.map((x) => (x.t === "v" ? vwCard(x.v, false) : (
              <div className="vw-card blocked" key={"b" + x.b.id}>
                <div className="vw-time"><b>{x.b.all_day ? "⊘" : fmtTime(x.b.starts_at)}</b><span>{x.b.all_day ? "DAN" : "BLOK"}</span></div>
                <div className="vw-main">
                  <p className="vw-name">{x.b.all_day ? "Cijeli dan blokiran" : "Termin blokiran"}</p>
                  <p className="vw-note">NE PRIMA REZERVACIJE</p>
                </div>
                {!ro && <div className="vw-act"><button className="mini-btn" onClick={() => unblock(x.b)}>Odblokiraj</button></div>}
              </div>
            ))),
          ];
        })}
        {data.past.length > 0 && (
          <>
            <p className="vw-day-h">Prošli razgledi <b>({data.past.length})</b></p>
            {data.past.map((v) => vwCard(v, true))}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------------- team tab ---------------- */

function fmtLogin(iso) {
  return iso ? `zadnja prijava ${fmtWhen(iso)}` : "još se nije prijavio/la";
}

function TeamPanel({ people, me, ro, onChanged }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("admin");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [accounts, setAccounts] = useState([]);

  // people who have already signed in to the site, to pick from (any address can still be typed)
  useEffect(() => {
    if (!ro) api.get("/api/admin/staff/accounts").then(setAccounts).catch(() => {});
  }, [ro, people]);

  const add = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await api.post("/api/admin/staff", { email: email.trim(), role }); setEmail(""); onChanged(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const change = async (p, next) => {
    try { await api.put(`/api/admin/staff/${p.id}`, { role: next }); onChanged(); } catch (err) { alert(err.message); }
  };
  const remove = async (p) => {
    if (!confirm(`Ukloniti ${p.email} iz admin panela? Odmah gubi pristup.`)) return;
    try { await api.del(`/api/admin/staff/${p.id}`); onChanged(); } catch (err) { alert(err.message); }
  };

  return (
    <div className="wrap panel" id="panelTeam">
      {!ro && (
        <form className="team-add" onSubmit={add}>
          <input className="tool-search" type="email" required placeholder="Gmail adresa…" aria-label="Email adresa"
            list="teamAccounts" value={email} onChange={(e) => setEmail(e.target.value)} />
          <datalist id="teamAccounts">
            {accounts.map((a) => <option key={a.email} value={a.email}>{a.name}</option>)}
          </datalist>
          <select className="team-role" aria-label="Uloga" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="admin">Admin — samo pregled</option>
            <option value="super_admin">Super admin — sve</option>
          </select>
          <button className="cta-btn" type="submit" disabled={busy}>+ Dodaj</button>
        </form>
      )}
      {error && <p className="team-err">{error}</p>}
      <p className="hint tools-hint">
        Izaberi nekoga ko se već prijavio na stranicu ili upiši bilo koju Gmail adresu: ta osoba se prijavljuje
        Google računom kao i svi ostali, bez pozivnice, i u meniju dobija „Admin stranica”. <b>Admin</b> vidi sve, ali ne može ništa mijenjati.{" "}
        <b>Super admin</b> može sve što i vlasnik. Vlasnik se mijenja samo na serveru (OWNER_EMAIL).
      </p>
      <div id="teamRows">
        {people.map((p) => {
          const locked = ro || p.owner || p.id === me.id;
          return (
            <div className="row-card team-row" key={p.id}>
              <div className="row-main">
                <p className="row-title">{p.name || p.email}{p.id === me.id ? " (ti)" : ""}</p>
                <p className="row-sub">{p.name ? `${p.email} · ` : ""}{fmtLogin(p.last_login_at)}</p>
              </div>
              {locked ? <span className="role-tag">{ROLE_LABELS[p.role] || p.role}</span> : (
                <div className="row-actions team-actions">
                  <select className="team-role" aria-label={`Uloga za ${p.email}`} value={p.role} onChange={(e) => change(p, e.target.value)}>
                    <option value="admin">Admin</option>
                    <option value="super_admin">Super admin</option>
                  </select>
                  <button className="icon-act danger" aria-label={`Ukloni ${p.email}`} onClick={() => remove(p)}><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg></button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------- sign-in, no access ---------------- */

function AdminFrame({ children, right }) {
  return (
    <>
      <header className="nav">
        <div className="wrap nav-row">
          <TLink className="brand" to="/" aria-label="Adresa — početna strana"><Mark /><span>adresa</span></TLink>
          <span className="admin-badge">ADMIN</span>
          <div className="nav-right"><ThemeToggle />{right}</div>
        </div>
      </header>
      {children}
    </>
  );
}

function SignIn() {
  const [error, setError] = useState("");
  return (
    <AdminFrame>
      <main className="wrap gate">
        <div className="gate-card">
          <Mark />
          <h1>Admin panel</h1>
          <p>Prijavi se Google računom koji je na listi.</p>
          {error && <p className="team-err">{error}</p>}
          <GoogleButton next="/admin" onError={setError} />
        </div>
      </main>
    </AdminFrame>
  );
}

export function NoAccess() {
  usePageStyle(css, "Nema pristupa — Adresa");
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <AdminFrame>
      <main className="wrap gate">
        <div className="gate-card">
          <Mark />
          <h1>Nema pristupa</h1>
          <p>Ovaj Google račun nije na listi za admin panel. Ako treba da imaš pristup, javi se vlasniku ili super adminu.</p>
          <div className="gate-actions">
            <button className="google-btn" type="button" onClick={async () => { await logout(); navigate("/admin"); }}>
              <GoogleLogo />Probaj drugi račun
            </button>
            <TLink className="mini-btn" to="/">Na početnu</TLink>
          </div>
        </div>
      </main>
    </AdminFrame>
  );
}

/* ---------------- page ---------------- */

/** A tab's skeleton while its data loads: optional tool bar, then rows shaped like the tab's cards. */
function PanelSkel({ tools = false, rows = 4, cls = "row-card" }) {
  return (
    <div className="wrap panel">
      {tools && (
        <div className="panel-tools">
          <Bone w={128} h={40} r={100} />
          <Bone w={240} h={40} r={100} className="skel-search" />
        </div>
      )}
      <SkelRows n={rows} className={cls} thumb={cls === "row-card"} />
    </div>
  );
}

export default function Admin() {
  usePageStyle(css, "Admin — Adresa");
  const { user, ready, logout } = useAuth();
  const { staff, canChange } = useStaff();
  const navigate = useNavigate();
  const [tab, setTab] = useState("list");
  const [listings, setListings] = useState(null);
  const [leads, setLeads] = useState(null);
  const [viewings, setViewings] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [people, setPeople] = useState(null);

  const load = useCallback(() => {
    api.get("/api/listings?sort=newest").then(setListings).catch(() => setListings([]));
    api.get("/api/leads").then(setLeads).catch(() => setLeads((x) => x || []));
    api.get("/api/admin/viewings").then(setViewings).catch(() => setViewings((x) => x || { upcoming: [], past: [] }));
    api.get("/api/admin/blocks").then(setBlocks).catch(() => {});
    api.get("/api/admin/staff").then(setPeople).catch(() => setPeople((x) => x || []));
  }, []);

  // live refresh: new bookings and messages appear when you come back to the tab
  useEffect(() => {
    if (!staff) return;
    load();
    const on = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", on);
    window.addEventListener("focus", on);
    const t = setInterval(on, 60000);
    return () => { document.removeEventListener("visibilitychange", on); window.removeEventListener("focus", on); clearInterval(t); };
  }, [staff, load]);

  // The server refuses every admin call to anyone not on the staff list; this only picks the screen.
  // One loader for the whole page, always in the same place: when each state below rendered its own,
  // React mounted a fresh loader for each, so it played, vanished for a frame and played again.
  const checking = !ready || (user?.role && !staff);
  const loader = <PageLoader key="loader" ready={!checking} />;
  if (checking) return <>{loader}{null}</>;
  if (!user) return <>{loader}<SignIn /></>;
  if (!user.role) return <>{loader}<NoAccess /></>;

  const ro = !canChange;
  const tabs = [
    ["list", "tabListings", "Oglasi", listings?.length ?? 0],
    ["leads", "tabLeads", "Upiti", leads?.length ?? 0],
    ["view", "tabView", "Razgledi", viewings?.upcoming.length ?? 0],
    ["team", "tabTeam", "Tim", people?.length ?? 0],
  ];

  return (
    <>
      {loader}
      <AdminFrame right={(
        <>
          <span className="who" title={staff.email}>{staff.name || staff.email} · {ROLE_LABELS[staff.role] || staff.role}</span>
          <button className="logout-btn" id="logoutBtn" type="button" onClick={async () => { await logout(); navigate("/"); }}>Odjava</button>
        </>
      )}>
        <main id="adminMain">
          <div className="wrap admin-head">
            <h1>Upravljanje</h1>
            {ro && <p className="ro-note">Tvoja uloga je <b>Admin</b>: vidiš sve, ali ne možeš ništa mijenjati.</p>}
            <div className="tabs" role="tablist">
              <Glide active={tab} kind="line" />
              {tabs.map(([key, id, label, n]) => (
                <button key={key} className={"tab" + (tab === key ? " on" : "")} id={id} role="tab" aria-selected={tab === key}
                  onClick={() => { setTab(key); if (key === "view") load(); }}>
                  {label}<span className="cnt">({n})</span>
                </button>
              ))}
            </div>
          </div>
          {tab === "list" && (
            <Handoff loading={listings === null} skeleton={<PanelSkel tools rows={5} />}>
              <ListingsPanel listings={listings || []} onChanged={load} ro={ro} />
            </Handoff>
          )}
          {tab === "leads" && (
            <Handoff loading={leads === null} skeleton={<PanelSkel rows={3} cls="lead-card" />}>
              <LeadsPanel leads={leads || []} onChanged={load} ro={ro} />
            </Handoff>
          )}
          {tab === "view" && (
            <Handoff loading={viewings === null} skeleton={<PanelSkel rows={3} cls="vw-card" />}>
              <ViewingsPanel data={viewings || { upcoming: [], past: [] }} blocks={blocks} onChanged={load} ro={ro} />
            </Handoff>
          )}
          {tab === "team" && (
            <Handoff loading={people === null} skeleton={<PanelSkel rows={3} />}>
              <TeamPanel people={people || []} me={staff} ro={ro} onChanged={load} />
            </Handoff>
          )}
        </main>
      </AdminFrame>
    </>
  );
}
