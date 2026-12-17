import { useLayoutEffect } from "react";

const SITE_DESC = "Kupi, iznajmi ili prodaj nekretninu u Sarajevu — svaka fotografisana profesionalno, svaka cijena zagarantovana.";

function setMeta(sel, attr, value) {
  const el = document.head.querySelector(sel);
  if (el) el.setAttribute(attr, value);
}

/**
 * Each page keeps the stylesheet of its original HTML design; it is mounted only while the page is shown.
 * It also sets the tab title and the page's description, and keeps the link-preview tags in step
 * (for search engines and apps that run the page; others read the defaults in index.html).
 */
const sheets = new Map(); // css -> { el, users }

/** Add the page's stylesheet while the page renders, so it is in place before anything on the page is
 *  measured or styled. Added in an effect, it came after the header's own effects had already measured
 *  and styled the page without it: every colour then animated in from the unstyled value (a fade on
 *  every page change), and the body's fade-in restarted. */
function ensureSheet(css) {
  let s = sheets.get(css);
  if (!s) {
    const el = document.createElement("style");
    el.setAttribute("data-page", "");
    el.textContent = css;
    document.head.appendChild(el);
    s = { el, users: 0 };
    sheets.set(css, s);
  }
  return s;
}

export default function usePageStyle(css, title, description) {
  ensureSheet(css);
  useLayoutEffect(() => {
    const s = ensureSheet(css);
    s.users += 1;
    return () => {
      s.users -= 1;
      // the next page's sheet is already in place: drop this one once nothing uses it
      if (s.users === 0) { s.el.remove(); sheets.delete(css); }
    };
  }, [css]);
  useLayoutEffect(() => {
    if (!title) return;
    document.title = title;
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[name="twitter:title"]', "content", title);
  }, [title]);
  useLayoutEffect(() => {
    const d = description || SITE_DESC;
    setMeta('meta[name="description"]', "content", d);
    setMeta('meta[property="og:description"]', "content", d);
    setMeta('meta[name="twitter:description"]', "content", d);
    const url = location.origin + location.pathname;
    setMeta('link[rel="canonical"]', "href", url);
    setMeta('meta[property="og:url"]', "content", url);
  }, [description]);
}
