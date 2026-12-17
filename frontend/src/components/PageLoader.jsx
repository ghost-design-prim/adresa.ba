import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

/** The four-corner loader from the design. Shows for at least 300 ms, then until `ready`. */
export default function PageLoader({ ready = true }) {
  const t0 = useRef(Date.now());
  const instant = !!useLocation().state?.instant; // opened from the top bar: no loader
  const [done, setDone] = useState(() => instant || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    if (done || !ready) return;
    const t = setTimeout(() => setDone(true), Math.max(0, 300 - (Date.now() - t0.current)));
    return () => clearTimeout(t);
  }, [ready, done]);
  useEffect(() => {
    const t = setTimeout(() => setDone(true), 4000); // never hide the page for long
    return () => clearTimeout(t);
  }, []);
  return (
    <div className={"ploader" + (done ? " done" : "")} id="ploader" aria-hidden="true">
      <div className="ploader-mark">
        <span className="plc tl"></span><span className="plc tr"></span><span className="plc bl"></span><span className="plc br"></span>
      </div>
    </div>
  );
}
