const KEY = "adresa-theme";
const mq = () => (window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null);

export function storedTheme() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
export const themeMode = () => {
  const s = storedTheme();
  return s === "dark" || s === "light" ? s : "system";
};
export const isDark = () => document.body.classList.contains("dark");

function apply(dark) {
  document.body.classList.toggle("dark", dark);
  document.documentElement.style.backgroundColor = dark ? "#201A16" : "#F7F2E9";
  window.dispatchEvent(new Event("adresa:theme"));
}

export function setThemeMode(mode) {
  try {
    if (mode === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, mode);
  } catch { /* storage blocked */ }
  apply(mode === "dark" || (mode === "system" && !!mq()?.matches));
}

export function toggleTheme() {
  setThemeMode(isDark() ? "light" : "dark");
}

export function initTheme() {
  const s = storedTheme();
  apply(s === "dark" || (s === null && !!mq()?.matches));
  mq()?.addEventListener?.("change", (ev) => {
    if (storedTheme() === null) apply(ev.matches);
  });
}
