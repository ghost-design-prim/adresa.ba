// The small interface sounds from the design (Web Audio, no files). They only play once the
// visitor has clicked or pressed a key, as browsers require.
let AC = null;
export function audioCtx() {
  if (AC) return AC;
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  try { AC = new C(); } catch { return null; }
  return AC;
}
function unlock() {
  const c = audioCtx();
  if (c && c.state === "suspended") c.resume();
}
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", unlock, { capture: true, passive: true });
  window.addEventListener("keydown", unlock, { capture: true });
}

export function navSound() {
  try {
    const ctx = audioCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 2800; lp.Q.value = 0.4;
    const master = ctx.createGain(); master.gain.value = 0.5;
    lp.connect(master).connect(ctx.destination);
    const o1 = ctx.createOscillator(); o1.type = "triangle";
    o1.frequency.setValueAtTime(587.33, t);
    o1.frequency.exponentialRampToValueAtTime(880, t + 0.09);
    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, t);
    g1.gain.exponentialRampToValueAtTime(0.2, t + 0.012);
    g1.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    o1.connect(g1).connect(lp); o1.start(t); o1.stop(t + 0.16);
    const o2 = ctx.createOscillator(); o2.type = "sine";
    o2.frequency.setValueAtTime(1174.66, t + 0.035);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t + 0.035);
    g2.gain.exponentialRampToValueAtTime(0.06, t + 0.05);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o2.connect(g2).connect(lp); o2.start(t + 0.035); o2.stop(t + 0.17);
  } catch { /* audio unavailable */ }
}

export function tick() {
  try {
    const ctx = audioCtx();
    if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(1174.66, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.05, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + 0.09);
  } catch { /* ignore */ }
}

export function favTick(up) {
  try {
    const c = audioCtx();
    if (!c || c.state !== "running") return;
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(up ? 880 : 587.33, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.11);
  } catch { /* ignore */ }
}

export function revealSound() {
  try {
    const ctx = audioCtx();
    if (!ctx) return;
    const go = () => {
      if (ctx.state !== "running") return;
      const now = ctx.currentTime;
      const warmth = ctx.createBiquadFilter();
      warmth.type = "lowpass";
      warmth.frequency.setValueAtTime(900, now);
      warmth.frequency.exponentialRampToValueAtTime(3200, now + 0.55);
      warmth.Q.value = 0.4;
      const master = ctx.createGain();
      master.gain.value = 0.42;
      warmth.connect(master).connect(ctx.destination);
      const swell = (freq, start, dur, peak, glideTo) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + dur * 0.8);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(peak, start + dur * 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(g).connect(warmth);
        osc.start(start);
        osc.stop(start + dur + 0.05);
      };
      swell(146.83, now, 0.85, 0.28);
      swell(293.66, now + 0.05, 0.8, 0.2);
      swell(440.0, now + 0.12, 0.72, 0.14, 587.33);
      swell(1174.66, now + 0.3, 0.55, 0.045);
    };
    // play only if audio is allowed now (or unlocks within a beat), never queue late notes
    const deadline = Date.now() + 350;
    if (ctx.state === "running") go();
    else ctx.resume().then(() => { if (Date.now() <= deadline) go(); }).catch(() => {});
  } catch { /* ignore */ }
}
