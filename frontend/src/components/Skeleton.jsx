import { useEffect, useState } from "react";

/**
 * Skeleton handoff: while `loading`, show `skeleton` (shaped like the real content); when it ends, the real
 * content fades in where it will stay and the skeleton fades out on top of it, so nothing jumps.
 */
export function Handoff({ loading, skeleton, children, className = "" }) {
  const [phase, setPhase] = useState(loading ? "skel" : "done"); // skel | swap | done
  useEffect(() => {
    if (loading) { setPhase("skel"); return; }
    if (phase !== "skel") return;
    setPhase("swap");
    const t = setTimeout(() => setPhase("done"), 380);
    return () => clearTimeout(t);
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={"skel-handoff " + className} aria-busy={phase === "skel"}>
      {phase !== "done" && <div className={"sh-skel" + (phase === "swap" ? " out" : "")} aria-hidden="true">{skeleton}</div>}
      {phase !== "skel" && <div className={"sh-real" + (phase === "swap" ? " in" : "")}>{children}</div>}
    </div>
  );
}

/** One grey bar. w/h are CSS sizes. */
export const Bone = ({ w = "100%", h = 12, r, className = "", style }) => (
  <span className={"skel " + className} style={{ width: w, height: h, borderRadius: r, ...style }} />
);

/** Listing cards, the same size as ListingCard. */
export function SkelCards({ n = 4 }) {
  return Array.from({ length: n }, (_, i) => (
    <div className="card skel-card" key={i}>
      <div className="card-photo skel skel-photo" />
      <div className="card-body">
        <Bone w="46%" h={17} style={{ margin: "2px 0 8px" }} />
        <Bone w="72%" h={13} style={{ marginBottom: 6 }} />
        <Bone w="58%" h={11} style={{ marginBottom: 3 }} />
      </div>
    </div>
  ));
}

/** Rows like the admin listing rows and the viewing cards. */
export function SkelRows({ n = 4, className = "row-card", thumb = true }) {
  return Array.from({ length: n }, (_, i) => (
    <div className={className + " skel-row"} key={i}>
      {thumb && <Bone w={54} h={54} r={10} style={{ flex: "0 0 auto" }} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <Bone w="52%" h={14} style={{ marginBottom: 8 }} />
        <Bone w="78%" h={10} />
      </div>
      <Bone w={78} h={14} style={{ flex: "0 0 auto" }} />
    </div>
  ));
}

/** The "sign in to send" box or a form, before we know who is signed in. */
export function SkelGate() {
  return (
    <div className="skel-gate" aria-hidden="true">
      <Bone w="48%" h={18} style={{ margin: "18px auto 12px" }} />
      <Bone w="82%" h={11} style={{ margin: "0 auto 7px" }} />
      <Bone w="64%" h={11} style={{ margin: "0 auto 20px" }} />
      <Bone w="100%" h={46} r={100} />
    </div>
  );
}

/** Label/value rows (settings). */
export function SkelKV({ n = 4 }) {
  return Array.from({ length: n }, (_, i) => (
    <div className="acc-row skel-kv" key={i}><Bone w={70} h={11} /><Bone w={i % 2 ? "34%" : "46%"} h={13} /></div>
  ));
}
