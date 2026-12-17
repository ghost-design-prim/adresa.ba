import { useLayoutEffect } from "react";

/**
 * Origin-aware popovers: when `open`, the panel grows out of its trigger. Sets the panel's
 * transform-origin to the trigger's centre, and lines it up with the trigger's right edge
 * (class "pop-right" on `hostRef`) when it would otherwise leave the screen.
 */
export default function useOrigin(open, triggerRef, panelRef, hostRef) {
  useLayoutEffect(() => {
    const t = triggerRef.current, p = panelRef.current;
    if (!open || !t || !p) return;
    // the panel's box without its closed-state transform: its offset parent's box plus its offsets
    const box = () => {
      const o = (p.offsetParent || document.body).getBoundingClientRect();
      return { left: o.left + p.offsetLeft, top: o.top + p.offsetTop, width: p.offsetWidth };
    };
    const host = hostRef?.current;
    if (host) {
      host.classList.remove("pop-right");
      const b = box();
      if (b.left + b.width > document.documentElement.clientWidth - 8) host.classList.add("pop-right");
    }
    const b = box();
    const tr = t.getBoundingClientRect();
    p.style.transformOrigin = `${Math.round(tr.left + tr.width / 2 - b.left)}px ${Math.round(tr.top + tr.height / 2 - b.top)}px`;
  }, [open, triggerRef, panelRef, hostRef]);
}
