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
export default function usePageStyle(css, title, description) {
  useLayoutEffect(() => {
    const el = document.createElement("style");
    el.setAttribute("data-page", "");
    el.textContent = css;
    document.head.appendChild(el);
    return () => el.remove();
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
