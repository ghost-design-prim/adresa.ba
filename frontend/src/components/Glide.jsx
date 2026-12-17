import { useLayoutEffect, useRef } from "react";

const ACTIVE = ":scope > .on, :scope > .active, :scope > [aria-selected='true'], :scope > [aria-checked='true']";
const lastSpot = {}; // memory key -> where the glide last sat, so a control rebuilt on the next page glides on from there

/**
 * The sliding pill behind the chosen option of a tab-like control (tabs, segmented toggles, day pickers, the top bar).
 * Put it as the first child of the control and pass the chosen value as `active`; it finds the chosen
 * button itself (.on, .active, aria-selected or aria-checked) and glides there with transform.
 * kind: "pill" (filled, for segmented toggles), "line" (underline, for tabs), "ring" (outline, for day chips),
 * "nav" (soft tint, for the top bar). memory: a name; the glide starts where the last one with that name was.
 */
export default function Glide({ active, kind = "pill", memory }) {
  const ref = useRef(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!box) return;
    box.classList.add("has-glide", "glide-" + kind);
    const put = (s) => {
      el.style.width = s.w + "px";
      el.style.height = s.h + "px";
      el.style.transform = `translate3d(${s.x}px,${s.y}px,0)`;
      el.style.opacity = s.o;
    };
    const place = () => {
      const on = box.querySelector(ACTIVE);
      // offset* ignore transforms and follow the box's own scrolling, so a scrolled day strip still lines up
      const spot = on ? { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight, o: "1" } : null;
      if (!placed.current) {
        placed.current = true;
        const from = memory && lastSpot[memory];
        if (from && spot) {
          put(from);
          void el.offsetWidth; // commit the old spot, then glide from it
          el.classList.add("glide-ready");
        } else {
          requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("glide-ready")));
        }
      }
      if (spot) put(spot); else el.style.opacity = "0";
      if (memory) lastSpot[memory] = spot;
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(box);
    [...box.children].forEach((c) => c !== el && ro.observe(c));
    document.fonts?.ready.then(place);
    return () => ro.disconnect();
  }, [active, kind, memory]);

  return <span ref={ref} className="glide" aria-hidden="true" />;
}
