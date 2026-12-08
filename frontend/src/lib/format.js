export const MUN_LABEL = {
  "stari-grad": "Stari Grad", centar: "Centar", "novo-sarajevo": "Novo Sarajevo",
  "novi-grad": "Novi Grad", ilidza: "Ilidža", vogosca: "Vogošća",
};
export const TYPE_LABEL = { stan: "Stan", kuca: "Kuća", poslovni: "Poslovni prostor" };

export const GRADS = [
  "linear-gradient(135deg,#3a2c22,#B85C34 80%)", "linear-gradient(135deg,#2c3626,#47593F 85%)",
  "linear-gradient(135deg,#40342a,#c98a5e 85%)", "linear-gradient(135deg,#33261f,#a8562f 85%)",
  "linear-gradient(135deg,#2f2822,#8f6b4a 85%)", "linear-gradient(135deg,#26301f,#5d7247 85%)",
  "linear-gradient(135deg,#3b2d24,#b07a52 85%)", "linear-gradient(135deg,#2b2119,#96502c 85%)",
];
const PKEYS = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];

/** Four placeholder gradients for a listing without photos (same as the design). */
export function gradientsFor(photo) {
  const start = Math.max(0, PKEYS.indexOf(photo || "p1"));
  return [0, 1, 2, 3].map((i) => GRADS[(start + i * 2) % 8]);
}

export function roomsWord(n, type) {
  n = +n;
  if (type === "poslovni") return n === 1 ? "prostorija" : n < 5 ? "prostorije" : "prostorija";
  return n === 1 ? "soba" : n < 5 ? "sobe" : "soba";
}

export const num = (n) => (+n).toLocaleString("de-DE");
export const fmtM2 = (m2) => num(Math.round(+m2 * 10) / 10);
export const buildMeta = (l) => `${fmtM2(l.m2)} m² · ${l.rooms} ${roomsWord(l.rooms, l.type)} · ${l.floor}`;
export const fmtPrice = (l) => num(l.price) + (l.deal === "najam" ? " KM/mj" : " KM");
export const vidikCount = (l) => (l.photos && l.photos.length) || l.vidik || 12;
