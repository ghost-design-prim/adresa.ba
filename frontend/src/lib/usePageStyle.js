import { useLayoutEffect } from "react";

/** Each page keeps the stylesheet of its original HTML design; it is mounted only while the page is shown. */
export default function usePageStyle(css, title) {
  useLayoutEffect(() => {
    const el = document.createElement("style");
    el.setAttribute("data-page", "");
    el.textContent = css;
    document.head.appendChild(el);
    return () => el.remove();
  }, [css]);
  useLayoutEffect(() => {
    if (title) document.title = title;
  }, [title]);
}
