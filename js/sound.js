// Sound effects, made on the fly with Web Audio (no sound files to load).
// Phones only allow audio after a tap, so unlock() runs on the first touch.
// On iPhone the ring/silent switch also mutes these.

let ctx = null;
let master = null;
let room = null; // a small reverb, so sounds have space around them
let on = true;

export function setSoundOn(value) { on = value; }

export function unlock() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      room = makeRoom();
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch { /* no audio on this device */ }
}

// A soft room: a convolver fed with a short burst of fading noise.
function makeRoom() {
  const len = Math.floor(ctx.sampleRate * 1.3);
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  }
  const conv = ctx.createConvolver();
  conv.buffer = ir;
  const tone = ctx.createBiquadFilter(); // darken the tail
  tone.type = 'lowpass';
  tone.frequency.value = 3500;
  const g = ctx.createGain();
  g.gain.value = 0.35;
  conv.connect(tone).connect(g).connect(master);
  return conv;
}

// Send a node to the speakers, with some of it into the room.
function out(node, wet = 0.3) {
  node.connect(master);
  if (room && wet) {
    const send = ctx.createGain();
    send.gain.value = wet;
    node.connect(send).connect(room);
  }
}

// A mallet note (like a marimba): a warm fundamental plus a quickly fading
// overtone for the strike, with a soft low layer underneath for body.
function mallet(freq, { at = 0, dur = 0.5, vol = 0.25, wet = 0.35 } = {}) {
  const t = ctx.currentTime + at;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  out(g, wet);
  const parts = [[1, 'sine', 1], [3.98, 'sine', 0.35, 0.08], [0.5, 'triangle', 0.4]];
  for (const [ratio, type, level, decay] of parts) {
    const osc = ctx.createOscillator();
    const pg = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq * ratio;
    pg.gain.setValueAtTime(level, t);
    if (decay) pg.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(pg).connect(g);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

const ready = () => on && ctx && ctx.state === 'running';

// One note: a frequency that can glide, with a quick attack and a fade.
function tone(freq, { at = 0, dur = 0.15, type = 'sine', vol = 0.3, to = null } = {}) {
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Carol phrases (old public-domain tunes), in the octave below; tune() plays them up one.
const N = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, Fs: 739.99, G: 783.99, A: 880, B: 987.77, lowB: 493.88, lowA: 440, lowG: 392 };
const TUNES = {
  // Deck the halls with boughs of holly
  deck: { beat: 0.24, notes: [[N.G, 0, 1.5], [N.F, 1.5, 0.5], [N.E, 2], [N.D, 3], [N.C, 4], [N.D, 5], [N.E, 6], [N.C, 7, 2]] },
  // Up on the housetop, reindeer pause
  housetop: { beat: 0.22, notes: [[N.G, 0], [N.G, 1], [N.A, 2], [N.G, 3], [N.E, 4], [N.C, 5], [N.E, 6], [N.G, 7, 2]] },
  // Silent night, holy night
  silent: { beat: 0.3, notes: [[N.G, 0, 1.5], [N.A, 1.5, 0.5], [N.G, 2], [N.E, 3, 3], [N.G, 6, 1.5], [N.A, 7.5, 0.5], [N.G, 8], [N.E, 9, 3]] },
  // Joy to the world (the scale down)
  joy: { beat: 0.26, notes: [[N.C * 2, 0, 1.5], [N.B, 1.5, 0.5], [N.A, 2, 1.5], [N.G, 3.5, 0.5], [N.F, 4, 1.5], [N.E, 5.5, 0.5], [N.D, 6], [N.C, 7, 2]] },
  // O Christmas tree
  tannenbaum: { beat: 0.26, notes: [[N.D, 0], [N.G, 1, 0.75], [N.G, 1.75, 0.25], [N.G, 2, 1.5], [N.A, 3.5, 0.5], [N.B, 4, 0.75], [N.B, 4.75, 0.25], [N.B, 5, 1.5]] },
  // We wish you a merry Christmas
  wish: { beat: 0.26, notes: [[N.D, 0], [N.G, 1], [N.G, 2, 0.5], [N.A, 2.5, 0.5], [N.G, 3, 0.5], [N.Fs, 3.5, 0.5], [N.E, 4], [N.E, 5, 1.6]] },
  // Jingle bells, jingle bells, jingle all the way
  bells: { beat: 0.17, notes: [[N.E, 0], [N.E, 1], [N.E, 2, 2], [N.E, 4], [N.E, 5], [N.E, 6, 2], [N.E, 8], [N.G, 9], [N.C, 10], [N.D, 11], [N.E, 12, 3]] },
  // Pop goes the weasel (for the jack-in-the-box)
  weasel: { beat: 0.2, notes: [[N.C, 0], [N.C, 1], [N.D, 2], [N.D, 3], [N.E, 4], [N.G, 5], [N.E, 6], [N.C, 7], [N.G, 9, 0.5], [N.C * 2, 10, 2]] },
  // A toy-soldier march (Nutcracker)
  march: { beat: 0.2, notes: [[N.G, 0, 0.5], [N.G, 0.5, 0.5], [N.G, 1, 0.5], [N.G, 1.5, 0.5], [N.A, 2], [N.B, 3], [N.C * 2, 4, 2], [N.G, 6, 0.5], [N.G, 6.5, 0.5], [N.C * 2, 7, 2]] },
  // Cuckoo! Cuckoo!
  cuckoo: { beat: 0.3, notes: [[N.G, 0], [N.E, 1, 1.5], [N.G, 3], [N.E, 4, 1.5], [N.G, 6], [N.E, 7, 1.5]] },
  // Skaters waltz-ish lilt
  skate: { beat: 0.22, notes: [[N.E, 0, 2], [N.G, 2], [N.C * 2, 3, 2], [N.B, 5], [N.A, 6, 2], [N.G, 8], [N.E, 9, 3]] },
};

// A burst of filtered noise (bells, crackle, thumps).
function noise({ at = 0, dur = 0.1, freq = 2000, q = 1, vol = 0.2, wet = 0.3 } = {}) {
  const t = ctx.currentTime + at;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = q;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(bp).connect(g);
  out(g, wet);
  src.start(t);
}

// The bomb gets its own chain: soft distortion adds overtones so the low end
// still comes through on small phone speakers, and a compressor makes it loud
// without clipping.
function boomFx() {
  const t = ctx.currentTime;
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * 3);
  }
  shaper.curve = curve;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.ratio.value = 6;
  comp.attack.value = 0.002;
  comp.release.value = 0.4;
  const out = ctx.createGain();
  out.gain.value = 1.4;
  shaper.connect(comp).connect(out).connect(master);

  const noiseBuf = dur => {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    // Brown-ish noise: deeper and rounder than plain hiss.
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04; d[i] = last * 3.5; }
    return buf;
  };
  const layer = (dur, vol, from, to, at = 0) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf(dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(from, t + at);
    f.frequency.exponentialRampToValueAtTime(to, t + at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(vol, t + at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
    src.connect(f).connect(g).connect(shaper);
    src.start(t + at);
  };

  // Thump: a pitch drop from 140 Hz down to 32 Hz.
  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(32, t + 0.9);
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(1.0, t + 0.01);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
  osc.connect(og).connect(shaper);
  osc.start(t);
  osc.stop(t + 1.2);

  layer(1.2, 1.0, 900, 70);        // the blast
  layer(2.2, 0.6, 260, 40, 0.08);  // the rumble that rolls on after
}

// C major pentatonic, so any run of notes sounds pleasant.
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];

export const sfx = {
  // A soft, round wooden thunk when a piece lands: a low body that drops in
  // pitch, a muted click for the contact, and a touch of room.
  place() {
    if (!ready()) return;
    const t = ctx.currentTime;
    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(210, t);
    body.frequency.exponentialRampToValueAtTime(85, t + 0.16);
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.exponentialRampToValueAtTime(0.55, t + 0.004);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    body.connect(bg);
    out(bg, 0.15);
    body.start(t);
    body.stop(t + 0.25);
    // Contact click: a tiny burst of noise through a band filter, like wood on wood.
    const len = Math.floor(ctx.sampleRate * 0.03);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const click = ctx.createBufferSource();
    click.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 1.2;
    const cg = ctx.createGain();
    cg.gain.value = 0.5;
    click.connect(bp).connect(cg);
    out(cg, 0.2);
    click.start(t);
  },

  // A bright chime when lines clear; more lines, more notes.
  clear(lines = 1) {
    if (!ready()) return;
    const n = Math.min(lines, 4) + 1;
    for (let i = 0; i < n; i++) tone(SCALE[i * 2], { at: i * 0.05, dur: 0.25, type: 'triangle', vol: 0.22 });
  },

  // A rising mallet run for a streak or a Gravity chain; the higher the step, the higher it climbs.
  combo(step = 2) {
    if (!ready()) return;
    const base = Math.min(step - 1, SCALE.length - 4);
    for (let i = 0; i < 4; i++) {
      mallet(SCALE[base + i] / 2, { at: 0.12 + i * 0.07, dur: i === 3 ? 0.9 : 0.45, vol: 0.22 });
    }
  },

  // A deep boom for a bomb: a punchy low thump, a dark blast and a long rumble.
  boom() {
    if (!ready()) return;
    boomFx();
  },

  // A happy flourish for clearing the board or solving a trick set.
  fanfare() {
    if (!ready()) return;
    [0, 2, 4, 5].forEach((s, i) => tone(SCALE[s], { at: i * 0.09, dur: i === 3 ? 0.5 : 0.15, type: 'triangle', vol: 0.25 }));
  },

  // A sad slide down when no moves are left.
  gameOver() {
    if (!ready()) return;
    [392, 349.23, 311.13, 261.63].forEach((f, i) =>
      tone(f, { at: i * 0.22, dur: i === 3 ? 0.7 : 0.22, type: 'triangle', vol: 0.25, to: i === 3 ? 196 : null }));
  },

  // A firework going off: a soft thump and a short crackle.
  pop() {
    if (!ready()) return;
    noise({ dur: 0.35, freq: 700, q: 0.7, vol: 0.35, wet: 0.5 });
    for (let i = 0; i < 6; i++) noise({ at: 0.25 + Math.random() * 0.5, dur: 0.03, freq: 4000, q: 1, vol: 0.12, wet: 0.3 });
  },

  // Sleigh bells and the first line of Jingle Bells on a music box.
  jingle() {
    if (!ready()) return;
    const E = 659.25, G = 783.99, C = 523.25, D = 587.33;
    const tune = [[E, 0], [E, 1], [E, 2], [E, 4], [E, 5], [E, 6], [E, 8], [G, 9], [C, 10], [D, 11], [E, 12]];
    tune.forEach(([f, b], i) => mallet(f * 2, { at: b * 0.17, dur: i === tune.length - 1 ? 1.2 : 0.4, vol: 0.2, wet: 0.5 }));
    for (let i = 0; i < 16; i++) noise({ at: i * 0.17 + (i % 2) * 0.05, dur: 0.06, freq: 7000, q: 3, vol: 0.08, wet: 0.4 });
  },

  // "We wish you a merry Christmas" on a music box, with a soft bell under it.
  carol() {
    if (!ready()) return;
    const D = 587.33, G = 783.99, A = 880, Fs = 739.99, E = 659.25;
    const tune = [[D, 0, 1], [G, 1, 1], [G, 2, 0.5], [A, 2.5, 0.5], [G, 3, 0.5], [Fs, 3.5, 0.5], [E, 4, 1], [E, 5, 1.6]];
    tune.forEach(([f, b, len]) => mallet(f * 2, { at: b * 0.26, dur: 0.3 + len * 0.35, vol: 0.2, wet: 0.5 }));
    [0, 4].forEach(b => mallet(G / 2, { at: b * 0.26, dur: 1.2, vol: 0.12, wet: 0.5 }));
  },

  // A short carol phrase on a music box: TUNES[name] = [[freq, beat, length], ...].
  tune(name) {
    if (!ready() || !TUNES[name]) return;
    const { notes, beat = 0.26 } = TUNES[name];
    notes.forEach(([f, b, len = 1]) => mallet(f * 2, { at: b * beat, dur: 0.3 + len * 0.35, vol: 0.2, wet: 0.5 }));
  },

  // A soft snowy thud.
  thud() {
    if (!ready()) return;
    noise({ dur: 0.12, freq: 500, q: 0.8, vol: 0.25, wet: 0.2 });
  },

  // A magic glissando: chimes running up the scale.
  sparkle() {
    if (!ready()) return;
    SCALE.forEach((f, i) => tone(f * (i > 6 ? 1 : 2), { at: i * 0.045, dur: 0.5, type: 'sine', vol: 0.09 }));
  },

  // A coin dropping in the piggy bank: two quick bright notes, higher as it fills.
  coin(step = 0) {
    if (!ready()) return;
    const f = SCALE[Math.min(step, SCALE.length - 1)] * 1.5;
    tone(f, { dur: 0.08, type: 'square', vol: 0.05 });
    tone(f * 4 / 3, { at: 0.07, dur: 0.35, type: 'triangle', vol: 0.16 });
  },

  // The bank about to burst: coins rattling faster over a rising whirr.
  rattle() {
    if (!ready()) return;
    for (let i = 0; i < 14; i++) noise({ at: 0.8 * (1 - (1 - i / 14) ** 1.6), dur: 0.05, freq: 3500 + i * 250, q: 4, vol: 0.14 + i * 0.01 });
    tone(160, { dur: 0.8, type: 'triangle', vol: 0.2, to: 900 });
  },

  // Coin Storm: a coin slamming into its square, brighter for a big one.
  coinLock(n = 0, big = false) {
    if (!ready()) return;
    noise({ dur: 0.07, freq: 900, q: 0.8, vol: 0.3, wet: 0.2 });
    const f = SCALE[n % SCALE.length] * 1.5;
    tone(f, { dur: 0.25, type: 'triangle', vol: 0.16 });
    if (big) [1.25, 1.5, 2].forEach((k, i) => tone(f * k, { at: 0.06 + i * 0.06, dur: 0.4, type: 'triangle', vol: 0.14 }));
  },

  // The reels: ticks for as long as they spin, slowing at the end.
  whirl(secs = 0.8) {
    if (!ready()) return;
    const n = Math.round(secs * 22);
    for (let i = 0; i < n; i++) noise({ at: secs * (i / n) ** 0.85, dur: 0.02, freq: 2600 + (i % 3) * 500, q: 5, vol: 0.16, wet: 0.1 });
  },

  // The payout: each coin one step higher, all the way up three octaves.
  payNote(i = 0) {
    if (!ready()) return;
    const steps = [0, 2, 4, 5, 7, 9, 11];
    const k = Math.min(i, 24);
    const f = 392 * 2 ** ((steps[k % 7] + 12 * Math.floor(k / 7)) / 12);
    tone(f, { dur: 0.16, type: 'square', vol: 0.05 });
    tone(f, { dur: 0.3, type: 'triangle', vol: 0.2 });
  },

  // The win banner: a brass-like flourish and a shower of coins.
  bigWin(big = false) {
    if (!ready()) return;
    const run = big ? [[523.25, 0], [523.25, 0.14], [523.25, 0.28], [659.25, 0.42], [783.99, 0.64], [659.25, 0.86], [1046.5, 1.02]]
      : [[523.25, 0], [659.25, 0.14], [783.99, 0.28], [1046.5, 0.42]];
    run.forEach(([f, at], i) => [1, 1.26, 1.5].forEach(k =>
      tone(f * k / 2, { at, dur: i === run.length - 1 ? 1.3 : 0.2, type: 'sawtooth', vol: 0.07 })));
    for (let i = 0; i < (big ? 30 : 14); i++) tone(SCALE[4 + Math.floor(Math.random() * 6)] * 2, { at: 0.4 + Math.random() * 1.6, dur: 0.2, type: 'sine', vol: 0.06 });
  },

  // The clock's last seconds, higher for each one.
  tick(left = 0) {
    if (!ready()) return;
    tone(1318.51 - left * 110, { dur: 0.09, type: 'square', vol: 0.09 });
  },

  // A tiny bell, when a present lands.
  chime() {
    if (!ready()) return;
    tone(SCALE[5 + Math.floor(Math.random() * 5)] * 2, { dur: 0.3, type: 'sine', vol: 0.06 });
  },
};

// ---------- Coin Storm music ----------
// A fast loop made note by note: kick, bass, hats and a running melody. It
// speeds up and adds layers as level() rises from 0 to 1.

const CHORDS = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]]; // Am F C G
let song = null;

export const music = {
  // bpm: the tempo at level 0.
  start(bpm = 138) {
    music.stop();
    if (!ready()) return;
    const bus = ctx.createGain();
    bus.gain.value = 0.55;
    bus.connect(master);
    const len = Math.floor(ctx.sampleRate * 0.05);
    const hiss = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = hiss.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    const me = { bus, level: 0, step: 0, next: ctx.currentTime + 0.05, timer: 0 };
    const note = (f, t, dur, type, vol, to = null) => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, t);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(bus);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    };
    const hat = (t, vol) => {
      const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = hiss;
      hp.type = 'highpass';
      hp.frequency.value = 6000;
      g.gain.value = vol;
      src.connect(hp).connect(g).connect(bus);
      src.start(t);
    };
    // Queue the 16th notes of the next moments; the audio clock keeps the beat.
    const queue = () => {
      if (!ready() || document.hidden) { me.next = 0; return; }
      if (me.next < ctx.currentTime) me.next = ctx.currentTime + 0.05;
      while (me.next < ctx.currentTime + 0.35) {
        const s = me.step++, t = me.next, chord = CHORDS[Math.floor(s / 16) % 4], beat = s % 4;
        if (beat === 0) note(150, t, 0.16, 'sine', 0.6, 45);
        if (beat === 2) hat(t, 0.35);
        else if (me.level > 0.3) hat(t, 0.14);
        if (beat !== 0) note(chord[0] / 2, t, 0.13, 'triangle', 0.4);
        note(chord[[0, 1, 2, 1, 0, 2, 1, 2][s % 8]] * (s % 16 < 8 ? 2 : 4), t, 0.12, 'square', 0.05 + me.level * 0.03);
        if (me.level > 0.6 && beat === 0) note(chord[2] * 4, t, 0.3, 'triangle', 0.12);
        me.next += 60 / (bpm + me.level * 32) / 4;
      }
    };
    me.timer = setInterval(queue, 100);
    song = me;
    queue();
  },
  level(value) { if (song) song.level = value; },
  stop() {
    if (!song) return;
    clearInterval(song.timer);
    const { bus } = song;
    song = null;
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    setTimeout(() => bus.disconnect(), 700);
  },
};

// For features with sounds of their own (proto/mayhem-sfx.js): the running audio, or null when it's off.
export const audio = () => (ready() ? { ctx, master, tone, noise, mallet, out } : null);
