import { forwardRef } from "react";
import { useNavigate } from "react-router-dom";
import { navSound } from "../lib/sound.js";

const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Navigate like the original pages did: a soft click sound and a quick fade-out before the next page. */
export function useTransitionNav() {
  const navigate = useNavigate();
  return (to, opts) => {
    if (reduceMotion()) { navigate(to, opts); return; }
    navSound();
    document.body.classList.add("page-exit");
    setTimeout(() => navigate(to, opts), 230);
  };
}

/** instant: no fade-out, fade-in or loader, for the top bar (its sliding pill is the transition). */
const TLink = forwardRef(function TLink({ to, onClick, children, instant = false, ...rest }, ref) {
  const fade = useTransitionNav();
  const navigate = useNavigate();
  const go = instant ? (t) => { if (!reduceMotion()) navSound(); navigate(t, { state: { instant: true } }); } : fade;
  const handle = (e) => {
    onClick?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (e.target.closest?.("[data-fav],[data-cnav]")) return;
    e.preventDefault();
    go(to);
  };
  return <a ref={ref} href={to} onClick={handle} {...rest}>{children}</a>;
});
export default TLink;
