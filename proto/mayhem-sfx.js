// The machines' own sounds, on top of the game's (js/sound.js).
import { audio } from '../js/sound.js';

function rough(ctx, amount) {
  const s = ctx.createWaveShaper(), curve = new Float32Array(512);
  for (let i = 0; i < 512; i++) curve[i] = Math.tanh(((i / 511) * 2 - 1) * amount);
  s.curve = curve;
  return s;
}
// Noise through a moving filter: steam, fire, wind. pts: [[secs, hz, volume], ...]
function sweep(type, pts, q = 0.8) {
  const a = audio();
  if (!a) return;
  const { ctx, out } = a, t = ctx.currentTime + 0.01, end = pts[pts.length - 1][0];
  const len = Math.ceil(ctx.sampleRate * (end + 0.05)), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = buf;
  f.type = type;
  f.Q.value = q;
  pts.forEach(([s, hz, v], i) => {
    if (i) { f.frequency.exponentialRampToValueAtTime(hz, t + s); g.gain.linearRampToValueAtTime(v, t + s); }
    else { f.frequency.setValueAtTime(hz, t); g.gain.setValueAtTime(v, t); }
  });
  src.connect(f).connect(g);
  out(g, 0.35);
  src.start(t);
}

export const msfx = {
  // Woo-WOOO: a chime of steam pipes.
  whistle() {
    const a = audio();
    if (!a) return;
    const { ctx, out } = a;
    for (const [at, dur] of [[0, 0.22], [0.3, 0.85]]) {
      const t = ctx.currentTime + at;
      const g = ctx.createGain(), f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 2600;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.05);
      g.gain.setValueAtTime(0.16, t + dur - 0.12);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      f.connect(g);
      out(g, 0.6);
      for (const hz of [466, 554, 698, 932]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(hz * 0.9, t);
        o.frequency.exponentialRampToValueAtTime(hz, t + 0.08);
        o.frequency.setValueAtTime(hz, t + dur - 0.15);
        o.frequency.exponentialRampToValueAtTime(hz * 0.86, t + dur);
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 0.02);
      }
    }
    sweep('bandpass', [[0, 2400, 0], [0.05, 2600, 0.12], [0.22, 2400, 0], [0.3, 2400, 0], [0.4, 2700, 0.14], [1.15, 2300, 0]], 1.5);
  },
  // Chuffs that come faster and faster, for `secs`.
  chug(secs = 2) {
    const a = audio();
    if (!a) return;
    let at = 0, gap = 0.17, i = 0;
    while (at < secs) {
      a.noise({ at, dur: 0.12, freq: i % 4 ? 420 : 650, q: 0.7, vol: i % 4 ? 0.4 : 0.65, wet: 0.2 });
      a.tone(70, { at, dur: 0.1, type: 'triangle', vol: 0.4, to: 45 });
      at += gap;
      gap = Math.max(0.075, gap * 0.95);
      i++;
    }
  },
  crash() {
    const a = audio();
    if (!a) return;
    a.noise({ dur: 0.5, freq: 260, q: 0.5, vol: 1, wet: 0.5 });
    a.noise({ dur: 0.25, freq: 2800, q: 0.6, vol: 0.35, wet: 0.4 });
    a.tone(120, { dur: 0.45, vol: 0.7, to: 32 });
  },
  smash(i) {
    const a = audio();
    if (a) a.noise({ dur: 0.09, freq: 700 + (i % 5) * 160, q: 0.8, vol: 0.3, wet: 0.2 });
  },
  roar(big = false) {
    const a = audio();
    if (!a) return;
    const { ctx, out } = a, t = ctx.currentTime, dur = big ? 2 : 1.5;
    const sh = rough(ctx, 5), f = ctx.createBiquadFilter(), g = ctx.createGain(), growl = ctx.createGain();
    f.type = 'bandpass';
    f.Q.value = 0.9;
    f.frequency.setValueAtTime(320, t);
    f.frequency.exponentialRampToValueAtTime(1150, t + dur * 0.3);
    f.frequency.exponentialRampToValueAtTime(260, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.75, t + 0.12);
    g.gain.setValueAtTime(0.75, t + dur * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    growl.gain.value = 0.6;
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.setValueAtTime(34, t);
    lfo.frequency.linearRampToValueAtTime(19, t + dur);
    depth.gain.value = 0.4;
    lfo.connect(depth).connect(growl.gain);
    lfo.start(t);
    lfo.stop(t + dur);
    for (const [hz, type] of [[82, 'sawtooth'], [87, 'sawtooth'], [164, 'square']]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(hz * 0.8, t);
      o.frequency.exponentialRampToValueAtTime(hz * 1.9, t + dur * 0.3);
      o.frequency.exponentialRampToValueAtTime(hz * 0.6, t + dur);
      o.connect(growl);
      o.start(t);
      o.stop(t + dur);
    }
    growl.connect(sh).connect(f).connect(g);
    out(g, 0.6);
  },
  fire(secs = 1.3) {
    sweep('lowpass', [[0, 300, 0], [0.12, 1600, 0.5], [secs * 0.7, 1100, 0.45], [secs, 200, 0]]);
    sweep('bandpass', [[0, 1800, 0], [0.1, 3200, 0.16], [secs, 1200, 0]], 0.6);
  },
  // A present falling, then its bang.
  fall() { const a = audio(); if (a) a.tone(1500, { dur: 0.38, type: 'triangle', vol: 0.09, to: 380 }); },
  bang(i = 0) {
    const a = audio();
    if (!a) return;
    a.tone(180, { dur: 0.35, vol: 0.65, to: 38 });
    a.noise({ dur: 0.35, freq: 500, q: 0.5, vol: 0.7, wet: 0.5 });
    [1, 1.25, 1.5].forEach((k, j) => a.mallet(784 * k * 2 ** ((i % 5) / 12), { at: 0.03 + j * 0.04, dur: 0.5, vol: 0.14 }));
  },
  bells(secs = 2.5) {
    const a = audio();
    if (a) for (let i = 0; i < secs * 7; i++) a.noise({ at: i / 7 + (i % 2) * 0.03, dur: 0.07, freq: 7200, q: 3, vol: 0.13, wet: 0.4 });
  },
  // Fuel arriving, higher as the machine fills.
  fuel(k = 0) { const a = audio(); if (a) a.tone(420 * 2 ** (k * 1.6), { dur: 0.09, type: 'triangle', vol: 0.1 }); },
  ready() {
    const a = audio();
    if (!a) return;
    a.tone(110, { dur: 0.5, type: 'sawtooth', vol: 0.12, to: 440 });
    [523, 659, 784, 1046].forEach((f, i) => a.tone(f, { at: 0.35 + i * 0.07, dur: i === 3 ? 0.6 : 0.14, type: 'square', vol: 0.06 }));
  },
  // The golden star: a siren climbing out of a deep hit.
  mayhem() {
    const a = audio();
    if (!a) return;
    a.tone(60, { dur: 1.2, vol: 0.8, to: 30 });
    for (const k of [1, 1.26, 1.5, 2]) a.tone(130 * k, { dur: 1.5, type: 'sawtooth', vol: 0.09, to: 520 * k });
    for (let i = 0; i < 20; i++) a.mallet(523 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5) * 0.5), { at: 0.2 + i * 0.055, dur: 0.3, vol: 0.12 });
  },
};
