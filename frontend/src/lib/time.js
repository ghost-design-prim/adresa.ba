// The API sends times in Sarajevo time (e.g. "2026-12-09T09:45:00+01:00"), so clock times and dates are read
// straight from the text and never shift with the visitor's own time zone.
export const DAY_SHORT = ["ned", "pon", "uto", "sri", "čet", "pet", "sub"];
export const DAY_FULL = ["nedjelja", "ponedjeljak", "utorak", "srijeda", "četvrtak", "petak", "subota"];

export const fmtTime = (iso) => iso.slice(11, 16);
export const dateOf = (iso) => iso.slice(0, 10);

export function todaySarajevo() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sarajevo" }).format(new Date());
}

export function addDays(dateStr, n) {
  const d = new Date(dateStr + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const weekday = (dateStr) => new Date(dateStr + "T12:00:00Z").getUTCDay();
export const dm = (dateStr) => `${+dateStr.slice(8, 10)}.${+dateStr.slice(5, 7)}.`;

/** "danas", "sutra" or e.g. "pon, 14.12." */
export function dayLabel(iso, sep = ", ") {
  const d = dateOf(iso);
  const t0 = todaySarajevo();
  if (d === t0) return "danas";
  if (d === addDays(t0, 1)) return "sutra";
  return DAY_SHORT[weekday(d)] + sep + dm(d);
}

/** Has a 45-minute viewing that starts at `iso` not ended yet? */
export const isUpcoming = (iso) => new Date(iso).getTime() + 45 * 60000 > Date.now();
