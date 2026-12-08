// Runs before the page draws, so a dark-theme visitor never sees a flash of light background.
(function () {
  var t = null;
  try { t = localStorage.getItem("adresa-theme"); } catch (e) {}
  var d = t === "dark" || (t === null && window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
  if (d) document.body.classList.add("dark");
  document.documentElement.style.backgroundColor = d ? "#201A16" : "#F7F2E9";
})();
