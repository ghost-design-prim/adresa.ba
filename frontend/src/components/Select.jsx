import { useEffect, useRef, useState } from "react";
import { tick } from "../lib/sound.js";
import useOrigin from "../lib/useOrigin.js";

/**
 * The custom dropdown from the design (".dd"), as a React component.
 * options: [{ value, label }]. pill: the small rounded sort style.
 */
export default function Select({ id, value, onChange, options, pill = false, onEnter, ariaLabel }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  const [hl, setHl] = useState(idx);
  const wrap = useRef(null);
  const btn = useRef(null);
  const panel = useRef(null);
  useOrigin(open, btn, panel, wrap);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, [open]);

  const show = () => {
    const r = btn.current.getBoundingClientRect();
    const ph = Math.min((panel.current?.scrollHeight || 0) + 14, Math.min(304, window.innerHeight * 0.46));
    const below = window.innerHeight - r.bottom - 20;
    setUp(below < ph && r.top > below);
    setHl(idx);
    setOpen(true);
  };
  const choose = (i) => {
    if (options[i].value !== value) { onChange(options[i].value); tick(); }
    setHl(i);
  };
  const onKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (!open) return show(); setHl(Math.min(options.length - 1, hl + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (!open) return show(); setHl(Math.max(0, hl - 1)); }
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) { if (e.key === "Enter" && onEnter) onEnter(); else show(); return; }
      choose(hl); setOpen(false);
    }
    else if (e.key === "Escape" && open) { e.preventDefault(); setOpen(false); }
    else if (e.key === "Home" && open) { e.preventDefault(); setHl(0); }
    else if (e.key === "End" && open) { e.preventDefault(); setHl(options.length - 1); }
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div ref={wrap} className={"dd" + (pill ? " dd-pill" : "") + (open ? " open" : "") + (up ? " dd-up" : "")}>
      <button ref={btn} type="button" id={id} className="dd-btn" aria-haspopup="listbox" aria-expanded={open}
        aria-label={ariaLabel} onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey}>
        <span>{options[idx]?.label}</span>
        <svg className="dd-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      <div ref={panel} className="dd-panel" role="listbox">
        {options.map((o, i) => (
          <div key={o.value} role="option" aria-selected={i === idx}
            className={"dd-opt" + (i === idx ? " sel" : "") + (open && i === hl ? " hl" : "")}
            onClick={() => { choose(i); setOpen(false); btn.current?.focus(); }}>
            <span>{o.label}</span>
            <svg className="dd-check" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
          </div>
        ))}
      </div>
    </div>
  );
}
