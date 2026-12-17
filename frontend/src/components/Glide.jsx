import { useLayoutEffect, useRef } from "react";

const ACTIVE = ":scope > .on, :scope > .active, :scope > [aria-selected='true'], :scope > [aria-checked='true']";

/**
 * The sliding pill behind the chosen option of a tab-like control (tabs, segmented toggles, day pickers).
 * Put it as the first child of the control and pass the chosen value as `active`; it finds the chosen
 * button itself (.on, .active, aria-selected or aria-checked) and glides there with transform only.
 * kind: "pill" (filled, for segmented toggles), "line" (underline, for tabs), "ring" (outline, for day chips).
 */
export default function Glide({ active, kind = "pill" }) {
  const ref = useRef(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!box) return;
    box.classList.add("has-glide", "glide-" + kind);
    const place = () => {
      const on = box.querySelector(ACTIVE);
      if (!on) { el.style.opacity = "0"; return; }
      // offset* ignore transforms and follow the box's own scrolling, so a scrolled day strip still lines up
      const x = on.offsetLeft, y = on.offsetTop, w = on.offsetWidth, h = on.offsetHeight;
      el.style.width = w + "px";
      el.style.height = h + "px";
      el.style.transform = `translate3d(${x}px,${y}px,0)`;
      el.style.opacity = "1";
      if (!placed.current) {
        placed.current = true;
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("glide-ready")));
      }
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(box);
    [...box.children].forEach((c) => c !== el && ro.observe(c));
    document.fonts?.ready.then(place);
    return () => ro.disconnect();
  }, [active, kind]);

  return <span ref={ref} className="glide" aria-hidden="true" />;
}
