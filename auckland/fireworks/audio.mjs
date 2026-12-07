// assembl lab · Auckland fireworks: sound, made in the browser (no recordings). Every lift, break and crackle in the
// show is heard late by the time sound takes to reach the viewer (343 m/s) and quieter and duller with distance, the
// way a far-off show thuds a few seconds after it flashes. Nothing plays until the viewer has tapped a button.
import { SPEED_OF_SOUND } from './spots.mjs';

export function arrival(ev, ear) { return ev.t + Math.hypot(ev.x - ear.x, ev.y - ear.y, ev.z - ear.z) / SPEED_OF_SOUND; }
// loudness against distance: inverse distance from a 300 m reference, capped close in
export function loudness(metres) { return Math.min(1.6, 300 / Math.max(120, metres)); }
// air soaks up the high end first: the low-pass cutoff falls with distance
export function cutoffHz(metres) { return Math.max(260, 9000 / (1 + metres / 650)); }

export function createAudio(show) {
  let ctx = null, master = null, buffers = null, ear = { x: 0, y: 2, z: 0 }, order = [], next = 0, on = false, live = 0;
  const noise = (n, f) => { const b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = f(i, Math.random() * 2 - 1); return b; };
  function make() {
    const sr = ctx.sampleRate, buf = (data) => { const b = ctx.createBuffer(1, data.length, sr); b.copyToChannel(data, 0); return b; };
    // break: a hard crack, then a low boom that rolls off
    const boom = (seed) => { let lp = 0, ph = 0; return buf(noise(Math.floor(sr * 2.2), (i, w) => { const t = i / sr; lp += (w - lp) * (0.02 + 0.5 * Math.exp(-t * 60)); ph += 2 * Math.PI * (38 + 60 * Math.exp(-t * (14 + seed * 6))) / sr; return (lp * 2.6 * Math.exp(-t * (3.2 + seed)) + Math.sin(ph) * 0.9 * Math.exp(-t * 5.5) + w * 0.5 * Math.exp(-t * 90)) * 0.7; })); };
    // lift: a short dull thump with a breath of air
    const lift = () => { let lp = 0, ph = 0; return buf(noise(Math.floor(sr * 0.7), (i, w) => { const t = i / sr; lp += (w - lp) * 0.05; ph += 2 * Math.PI * (70 + 80 * Math.exp(-t * 30)) / sr; return Math.sin(ph) * Math.exp(-t * 12) * 0.9 + lp * Math.exp(-t * 6) * 0.8; })); };
    // volley from the tower: several sharp reports close together
    const volley = () => { const n = Math.floor(sr * 1.2), d = new Float32Array(n); for (let k = 0; k < 9; k++) { const at = Math.floor(Math.random() * sr * 0.22); let lp = 0; for (let i = 0; i < sr * 0.6 && at + i < n; i++) { const t = i / sr, w = Math.random() * 2 - 1; lp += (w - lp) * (0.08 + 0.6 * Math.exp(-t * 80)); d[at + i] += lp * Math.exp(-t * 11) * 0.5; } } return buf(d); };
    // crackle: a second and a half of sparse sharp ticks
    const crackle = () => { const n = Math.floor(sr * 1.6), d = new Float32Array(n); for (let k = 0; k < 260; k++) { const at = Math.floor(Math.pow(Math.random(), 0.8) * (n - 400)), g = 0.2 + Math.random() * 0.8; for (let i = 0; i < 140; i++) d[at + i] += (Math.random() * 2 - 1) * Math.exp(-i / 22) * g * (1 - at / n); } return buf(d); };
    buffers = { boom: [boom(0), boom(0.5), boom(1)], lift: [lift()], volley: [volley(), volley()], crackle: [crackle(), crackle()] };
  }
  function resort(t) {
    order = show.sounds.map((ev) => ({ ev, at: arrival(ev, ear), d: Math.hypot(ev.x - ear.x, ev.y - ear.y, ev.z - ear.z) })).sort((a, b) => a.at - b.at);
    next = 0; while (next < order.length && order[next].at < t) next++;
  }
  function play({ ev, d }, late) {
    if (live > 22) return;
    const set = buffers[ev.kind], src = ctx.createBufferSource(); src.buffer = set[Math.floor(Math.random() * set.length)];
    src.playbackRate.value = (ev.kind === 'boom' ? 1.15 - 0.3 * Math.min(1.4, ev.size) : 1) * (0.94 + Math.random() * 0.12);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoffHz(d) * (ev.kind === 'crackle' ? 1.8 : 1);
    const g = ctx.createGain(), base = { boom: 0.9, lift: 0.35, volley: 0.55, crackle: 0.4 }[ev.kind];
    g.gain.value = base * loudness(d) * (0.6 + 0.5 * Math.min(1.5, ev.size));
    src.connect(lp).connect(g).connect(master); live++; src.onended = () => { live--; };
    src.start(ctx.currentTime + Math.max(0, late));
  }
  return {
    get on() { return on; },
    /** must be called from a tap or key press */
    async enable() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
        ctx = new AC(); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.002; comp.release.value = 0.25;
        master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp).connect(ctx.destination); make();
      }
      await ctx.resume(); on = true; return true;
    },
    disable() { on = false; if (ctx) ctx.suspend(); },
    /** the listener moved, or the timeline jumped */
    seek(t, at) { if (at) ear = at; resort(t); },
    /** call every frame while the show is playing */
    tick(t) {
      if (!order.length) resort(t);
      while (next < order.length && order[next].at <= t + 0.05) { if (on && ctx && order[next].at > t - 0.3) play(order[next], order[next].at - t); next++; }
    },
  };
}
