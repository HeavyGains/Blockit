// Machine Mayhem, a rough playable version (not linked from the game).
// Everything is drawn on one canvas, on the game's own clock (see step()).
import { SIZE, canPlace, clearLines, clearedCellCount, colorOf, emptyBoard, fullLines, nearestSpot, pieceSize, place, specialOf, trayEmpty } from '../js/logic.js';
import { sfx, music, unlock } from '../js/sound.js';
import { haptic } from '../js/haptics.js';
import { msfx } from './mayhem-sfx.js';
import * as R from './mayhem-rules.js';
import { CHIMNEY, COLORS, TRAIN_LEN, drawDragon, drawSleigh, drawTrain, glow, paintBlock, rr, sleighReady, starPath } from './mayhem-art.js';

const $ = id => document.getElementById(id);
const cv = $('c'), screen = cv.getContext('2d');
let g = screen; // drawing helpers paint here; see onCanvas()
const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = k => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const FONT = "'Lilita One', 'Trebuchet MS', sans-serif";
const NAMES = ['TRAIN', 'DRAGON', 'SLEIGH'];
const FIRE = ['#fff6c9', '#ffd23d', '#ff8a1f', '#f0381b'];

// ---------- Layout ----------
let sharp = 2; // drops when the phone can't keep up, see frame()
let W, H, cell, bx, by, bw, dock, trayY, trayH, U, backdrop, sprites = [];
function layout() {
  W = innerWidth; H = innerHeight;
  const dpr = Math.min(2, devicePixelRatio || 1, sharp);
  cv.width = W * dpr; cv.height = H * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const wide = Math.min(W, 520);
  // Header 46, machines, board, tray, test buttons 48.
  cell = Math.floor(Math.min((wide - 20) / SIZE, (H - 46 - 48 - 42) / (SIZE + 4.6)));
  bw = cell * SIZE; bx = Math.round((W - bw) / 2);
  const spare = Math.max(0, H - 46 - 48 - 42 - bw);
  const dockH = clamp(spare * 0.46, cell * 2, cell * 2.9);
  dock = [0, 1, 2].map(i => ({ x: bx + i * (bw + 6) / 3, y: 48, w: (bw - 12) / 3, h: dockH }));
  by = Math.round(48 + dockH + 34); // room for the hint line
  trayY = by + bw + 12;
  trayH = Math.min(H - 48 - trayY, cell * 3.4);
  U = cell / 44; // drawing scale
  sprites = COLORS.map((_, i) => sheet(cell * dpr, cell * dpr, k => paintBlock(k, cell * dpr, i)));
  backdrop = sheet(W * dpr, H * dpr, k => { k.scale(dpr, dpr); paintBackdrop(k); });
}
function sheet(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  draw(c.getContext('2d'));
  return c;
}
function paintBackdrop(k) {
  const sky = k.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a2a33'); sky.addColorStop(0.55, '#14515a'); sky.addColorStop(1, '#0a2a31');
  k.fillStyle = sky; k.fillRect(0, 0, W, H);
  // Big faint gears on the workshop wall
  k.fillStyle = 'rgba(255,255,255,.035)';
  for (const [x, y, r, n] of [[W * 0.08, H * 0.2, 120, 12], [W * 0.95, H * 0.52, 170, 16], [W * 0.1, H * 0.93, 130, 12]]) {
    k.save(); k.translate(x, y);
    k.beginPath(); k.arc(0, 0, r * 0.82, 0, TAU); k.arc(0, 0, r * 0.4, 0, TAU, true); k.fill();
    for (let i = 0; i < n; i++) { k.rotate(TAU / n); k.fillRect(r * 0.76, -r * 0.1, r * 0.24, r * 0.2); }
    k.restore();
  }
  // Board: a brass-edged tray
  rr(k, bx - 9, by - 7, bw + 18, bw + 18, 14, 'rgba(0,0,0,.35)');
  rr(k, bx - 8, by - 8, bw + 16, bw + 16, 13, '#c98a2b');
  rr(k, bx - 8, by - 8, bw + 16, bw + 12, 13, '#f0b94c');
  rr(k, bx - 4, by - 4, bw + 8, bw + 8, 9, '#06232a');
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) rr(k, bx + c * cell + 1, by + r * cell + 1, cell - 2, cell - 2, cell * 0.17, (r + c) % 2 ? '#0e3a43' : '#0c343c');
}
const mid = (r, c) => [bx + (c + 0.5) * cell, by + (r + 0.5) * cell];

// ---------- Clock: waits and tweens run on game time, so hits can freeze it ----------
let time = 0, freeze = 0;
let waits = [], tweens = [];
const wait = ms => new Promise(res => waits.push({ at: time + ms / 1000, res }));
const tween = (ms, fn) => new Promise(res => tweens.push({ from: time, dur: ms / 1000, fn, res }));

// ---------- State ----------
let board = emptyBoard(), tray = [null, null, null], machines = R.newMachines();
let score = 0, shown = 0, best = 0, streak = 0, misses = 0, deals = 0, starIn = 4;
let mode = 'title', busy = false, chain = 0;
let drag = null, trauma = 0, flash = 0, flashColor = '#ffffff', dark = 0, darkTo = 0, rays = 0, raysTo = 0;
let hint = '', stuckNow = false;
let bits = [], texts = [], orbs = [], rings = [], actors = [], fx = new Map(), warm = null;
try { best = Number(localStorage.getItem('mayhem.best')) || 0; } catch { /* private window */ }

const shake = v => { trauma = Math.min(1, Math.max(trauma, v)); };
const boomFlash = (a, color = '#ffffff') => { flash = a; flashColor = color; };
const bit = o => { if (bits.length < 900) bits.push({ vx: 0, vy: 0, grav: 1500, rot: 0, vr: 0, life: 1, max: 1, drag: 1, ...o, ...(o.life ? { max: o.life } : {}) }); };
const say = (text, x, y, size, color = '#ffffff', life = 0.9, o = {}) => texts.push({ text, x, y, size, color, life, max: life, vy: -60, ...o });
const ring = (x, y, max, color = '#ffffff', life = 0.45) => rings.push({ x, y, max, color, life, full: life });
const sparks = (x, y, n, colors, power = 420) => {
  for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(0.2, 1) * power; bit({ kind: 'glow', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(5, 12) * U * 1.3, color: pick(colors), life: rnd(0.3, 0.7), grav: 300, drag: 0.94 }); }
};
const smoke = (x, y, size, color = '#ffffff', o = {}) => bit({ kind: 'smoke', x, y, size, color, life: rnd(0.7, 1.2), vx: rnd(-40, 40), vy: rnd(-120, -40), grav: -60, drag: 0.97, ...o });

// ---------- Fuel ----------
function sendFuel(x, y, m, delay = 0) {
  if (m > 2) return;
  const d = dock[m];
  orbs.push({ x, y, x0: x, y0: y, cx: x + rnd(-110, 110), cy: Math.min(y, by) - rnd(0, 90), tx: d.x + d.w / 2, ty: d.y + d.h * 0.55, m, t: -delay, dur: rnd(0.42, 0.6) });
}
function arrive(m) {
  const k = machines[m], was = R.isReady(k);
  k.fuel = Math.min(k.fuel + 1, R.need(k));
  k.bump = time;
  msfx.fuel(k.fuel / R.need(k));
  if (!was && R.isReady(k)) {
    const d = dock[m];
    k.since = time;
    msfx.ready();
    haptic.combo();
    ring(d.x + d.w / 2, d.y + d.h / 2, d.w, COLORS[m].light);
    sparks(d.x + d.w / 2, d.y + d.h / 2, 26, [COLORS[m].light, '#ffd34d', '#ffffff']);
    music.level(clamp(machines.filter(R.isReady).length / 3 + 0.15, 0, 1));
    hint = `Drag the ${NAMES[m].toLowerCase()} onto the board!`;
  }
}

// ---------- A run: one machine (or all of them) smashing blocks ----------
function newRun(self, mult = 1) { return { n: 0, total: 0, mult, self, star: false, lastHaptic: 0, lastPay: 0 }; }
function smash(run, r, c, how, dir = [0, 0]) {
  const v = board[r][c];
  if (v === null) return false;
  board[r][c] = null;
  run.n++;
  const pay = R.blockPay(run.n, run.mult), color = colorOf(v), [x, y] = mid(r, c);
  run.total += pay;
  score += pay;
  if (specialOf(v) === 'gold') run.star = true;
  sfx.payNote(run.n - 1);
  if (time - run.lastHaptic > 0.07) { run.lastHaptic = time; haptic.snap(); }
  if (time - run.lastPay > 0.085) { run.lastPay = time; say(`+${pay}`, x, y, 17 + Math.min(run.n, 25) * 0.6, run.mult > 1 ? '#ffe27a' : '#ffffff', 0.7); }
  if (color !== run.self && color < 3) sendFuel(x, y, color, 0.1);
  if (how === 'train') {
    msfx.smash(run.n);
    bit({ kind: 'block', color, x, y, vx: rnd(350, 1000) + dir[0], vy: rnd(-1000, -350), rot: 0, vr: rnd(-14, 14), life: 2.2, size: cell * rnd(0.8, 1.15), grav: 2100 });
    for (let i = 0; i < 4; i++) bit({ kind: 'chip', color: COLORS[color].light, x, y, vx: rnd(0, 700), vy: rnd(-600, 100), vr: rnd(-20, 20), life: rnd(0.4, 0.9), size: rnd(4, 9) });
  } else if (how === 'dragon') {
    bit({ kind: 'ember', x, y, life: 0.5, size: cell, grav: 0, color });
    for (let i = 0; i < 6; i++) bit({ kind: 'glow', x: x + rnd(-14, 14), y: y + rnd(-14, 14), vx: rnd(-120, 120), vy: rnd(-420, -80), size: rnd(8, 18) * U, color: pick(FIRE), life: rnd(0.5, 1.1), grav: -120, drag: 0.97 });
  } else {
    bit({ kind: 'block', color, x, y, vx: dir[0] * rnd(500, 850), vy: dir[1] * rnd(400, 700) - rnd(300, 700), vr: rnd(-16, 16), life: 2, size: cell * rnd(0.7, 1), grav: 2000 });
    for (let i = 0; i < 3; i++) bit({ kind: 'chip', color: COLORS[color].light, x, y, vx: rnd(-500, 500), vy: rnd(-600, 100), vr: rnd(-20, 20), life: rnd(0.4, 0.8), size: rnd(4, 8) });
  }
  return true;
}
const actor = draw => { const a = { draw }; actors.push(a); return () => { actors = actors.filter(b => b !== a); }; };

// Rails snap across, then the train comes through.
async function runTrain(run, at, n, gold = false) {
  const z = (cell * n * 0.98 + 18) / 150, y = by + (at + n) * cell + 3;
  let x = -200, dist = 0, rails = 0, gone = 1;
  const off = actor(() => {
    // Track
    g.globalAlpha = gone;
    const to = rails * (W + 40);
    for (let k = -10; k < to; k += 26) rr(g, k, y - 4, 12, 11, 2, '#5b3a22');
    g.fillStyle = '#dbe6ee'; g.fillRect(-10, y - 4, to, 3.5); g.fillRect(-10, y + 3, to, 3);
    g.globalAlpha = 1;
    if (x < -150) return;
    // Headlight
    const beam = g.createLinearGradient(x, 0, x + 260, 0);
    beam.addColorStop(0, 'rgba(255,244,190,.75)'); beam.addColorStop(1, 'rgba(255,244,190,0)');
    g.fillStyle = beam;
    g.beginPath(); g.moveTo(x - 15 * z, y - 88 * z); g.lineTo(x + 260, y - 170 * z); g.lineTo(x + 260, y); g.closePath(); g.fill();
    g.save(); g.translate(x, y); g.scale(z, z);
    drawTrain(g, dist / z, gold, 3, COLORS.map(c => c.base));
    g.restore();
  });
  msfx.whistle();
  await tween(260, k => { rails = ease(k); });
  // The light grows at the edge while the ground trembles.
  await tween(480, k => { shake(0.12 + k * 0.25); x = -140 + k * 30; });
  msfx.chug(1.9);
  const from = -110, to = W + TRAIN_LEN * z + 40, dur = 1500 + n * 40;
  let first = true, puff = 0;
  await tween(dur, k => {
    const nx = from + (to - from) * k;
    dist += nx - x;
    x = nx;
    shake(0.3);
    for (let c = 0; c < SIZE; c++) if (mid(0, c)[0] < x + 6) for (let r = at; r < Math.min(at + n, SIZE); r++) {
      if (!smash(run, r, c, 'train')) continue;
      if (first) {
        first = false;
        msfx.crash(); haptic.boom(); freeze = 0.09; shake(1); boomFlash(0.55);
        ring(x, y - 60 * z, 190, '#fff3b0');
      } else shake(0.6);
      sparks(...mid(r, c), 3, ['#ffffff', '#ffd34d', '#ff9d3d']);
    }
    if (time > puff) {
      puff = time + 0.035;
      smoke(x + CHIMNEY[0] * z, y + CHIMNEY[1] * z, rnd(16, 26) * z, gold ? '#ffe9a3' : '#f3f7fa', { vx: rnd(-160, -40) });
      if (Math.random() < 0.7) sparks(x - rnd(80, 230) * z, y, 1, ['#ffe27a', '#ffffff'], 260);
    }
  });
  await tween(180, k => { gone = 1 - k; });
  off();
}

// A path through points, measured so a body can follow it at any speed.
function pathOf(points) {
  const pts = [];
  for (let i = 1; i < points.length - 2; i++) {
    const [a, b, c, d] = points.slice(i - 1, i + 3);
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      pts.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
    }
  }
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  const at = s => {
    if (s <= 0) { const [p, q] = pts, l = len[1] || 1; return [p[0] + (q[0] - p[0]) * s / l, p[1] + (q[1] - p[1]) * s / l]; }
    let lo = 0, hi = len.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= s) lo = m; else hi = m; }
    const k = Math.min((s - len[lo]) / (len[hi] - len[lo] || 1), 1), p = pts[lo], q = pts[hi];
    return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  };
  // How far along the path it first gets down to height y, after `after`.
  const reach = (y, after = 0) => { for (let i = 0; i < pts.length; i++) if (len[i] >= after && pts[i][1] >= y) return len[i]; return total; };
  return { at, total, reach };
}

// The dragon sweeps in over the machines, dives down its columns and burns them.
async function runDragon(run, at, n, gold = false) {
  const X = bx + (at + n / 2) * cell, side = X > W / 2 ? -1 : 1, z = clamp(cell * n / 88, 0.75, 1.35) * 1.05;
  const sway = cell * n * 0.2, far = side > 0 ? -1 : 1, edge = side > 0 ? 0 : W;
  const top = by - 26, out = side > 0 ? W : 0;
  const path = pathOf([
    [edge + far * 420, by + 260], [edge + far * 260, by + 180], [edge + far * 10, by + 20], [X - side * 90, Math.max(46, by - 105)], [X, top],
    [X + sway * side, by + bw * 0.28], [X - sway * side, by + bw * 0.58], [X + sway * side * 0.6, by + bw * 0.86], [X + side * 30, by + bw + 70],
    [out + side * 160, by + bw + 20], [out + side * 620, by - 200], [out + side * 700, by - 260],
  ]);
  const body = 470 * z, dive = path.reach(top, 260), floor = path.reach(by + bw - 6, dive);
  let s = 0, jaw = 0.1, breathing = false;
  const off = actor(() => {
    g.save();
    g.shadowColor = 'transparent';
    // Flames' light on the board
    if (breathing) { const [x, y] = path.at(s); g.globalCompositeOperation = 'lighter'; glow(g, x, y + cell, cell * (n + 2.4), '#ff7a1f', 0.35); }
    g.restore();
    drawDragon(g, d => path.at(s - d), z, time, gold, jaw);
  });
  const until = darkTo;
  darkTo = Math.max(darkTo, 0.45);
  msfx.roar(gold);
  haptic.boom();
  await tween(850, k => { s = dive * ease(k); jaw = 0.2 + 0.8 * Math.sin(Math.min(k * 1.3, 1) * Math.PI); shake(0.25); });
  msfx.fire(1.35);
  breathing = true;
  boomFlash(0.4, '#ffb347');
  const s0 = s;
  await tween(1150, k => {
    s = s0 + (floor - s0) * k;
    jaw = 1;
    shake(0.42);
    const [x, y] = path.at(s), front = y + cell * 1.5;
    for (let i = 0; i < 7; i++) bit({
      kind: 'fire', x: x + rnd(-8, 8), y: y + 6, vx: (X - x) * 1.5 + rnd(-1, 1) * cell * n * 2.4, vy: rnd(300, 820), size: rnd(17, 34) * U * (0.7 + n * 0.17), life: rnd(0.28, 0.5), grav: -500, drag: 0.95,
    });
    for (let r = 0; r < SIZE; r++) if (mid(r, 0)[1] < front) for (let c = at; c < Math.min(at + n, SIZE); c++) {
      if (!smash(run, r, c, 'dragon')) continue;
      if (run.n === 1) { msfx.crash(); haptic.boom(); freeze = 0.05; }
    }
  });
  breathing = false;
  darkTo = until;
  const s1 = s;
  await tween(800, k => {
    s = s1 + (path.total + body - s1) * k ** 1.3;
    jaw = 0.15;
    for (let i = 0; i < 2; i++) bit({ kind: 'glow', x: X + rnd(-0.5, 0.5) * cell * n, y: by + rnd(0, bw), vy: rnd(-140, -40), size: rnd(5, 11) * U, color: pick(FIRE), life: rnd(0.4, 0.9), grav: -60 });
  });
  off();
}

// Presents tumble out of the sleigh and blow up where the blocks are thickest.
async function runSleigh(run, spots, gold = false) {
  const w = Math.min(W * 0.72, 330), R0 = Math.min(W, H) * 0.13, y0 = by + bw * 0.16;
  const at = k => { const l = ease(clamp((k - 0.56) / 0.26, 0, 1)) * TAU; return [-w * 0.6 + (W + w * 1.2) * k + R0 * Math.sin(l), y0 - 14 + Math.sin(k * 9) * 12 - R0 * (1 - Math.cos(l)), k > 0.56 && k < 0.82 ? -l : Math.cos(k * 9) * 0.07]; };
  let k0 = 0;
  const off = actor(() => { const [x, y, a] = at(k0); glow(g, x, y, w * 0.62, '#ffd34d', 0.35); drawSleigh(g, x, y, w, time, gold, a); });
  sfx.jingle();
  msfx.bells(2.6);
  const until = darkTo;
  darkTo = Math.max(darkTo, 0.35);
  const left = spots.map((s, i) => ({ s, i, k: 0.1 + (i / spots.length) * 0.62 }));
  const falls = [];
  let sent = false;
  await tween(2700, k => {
    k0 = k;
    const [x, y, a] = at(k), bx0 = x - Math.cos(a) * w * 0.4, by0 = y - Math.sin(a) * w * 0.4 + 16;
    for (let i = 0; i < 3; i++) bit({ kind: 'glow', x: bx0 + rnd(-8, 8), y: by0 + rnd(-8, 8), vx: rnd(-50, 50), vy: rnd(-20, 70), size: rnd(5, 13) * U, color: pick(['#ffd34d', '#fff3b0', '#ffffff']), life: rnd(0.5, 1.2), grav: 60 });
    if (Math.random() < 0.6) bit({ kind: 'glow', x: rnd(0, W), y: -5, vx: rnd(-20, 20), vy: rnd(90, 170), size: rnd(5, 9), color: '#ffffff', life: 3, grav: 0 });
    if (k > 0.6 && !sent) { sent = true; say('HO HO HO!', W / 2, by + bw * 0.52, 44, '#ffffff', 1.2); }
    while (left.length && left[0].k < k) falls.push(gift(run, left.shift(), x, y));
  });
  await Promise.all(falls);
  darkTo = until;
  off();
}
async function gift(run, { s: [r, c], i }, x0, y0) {
  const [x1, y1] = mid(r, c), color = pick(['#ff4d5e', '#22c55e', '#3b82f6', '#a855f7', '#ff9d1f']), z = cell * 1.05;
  let k0 = 0;
  const off = actor(() => {
    const x = x0 + (x1 - x0) * k0, y = y0 + (y1 - y0) * k0 * k0 - Math.sin(k0 * Math.PI) * 34;
    // Target
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.globalAlpha = 0.75;
    g.beginPath(); g.arc(x1, y1, cell * (1.9 - k0 * 1.2), 0, TAU); g.stroke();
    g.globalAlpha = 1;
    g.save(); g.translate(x, y); g.rotate(k0 * 7 * (i % 2 ? 1 : -1));
    rr(g, -z / 2, -z / 2, z, z, 5, color, '#2b1020', 3);
    g.fillStyle = '#ffe27a'; g.fillRect(-z * 0.1, -z / 2, z * 0.2, z); g.fillRect(-z / 2, -z * 0.1, z, z * 0.2);
    g.beginPath(); g.ellipse(-z * 0.2, -z * 0.58, z * 0.2, z * 0.12, 0.4, 0, TAU); g.ellipse(z * 0.2, -z * 0.58, z * 0.2, z * 0.12, -0.4, 0, TAU); g.fill();
    g.restore();
  });
  msfx.fall();
  await tween(520, k => { k0 = k; });
  off();
  msfx.bang(i);
  haptic.boom();
  shake(0.75);
  boomFlash(0.22);
  freeze = 0.035;
  ring(x1, y1, cell * 2.6);
  ring(x1, y1, cell * 1.8, color);
  sparks(x1, y1, 26, [color, '#ffe27a', '#ffffff'], 620);
  for (const [y, x] of R.blast(r, c)) smash(run, y, x, 'gift', [Math.sign(x - c) || rnd(-0.6, 0.6), y - r]);
}

const WORDS = [['BOOM!', 0], ['TRAIN WRECK!', 600], ['SMASHING!', 1500], ['DEMOLISHED!', 3000], ['TOTAL WIPEOUT!', 5500]];
async function bigTotal(run, name) {
  const word = name || WORDS.filter(([, min]) => run.total >= min).pop()[0].replace('TRAIN WRECK!', ['TRAIN WRECK!', 'ROASTED!', 'SPECIAL DELIVERY!'][run.self] || 'WRECKED!');
  if (!run.n) return;
  const size = Math.min(48, (W * 1.5) / word.length);
  say(word, W / 2, by + bw * 0.42, size, '#ffc933', 1.35, { vy: -12, pop: true });
  say(`+${run.total.toLocaleString()}`, W / 2, by + bw * 0.42 + size * 1.05, 40, '#ffffff', 1.35, { vy: -12, pop: true });
  if (run.mult > 1) say(`CHAIN x${run.mult}`, W / 2, by + bw * 0.42 - size, 30, '#7df0ff', 1.35, { vy: -12, pop: true });
  sfx.bigWin(run.total >= 3000);
  haptic.fanfare();
  sparks(W / 2, by + bw * 0.42, 40, ['#ffd34d', '#ffffff', '#ff8a5c'], 700);
}

async function launch(m, at) {
  const k = machines[m];
  if (busy || !R.isReady(k)) return;
  busy = true;
  stuckNow = false;
  chain++;
  const run = newRun(m, chain), n = R.reach(k), spots = R.giftSpots(board, R.gifts(k)), lv = R.level(k);
  k.fuel = 0;
  k.uses++;
  k.away = true;
  if (m === 0) await runTrain(run, at ?? R.bestBand(board, 'train', n), n);
  if (m === 1) await runDragon(run, at ?? R.bestBand(board, 'dragon', n), n);
  if (m === 2) await runSleigh(run, spots);
  k.away = false;
  await bigTotal(run);
  if (R.level(k) > lv) { const d = dock[m]; say('LEVEL UP!', d.x + d.w / 2, d.y + d.h * 0.4, 21, '#fff2ad', 1.6, { vy: -10, pop: true }); sfx.sparkle(); }
  hint = '';
  music.level(0.15 + machines.filter(R.isReady).length / 4);
  if (run.star) { await wait(500); await mayhem(); }
  await settle();
}

// ---------- The golden star: every machine at once ----------
async function mayhem() {
  busy = true;
  const run = newRun(3, 2);
  darkTo = 0.62; raysTo = 1;
  msfx.mayhem();
  haptic.boom();
  shake(1);
  boomFlash(0.9, '#ffe9a3');
  music.level(1);
  say('MACHINE', W / 2, by + bw * 0.3, 66, '#ffc933', 1.7, { vy: 0, pop: true });
  await wait(260);
  shake(0.8);
  haptic.boom();
  say('MAYHEM!', W / 2, by + bw * 0.3 + 66, 74, '#ffffff', 1.5, { vy: 0, pop: true });
  await wait(700);
  // Gold pours in until the board is full.
  let i = 0;
  for (let r = SIZE - 1; r >= 0; r--) {
    for (let c = 0; c < SIZE; c++) if (board[r][c] === null) { board[r][c] = R.GOLD; fx.set(r * SIZE + c, { kind: 'drop', t: time + i++ * 0.006, from: r + 3 }); }
    sfx.coin(SIZE - r);
    await wait(80);
  }
  await wait(420);
  shake(0.5); sfx.thud();
  // Bottom rows, the middle columns, then presents for what's left.
  const all = [runTrain(run, 5, 3, true)];
  await wait(1250);
  all.push(runDragon(run, 0, 3, true));
  await wait(900);
  all.push(runTrain(run, 0, 2, true));
  await wait(1000);
  all.push(runSleigh(run, R.giftSpots(board, 9), true));
  await Promise.all(all);
  // Whatever still stands goes up in one last blast.
  await wait(150);
  boomFlash(1); shake(1); sfx.boom(); haptic.boom();
  ring(W / 2, by + bw / 2, W, '#ffe27a', 0.8);
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) smash(run, r, c, 'gift', [(c - 3.5) / 3, (r - 3.5) / 3]);
  sfx.bigWin(true);
  for (let j = 0; j < 9; j++) wait(j * 190).then(() => { const x = rnd(0.1, 0.9) * W, y = rnd(0.08, 0.6) * H, c = pick(['#ff4d5e', '#ffd34d', '#4ade80', '#60a5fa', '#f472b6']); sparks(x, y, 44, [c, '#ffffff', c], 560); ring(x, y, 80, c); sfx.pop(); });
  for (let j = 0; j < 40; j++) wait(j * 35).then(() => bit({ kind: 'block', color: 3, x: rnd(0, W), y: -30, vy: rnd(100, 300), vr: rnd(-8, 8), life: 3, size: rnd(16, 30), grav: 900 }));
  const total = { text: '+0', x: W / 2, y: by + bw * 0.45, size: 60, color: '#ffc933', life: 2.9, max: 2.9, vy: 0, pop: true };
  texts.push(total);
  say('MAYHEM TOTAL', W / 2, by + bw * 0.45 - 52, 32, '#ffffff', 2.9, { vy: 0, pop: true });
  await tween(1300, k => { total.text = `+${Math.round(run.total * (1 - (1 - k) ** 3)).toLocaleString()}`; });
  haptic.fanfare();
  await wait(1200);
  darkTo = 0; raysTo = 0;
  chain = 0;
}

// ---------- Turns ----------
function dealTray() {
  deals++;
  const star = --starIn <= 0;
  if (star) starIn = 6;
  tray = R.deal(board, Math.random, star);
  tray.forEach((p, i) => { p.in = time + i * 0.07; });
  if (star) hint = 'A golden star! Clear its line for MAYHEM';
}
async function deliver(red = 0) {
  const d = R.delivery(board, 4, Math.random, red);
  if (!d.added.length) return;
  board = d.board;
  for (const [r, c] of d.added) fx.set(r * SIZE + c, { kind: 'drop', t: time + (SIZE - r) * 0.05 + c * 0.012, from: r + 2 });
  await wait(430);
  sfx.thud(); haptic.place(); shake(0.35);
  await wait(200);
}
// After anything lands: refill, then see if the game goes on.
async function settle() {
  if (R.count(board) < R.LOW) await deliver();
  if (trayEmpty(tray)) dealTray();
  while (orbs.length) await wait(60); // fuel on its way may save the day
  busy = false;
  stuckNow = false;
  if (!R.stuck(board, tray)) return;
  if (machines.some(R.isReady)) {
    stuckNow = true;
    hint = 'Stuck! Send in a machine!';
    sfx.tick(2);
    return;
  }
  gameOver();
}
async function gameOver() {
  mode = 'over';
  music.stop();
  sfx.gameOver();
  haptic.gameOver();
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (board[r][c] !== null) wait((SIZE - r) * 60 + rnd(0, 120)).then(() => {
    if (board[r][c] === null || mode !== 'over') return;
    const [x, y] = mid(r, c);
    bit({ kind: 'block', color: colorOf(board[r][c]), x, y, vx: rnd(-120, 120), vy: rnd(-260, 0), vr: rnd(-6, 6), life: 2, size: cell, grav: 1800 });
    board[r][c] = null;
  });
  const record = score > best;
  if (record) { best = score; try { localStorage.setItem('mayhem.best', best); } catch { /* private window */ } }
  await wait(1500);
  $('title').textContent = score.toLocaleString();
  $('text').textContent = record ? 'New best! No room left and no machine ready.' : `No room left and no machine ready. Best: ${best.toLocaleString()}`;
  $('play').textContent = 'Play again';
  $('card').hidden = false;
}

async function drop(i, row, col) {
  const piece = tray[i];
  busy = true;
  chain = 0;
  if (hint.startsWith('Clear') || hint.startsWith('Red')) hint = '';
  board = place(board, piece, row, col, piece.color);
  tray[i] = null;
  score += piece.cells.length;
  for (const [r, c] of piece.cells) fx.set((row + r) * SIZE + col + c, { kind: 'land', t: time });
  sfx.place(); haptic.place(); shake(0.12);
  const lines = fullLines(board), n = lines.rows.length + lines.cols.length;
  let star = false;
  if (!n) { if (++misses >= 3) streak = 0; } else {
    misses = 0; streak++;
    const cells = [], pay = R.linePay(clearedCellCount(lines), n, streak);
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (lines.rows.includes(r) || lines.cols.includes(c)) cells.push([r, c]);
    const [cx, cy] = mid(row + pieceSize(piece).rows / 2 - 0.5, col + pieceSize(piece).cols / 2 - 0.5);
    cells.sort((a, b) => Math.hypot(a[0] - row, a[1] - col) - Math.hypot(b[0] - row, b[1] - col));
    await wait(70);
    sfx.clear(n); haptic.clear(n); shake(0.25 + n * 0.12);
    if (streak > 1) sfx.combo(streak);
    cells.forEach(([r, c], j) => {
      const v = board[r][c], color = colorOf(v), [x, y] = mid(r, c);
      if (specialOf(v) === 'gold') star = true;
      bit({ kind: 'pop', x, y, color, size: cell, life: 0.28 + j * 0.008, grav: 0 });
      sparks(x, y, 4, [COLORS[color].light, '#ffffff'], 300);
      sendFuel(x, y, color, 0.12 + j * 0.02);
    });
    board = clearLines(board, lines);
    score += pay;
    say(`${n > 1 ? ['', '', 'DOUBLE ', 'TRIPLE '][n] || 'MEGA ' : ''}+${pay}`, clamp(cx, 90, W - 90), cy, 27 + n * 5, '#ffffff', 1);
    if (streak > 1) say(`STREAK x${streak}`, clamp(cx, 90, W - 90), cy + 30, 20, '#7df0ff', 1);
    if (star) { await wait(350); await mayhem(); }
  }
  await settle();
}

async function start() {
  board = emptyBoard(); machines = R.newMachines();
  score = shown = 0; streak = misses = deals = chain = 0; starIn = 4;
  fx.clear(); orbs = []; texts = []; hint = 'Red blocks fuel the train. Fill a line!';
  dark = darkTo = rays = raysTo = 0;
  $('card').hidden = true;
  mode = 'play'; busy = true;
  tray = [null, null, null];
  await deliver(0.6); // enough red for the train to come soon
  dealTray();
  setTimeout(() => { if (mode === 'play') { music.start(128); music.level(0.15); } }, 120);
  busy = false;
}

// ---------- Fingers ----------
const inBox = (x, y, b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const slot = i => ({ x: bx - 6 + i * (bw + 12) / 3, y: trayY - 4, w: (bw + 12) / 3, h: trayH + 10 });
function aim() {
  if (drag.piece) {
    const { rows, cols } = pieceSize(drag.piece);
    const px = drag.x - cols * cell / 2, py = drag.y - rows * cell - cell * 1.3;
    drag.px = px; drag.py = py;
    const spot = nearestSpot((py - by) / cell, (px - bx) / cell, (r, c) => canPlace(board, drag.piece, r, c));
    if (spot && (spot.row !== drag.spot?.row || spot.col !== drag.spot?.col)) haptic.snap();
    drag.spot = spot;
    drag.lines = spot && fullLines(place(board, drag.piece, spot.row, spot.col, 0));
  } else {
    const k = machines[drag.m], n = R.reach(k), y = drag.y - cell * 0.9;
    drag.over = drag.moved && y > by - cell * 0.6 && y < by + bw + cell;
    const at = drag.m === 0 ? Math.round((y - by) / cell - n / 2) : Math.round((drag.x - bx) / cell - n / 2);
    const was = drag.at;
    drag.at = clamp(at, 0, SIZE - n);
    if (was !== drag.at && drag.over) haptic.snap();
    drag.cells = drag.m === 2 ? R.giftSpots(board, R.gifts(k)).flatMap(s => R.blast(...s)) : R.band(R.MACHINES[drag.m], drag.at, n);
  }
}
cv.addEventListener('pointerdown', e => {
  unlock();
  if (mode !== 'play' || busy || drag) return;
  const x = e.clientX, y = e.clientY;
  const m = dock.findIndex(d => inBox(x, y, d));
  if (m >= 0) {
    if (!R.isReady(machines[m])) { hint = `Clear ${['red', 'green', 'blue'][m]} blocks to fuel the ${NAMES[m].toLowerCase()}`; return; }
    drag = { id: e.pointerId, m, x, y, x0: x, y0: y, moved: false };
  } else {
    const i = [0, 1, 2].findIndex(j => tray[j] && inBox(x, y, slot(j)));
    if (i < 0) return;
    drag = { id: e.pointerId, i, piece: tray[i], x, y };
  }
  haptic.pick();
  try { cv.setPointerCapture(e.pointerId); } catch { /* gone already */ }
  aim();
});
cv.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.x = e.clientX; drag.y = e.clientY;
  if (Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 10) drag.moved = true;
  aim();
});
const letGo = (e, cancel) => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (cancel) return;
  if (d.piece) { if (d.spot) drop(d.i, d.spot.row, d.spot.col); } else if (!d.moved) launch(d.m); else if (d.over) launch(d.m, d.at);
};
cv.addEventListener('pointerup', e => letGo(e, false));
cv.addEventListener('pointercancel', e => letGo(e, true));
$('play').addEventListener('click', () => { unlock(); start(); });
$('fill').addEventListener('click', () => { unlock(); if (mode === 'play') for (let m = 0; m < 3; m++) while (!R.isReady(machines[m])) arrive(m); });
$('star').addEventListener('click', async () => { unlock(); if (mode === 'play' && !busy) { drag = null; await mayhem(); await settle(); } });
addEventListener('resize', () => { drag = null; layout(); });

// ---------- Frame ----------
function step(dt) {
  // Real time first: effects of a freeze or the shake wear off on their own.
  trauma = Math.max(0, trauma - dt * 1.7);
  flash = Math.max(0, flash - dt * 3.2);
  dark += (darkTo - dark) * Math.min(1, dt * 7);
  rays += (raysTo - rays) * Math.min(1, dt * 6);
  shown += (score - shown) * Math.min(1, dt * 9);
  if (freeze > 0) { freeze -= dt; return; }
  time += dt;
  for (const t of tweens.slice()) {
    const k = clamp((time - t.from) / t.dur, 0, 1);
    t.fn(k);
    if (k === 1) { tweens.splice(tweens.indexOf(t), 1); t.res(); }
  }
  const due = waits.filter(w => w.at <= time);
  if (due.length) { waits = waits.filter(w => w.at > time); due.forEach(w => w.res()); }
  const f = dt * 60;
  bits = bits.filter(b => (b.life -= dt) > 0 && b.y < H + 80);
  for (const b of bits) { b.vy += b.grav * dt; if (b.drag !== 1) { const d = b.drag ** f; b.vx *= d; b.vy *= d; } b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; }
  texts = texts.filter(t => (t.life -= dt) > 0);
  for (const t of texts) t.y += t.vy * dt;
  rings = rings.filter(r => (r.life -= dt) > 0);
  for (const o of orbs) o.t += dt / o.dur;
  for (const o of orbs.filter(q => q.t >= 1)) arrive(o.m);
  orbs = orbs.filter(o => o.t < 1);
}

function drawBlock(v, x, y, s, alpha = 1) {
  g.globalAlpha = alpha;
  g.drawImage(sprites[colorOf(v)], x, y, s, s);
  if (specialOf(v) === 'gold') {
    const p = 1 + Math.sin(time * 7) * 0.12;
    glow(g, x + s / 2, y + s / 2, s * 0.95 * p, '#ffe27a', alpha * 0.9);
    g.globalAlpha = alpha;
    starPath(g, x + s / 2, y + s / 2, s * 0.42 * p);
    g.fillStyle = '#ffd21f'; g.fill(); g.strokeStyle = '#7a3d00'; g.lineWidth = s * 0.06; g.lineJoin = 'round'; g.stroke();
  }
  g.globalAlpha = 1;
}
function drawPiece(p, x, y, s, alpha = 1) {
  p.cells.forEach(([r, c], i) => drawBlock(p.special?.i === i ? { c: p.color, s: 'gold' } : p.color, x + c * s, y + r * s, s, alpha));
}
function label(text, x, y, size, color = '#fff', align = 'center', edge = '#0a1c22') {
  g.font = `${size}px ${FONT}`;
  g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (edge) { g.strokeStyle = edge; g.lineWidth = size * 0.22; g.strokeText(text, x, y); }
  g.fillStyle = color; g.fillText(text, x, y);
}
// A machine standing still, in a box w x h centered at (x, y).
function portrait(m, x, y, w, h, live, gold = false) {
  const t = live ? time : 0;
  g.save();
  g.translate(x, y);
  if (m === 0) { const z = Math.min(w / 255, h / 172); g.translate(118 * z, 76 * z); g.scale(z, z); drawTrain(g, live ? time * 60 : 0, gold, 0); }
  if (m === 1) {
    const z = Math.min(w / 330, h / 205);
    g.scale(z, z);
    // Coiled, looking right.
    drawDragon(g, d => { const u = d / 100; return [112 - d * 0.62 + Math.cos(u * 2.1) * 14, -44 + Math.sin(u * 1.75 + t * 2) * 34 * Math.min(1, u) + u * 17]; }, 1, live ? time * 0.6 : 1, gold, live ? 0.35 + 0.35 * Math.sin(time * 5) : 0.1, 330);
  }
  if (m === 2) drawSleigh(g, 0, live ? Math.sin(time * 5) * 2 : 0, Math.min(w, h * 2.1), t, gold);
  g.restore();
}
// The bays: a machine is a dark shape that fills with color from the bottom.
const bay = [0, 1, 2].map(() => ({ key: '' }));
function drawDock() {
  dock.forEach((d, m) => {
    const k = machines[m], ready = R.isReady(k), fill = k.fuel / R.need(k), c = COLORS[m];
    const lift = ready ? Math.abs(Math.sin((time - (k.since || 0)) * 5)) * 3 : 0;
    rr(g, d.x, d.y, d.w, d.h, 11, ready ? c.dark : '#082a31', ready ? '#ffd34d' : '#2b6a74', ready ? 3.5 : 2);
    const cx = d.x + d.w / 2, cy = d.y + d.h * 0.44, w = d.w - 14, h = d.h - 32;
    if (ready) { g.save(); g.beginPath(); g.roundRect(d.x + 2, d.y + 2, d.w - 4, d.h - 4, 9); g.clip(); sunburst(cx, cy, d.w, 'rgba(255,226,122,.35)'); g.restore(); }
    const held = drag && drag.m === m && drag.moved;
    if (!k.away && !held) {
      if (ready) portrait(m, cx, cy - lift, w, h, true);
      else {
        const b = bay[m], key = `${w | 0}x${h | 0}`, dpr = Math.min(2, devicePixelRatio || 1, sharp);
        if (b.key !== key && (m < 2 || warm)) {
          b.key = key;
          const paint = () => sheet(w * dpr, h * dpr, q => { onCanvas(q, () => { q.scale(dpr, dpr); portrait(m, w / 2, h / 2, w, h, false); }); });
          b.full = paint();
          b.dim = paint();
          const q = b.dim.getContext('2d');
          q.setTransform(1, 0, 0, 1, 0, 0);
          q.globalCompositeOperation = 'source-atop'; q.fillStyle = '#1b525c'; q.fillRect(0, 0, w * dpr, h * dpr);
        }
        if (b.full) {
          const bump = 1 + Math.max(0, 0.16 - (time - (k.bump || -9)) * 0.9), sh = b.full.height * (1 - fill);
          g.save(); g.translate(cx, cy); g.scale(bump, bump);
          g.drawImage(b.dim, -w / 2, -h / 2, w, h);
          if (fill > 0) g.drawImage(b.full, 0, sh, b.full.width, b.full.height - sh, -w / 2, -h / 2 + h * (1 - fill), w, h * fill);
          g.restore();
        }
      }
    }
    // Fuel gauge, or the call to launch
    const y = d.y + d.h - 13;
    if (ready) label('DRAG ME!', cx, y - 1 - lift * 0.5, 15 + Math.sin(time * 9) * 1, '#fff2ad');
    else {
      rr(g, d.x + 9, y - 6, d.w - 18, 12, 6, '#03161a');
      if (fill > 0) rr(g, d.x + 9, y - 6, Math.max(12, (d.w - 18) * fill), 12, 6, c.base);
    }
    if (R.level(k) > 1) label(`Lv ${R.level(k)}`, d.x + d.w - 8, d.y + 13, 14, '#ffe27a', 'right');
  });
}
// Lets the drawing helpers paint on another canvas.
function onCanvas(q, fn) { g = q; try { fn(); } finally { g = screen; } }

function sunburst(x, y, r, color, n = 14) {
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + time * 0.7; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a + TAU / n / 2) * r, y + Math.sin(a + TAU / n / 2) * r); }
  g.fill();
}

function draw() {
  g.save();
  g.clearRect(0, 0, W, H);
  const s = trauma * trauma * 15;
  if (s > 0.1) { g.translate(rnd(-s, s), rnd(-s, s)); }
  g.drawImage(backdrop, 0, 0, W, H);
  // Header
  label(Math.round(shown).toLocaleString(), bx, 25, 32, '#ffffff', 'left');
  label(`Best ${Math.max(best, Math.round(shown)).toLocaleString()}`, bx + bw, 25, 17, '#9fd6da', 'right');
  drawDock();
  if (rays > 0.01) { g.globalAlpha = rays; sunburst(W / 2, by + bw / 2, H, 'rgba(255,201,51,.3)', 18); g.globalAlpha = 1; }
  // Board
  const glowLines = drag?.piece && drag.spot && drag.lines;
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
    const v = board[r][c];
    if (v === null) continue;
    const e = fx.get(r * SIZE + c);
    let y = by + r * cell, z = 1;
    if (e) {
      const k = time - e.t;
      if (e.kind === 'drop') {
        const u = clamp(k / 0.32, 0, 1);
        if (k <= 0) continue;
        y -= e.from * cell * (1 - u * u);
        if (k > 0.32) { z = 1 + 0.12 * Math.sin(clamp((k - 0.32) / 0.16, 0, 1) * Math.PI); }
        if (k > 0.5) fx.delete(r * SIZE + c);
      } else { z = 1 + 0.2 * Math.sin(clamp(k / 0.2, 0, 1) * Math.PI); if (k > 0.2) fx.delete(r * SIZE + c); }
    }
    drawBlock(v, bx + c * cell + cell * (1 - z) / 2, y + cell * (1 - z) / 2, cell * z);
    if (glowLines && (drag.lines.rows.includes(r) || drag.lines.cols.includes(c))) rr(g, bx + c * cell + 1, by + r * cell + 1, cell - 2, cell - 2, cell * 0.2, `rgba(255,255,255,${0.35 + 0.15 * Math.sin(time * 12)})`);
  }
  if (drag?.piece && drag.spot) drawPiece(drag.piece, bx + drag.spot.col * cell, by + drag.spot.row * cell, cell, 0.5);
  if (drag && drag.m >= 0 && drag.over) {
    const c = COLORS[drag.m], hits = new Set(drag.cells.map(([y, x]) => y * SIZE + x));
    for (const id of hits) {
      const r = Math.floor(id / SIZE), q = id % SIZE, full = board[r][q] !== null;
      rr(g, bx + q * cell + 1.5, by + r * cell + 1.5, cell - 3, cell - 3, cell * 0.2, full ? `rgba(255,240,170,${0.45 + 0.2 * Math.sin(time * 12)})` : c.base + '40', full ? '#fff' : c.light + '88', 2);
    }
  }
  // Tray
  for (let i = 0; i < 3; i++) {
    const p = tray[i], b = slot(i);
    if (!p || drag?.i === i) continue;
    const { rows, cols } = pieceSize(p), k = clamp((time - (p.in || 0)) / 0.28, 0, 1);
    if (!k) continue;
    const z = Math.min((b.w - 14) / Math.max(cols, 4), (b.h - 8) / Math.max(rows, 4), cell * 0.62) * (k < 1 ? 1 + 0.25 * Math.sin(k * Math.PI) : 1) * (0.3 + 0.7 * k);
    drawPiece(p, b.x + (b.w - cols * z) / 2, b.y + (b.h - rows * z) / 2, z, stuckNow ? 0.35 : 1);
  }
  if (mode === 'play' && hint && !busy && !drag) {
    const bob = Math.sin(time * 5) * 2;
    label(hint, W / 2, by - 21 + bob, Math.min(20, W / hint.length * 1.75), stuckNow ? '#ff9d8a' : '#fff2ad');
  }
  if (dark > 0.01) { g.fillStyle = `rgba(2,10,16,${dark})`; g.fillRect(-20, -20, W + 40, by - 8); g.fillRect(-20, by + bw + 8, W + 40, H); g.fillStyle = `rgba(2,10,16,${dark * 0.2})`; g.fillRect(-20, by - 8, W + 40, bw + 16); }
  // Things behind the machines, then the machines, then glows
  const later = [];
  for (const b of bits) {
    const k = b.life / b.max;
    if (b.kind === 'glow' || b.kind === 'fire' || b.kind === 'ember') { later.push(b); continue; }
    if (b.kind === 'block') { if (b.size > cell * 0.95) { later.push(b); continue; } spin(b, k); } else if (b.kind === 'chip') {
      g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.globalAlpha = Math.min(1, k * 2); g.fillStyle = b.color; g.fillRect(-b.size / 2, -b.size / 2, b.size, b.size); g.restore();
    } else if (b.kind === 'pop') {
      const z = b.size * (0.6 + 0.5 * k); g.globalAlpha = k; g.drawImage(sprites[b.color], b.x - z / 2, b.y - z / 2, z, z);
      rr(g, b.x - z / 2, b.y - z / 2, z, z, z * 0.2, `rgba(255,255,255,${0.8})`); g.globalAlpha = 1;
    } else if (b.kind === 'smoke') { const z = b.size * (1 + (1 - k) * 2.2); glow(g, b.x, b.y, z * 1.9, b.color, k * 0.9); }
  }
  g.globalCompositeOperation = 'lighter';
  for (const b of later) if (b.kind === 'fire') { const k = b.life / b.max; glow(g, b.x, b.y, b.size * (1.7 - k * 0.8), FIRE[Math.min(3, Math.floor((1 - k) * 4.4))], Math.min(0.5, k)); }
  g.globalCompositeOperation = 'source-over';
  for (const a of actors) a.draw();
  for (const b of later) if (b.kind === 'block') spin(b, b.life / b.max);
  g.globalCompositeOperation = 'lighter';
  for (const b of later) {
    const k = b.life / b.max;
    if (b.kind === 'glow') glow(g, b.x, b.y, b.size * (0.5 + k * 0.8), b.color, Math.min(0.7, k * 1.5));
    if (b.kind === 'ember') { glow(g, b.x, b.y, b.size * (0.6 + k), '#ff8a1f', k); glow(g, b.x, b.y, b.size * k, '#fff6c9', k); }
  }
  for (const o of orbs) {
    if (o.t < 0) { glow(g, o.x0, o.y0, 13, COLORS[o.m].base); continue; }
    const k = o.t * o.t * (3 - 2 * o.t), q = 1 - k;
    o.x = q * q * o.x0 + 2 * q * k * o.cx + k * k * o.tx; o.y = q * q * o.y0 + 2 * q * k * o.cy + k * k * o.ty;
    glow(g, o.x, o.y, 17, COLORS[o.m].light); glow(g, o.x, o.y, 8, '#ffffff');
    if (Math.random() < 0.5) bit({ kind: 'glow', x: o.x, y: o.y, size: 7, color: COLORS[o.m].base, life: 0.25, grav: 0 });
  }
  g.globalCompositeOperation = 'source-over';
  for (const r of rings) { const k = 1 - r.life / r.full; g.globalAlpha = 1 - k; g.strokeStyle = r.color; g.lineWidth = 9 * (1 - k) + 1; g.beginPath(); g.arc(r.x, r.y, r.max * (1 - (1 - k) ** 3), 0, TAU); g.stroke(); }
  g.globalAlpha = 1;
  // What the finger holds
  if (drag?.piece) drawPiece(drag.piece, drag.px, drag.py, cell, drag.spot ? 0.95 : 0.7);
  if (drag && drag.m >= 0 && drag.moved) {
    glow(g, drag.x, drag.y - cell * 0.9, cell * 2.4, '#ffd34d', 0.5);
    portrait(drag.m, drag.x, drag.y - cell * 1.2, cell * 3.2, cell * 2.2, true);
    if (drag.over) label(`${R.blocksIn(board, [...new Set(drag.cells.map(([y, x]) => y * SIZE + x))].map(i => [Math.floor(i / SIZE), i % SIZE]))} blocks`, drag.x, drag.y - cell * 2.6, 20, '#fff');
  }
  for (const t of texts) {
    const age = t.max - t.life, z = t.pop ? (age < 0.13 ? 2.4 - 1.4 * (age / 0.13) : 1 + 0.02 * Math.sin(time * 14)) : Math.min(1, 0.5 + age * 6);
    g.save(); g.translate(clamp(t.x, 10, W - 10), t.y); g.scale(z, z); g.globalAlpha = Math.min(1, t.life * 4);
    let size = t.size; g.font = `${size}px ${FONT}`;
    size *= Math.min(1, (W - 24) / g.measureText(t.text).width);
    label(t.text, 0, 0, size, t.color);
    g.restore();
  }
  if (flash > 0.01) { g.globalAlpha = Math.min(1, flash); g.fillStyle = flashColor; g.fillRect(-20, -20, W + 40, H + 40); g.globalAlpha = 1; }
  g.restore();
}
function spin(b, k) { g.save(); g.translate(b.x, b.y); g.rotate(b.rot); g.globalAlpha = Math.min(1, k * 4); g.drawImage(sprites[b.color], -b.size / 2, -b.size / 2, b.size, b.size); g.restore(); }

let last = performance.now(), manual = false, slow = 0;
function frame(now) {
  if (manual) return;
  const ms = now - last;
  slow = ms > 26 && ms < 200 ? slow + 1 : Math.max(0, slow - 1);
  if (slow > 40 && sharp > 1) { sharp = sharp > 1.5 ? 1.5 : 1; slow = 0; bay.forEach(b => { b.key = ''; }); layout(); }
  step(Math.min(ms / 1000, 0.045));
  last = now;
  draw();
  requestAnimationFrame(frame);
}
layout();
sleighReady.then(() => { warm = true; });
// The title screen: the train goes by now and then.
(async () => { while (mode === 'title') { await wait(700); if (mode !== 'title') break; await titlePass(); } })();
async function titlePass() {
  const z = 0.62, y = H - 62;
  let x = 0;
  const off = actor(() => { if (mode !== 'title') return; g.save(); g.translate(x, y); g.scale(z, z); drawTrain(g, x / z, false, 3, COLORS.map(c => c.base)); g.restore(); });
  await tween(3600, k => { x = -20 + (W + TRAIN_LEN * z + 40) * k; if (mode === 'title' && Math.random() < 0.4) smoke(x + CHIMNEY[0] * z, y + CHIMNEY[1] * z, 11); });
  off();
}
requestAnimationFrame(frame);

// For tests: drive the clock and read the state.
window.mayhem = {
  hold() { manual = true; }, step, draw, go() { manual = false; last = performance.now(); requestAnimationFrame(frame); },
  get state() { return { board, tray, machines, score, busy, mode, bits: bits.length, hint, dock, bx, by, cell, trayY, stuckNow, deals }; },
  set board(b) { board = b; }, drop, launch, mayhem, settle, slot,
};
