// The three machines, drawn on canvas. The sleigh is the Quest drawing.
import { MACHINES } from '../js/machines.js';

const TAU = Math.PI * 2;
export const GLOWS = {};
export function glow(g, x, y, r, color, alpha = 1) {
  if (!GLOWS[color]) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const k = c.getContext('2d'), grad = k.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, color);
    grad.addColorStop(0.35, color + '88');
    grad.addColorStop(1, color + '00');
    k.fillStyle = grad;
    k.fillRect(0, 0, 64, 64);
    GLOWS[color] = c;
  }
  g.globalAlpha = alpha;
  g.drawImage(GLOWS[color], x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
}
export function rr(g, x, y, w, h, r, fill, stroke, lw = 4) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
const poly = (g, pts, fill, stroke, lw = 4) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); }
};
const disc = (g, x, y, r, fill, stroke, lw = 4) => {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
};

// ---------- Train ----------
const INK = '#2a1216';
const PAINT = {
  plain: { body: '#e23a2e', dark: '#a81f1c', light: '#ff7a5c', trim: '#ffc933', steel: '#38424f', tank: '#2c3540', tankL: '#66788a' },
  gold: { body: '#ffc21f', dark: '#d18a00', light: '#fff0a0', trim: '#fff6cf', steel: '#7a4a00', tank: '#e89f00', tankL: '#fff0a0' },
};
function wheel(g, x, r, turn, p) {
  const y = -r;
  disc(g, x, y, r, p.steel, INK, 4);
  disc(g, x, y, r * 0.78, p.body, null);
  g.save();
  g.translate(x, y);
  g.rotate(turn / r);
  g.strokeStyle = p.trim;
  g.lineWidth = r * 0.16;
  for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(-r * 0.7, 0); g.lineTo(r * 0.7, 0); g.stroke(); }
  g.restore();
  disc(g, x, y, r * 0.24, p.trim, INK, 3);
}
// The nose is at x = 0, the rails at y = 0, about 150 tall. dist turns the wheels.
export const TRAIN_LEN = 610;
export function drawTrain(g, dist, gold = false, cars = 3, colors = []) {
  const p = gold ? PAINT.gold : PAINT.plain;
  const bob = Math.sin(dist / 17) * 2;
  // Wagons heaped with blocks.
  for (let i = cars - 1; i >= 0; i--) {
    const x = -345 - i * 118, up = Math.sin(dist / 17 + i * 1.7) * 2;
    rr(g, x + 88, -36, 32, 9, 3, p.steel, INK, 3);
    for (let b = 0; b < 7; b++) {
      const bx = x + 6 + (b % 4) * 21 + (b > 3 ? 11 : 0), by = -92 - (b > 3 ? 19 : 0) + up;
      rr(g, bx, by, 21, 21, 4, colors[(b + i) % colors.length] || p.trim, INK, 3);
      g.fillStyle = 'rgba(255,255,255,.4)';
      g.fillRect(bx + 4, by + 3, 13, 4);
    }
    poly(g, [[x - 2, -78 + up], [x + 96, -78 + up], [x + 88, -28 + up], [x + 6, -28 + up]], p.body, INK);
    rr(g, x - 4, -82 + up, 102, 11, 4, p.trim, INK, 3);
    g.fillStyle = p.dark;
    g.fillRect(x + 10, -40 + up, 74, 9);
    wheel(g, x + 22, 16, dist, p);
    wheel(g, x + 74, 16, dist, p);
  }
  // Tender coupling, then the frame.
  rr(g, -258, -38, 30, 9, 3, p.steel, INK, 3);
  g.save();
  g.translate(0, bob);
  rr(g, -236, -48, 206, 18, 4, p.dark, INK);
  // Boiler
  const tank = g.createLinearGradient(0, -112, 0, -44);
  tank.addColorStop(0, p.tank);
  tank.addColorStop(0.25, p.tankL);
  tank.addColorStop(0.5, p.tank);
  tank.addColorStop(1, '#151a20');
  if (gold) tank.addColorStop(0.99, '#a86a00');
  rr(g, -166, -110, 132, 64, 12, tank, INK);
  for (const x of [-138, -96]) rr(g, x, -111, 9, 66, 2, p.trim, INK, 2);
  // Chimney, dome, bell
  poly(g, [[-76, -110], [-54, -110], [-50, -140], [-80, -140]], p.tank, INK);
  rr(g, -87, -152, 44, 15, 5, p.trim, INK);
  g.beginPath(); g.arc(-116, -109, 15, Math.PI, 0); g.closePath();
  g.fillStyle = p.trim; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
  // Smokebox face and lamp
  rr(g, -40, -114, 18, 72, 7, p.body, INK);
  disc(g, -20, -88, 14, '#fff6cf', INK);
  disc(g, -20, -88, 8, '#ffffff');
  // Cab
  rr(g, -236, -132, 74, 90, 6, p.body, INK);
  rr(g, -222, -120, 45, 36, 5, '#ffe9a3', INK);
  g.fillStyle = 'rgba(255,255,255,.6)';
  poly(g, [[-216, -90], [-200, -116], [-190, -116], [-206, -90]], 'rgba(255,255,255,.6)');
  rr(g, -246, -145, 96, 15, 7, p.dark, INK);
  rr(g, -230, -72, 62, 9, 3, p.trim, INK, 2);
  g.fillStyle = 'rgba(255,255,255,.25)';
  g.fillRect(-242, -142, 88, 4);
  g.restore();
  // Cowcatcher
  poly(g, [[-38, -44], [-24, -44], [6, -4], [-42, -4]], p.trim, INK);
  g.strokeStyle = INK;
  g.lineWidth = 3;
  for (const k of [0, 1, 2]) { g.beginPath(); g.moveTo(-32 + k * 3, -42); g.lineTo(-32 + k * 12, -5); g.stroke(); }
  wheel(g, -206, 28, dist, p);
  wheel(g, -144, 28, dist, p);
  wheel(g, -86, 28, dist, p);
  // Drive rod
  const a = dist / 28, rx = Math.cos(a) * 15, ry = Math.sin(a) * 15;
  g.lineCap = 'round';
  for (const [w, c] of [[13, INK], [7, '#dfe6ee']]) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath(); g.moveTo(-206 + rx, -28 + ry); g.lineTo(-86 + rx, -28 + ry); g.stroke();
  }
}
export const CHIMNEY = [-65, -152];

// ---------- Dragon ----------
const SCALE = {
  plain: { body: '#35c25a', light: '#8bea84', belly: '#ffe08a', ink: '#0b3b22', fin: '#ff7a2f', horn: '#fff1c9' },
  gold: { body: '#ffc21f', light: '#fff0a0', belly: '#fff8dc', ink: '#6a3a00', fin: '#ff5a36', horn: '#ffffff' },
};
// at(s): the point s behind the nose, as [x, y]. z: size (1 = body about 40 thick).
export function drawDragon(g, at, z, t, gold = false, jaw = 0.5, length = 430) {
  const p = gold ? SCALE.gold : SCALE.plain, N = 34;
  const pts = Array.from({ length: N }, (_, i) => {
    const s = (28 + (i / (N - 1)) * length) * z, [x, y] = at(s), [x2, y2] = at(s + 6 * z), u = i / (N - 1);
    const a = Math.atan2(y - y2, x - x2), swell = u < 0.3 ? 0.72 + 0.28 * Math.sin((u / 0.3) * Math.PI / 2) : 1 - ((u - 0.3) / 0.7) ** 1.3;
    return { x, y, a, r: (3 + 19 * swell) * z };
  });
  const wing = (i, side) => {
    const q = pts[i], flap = Math.sin(t * 13) * 0.55;
    g.save();
    g.translate(q.x, q.y);
    g.rotate(q.a + side * (1.75 + flap * 0.5));
    g.scale(z, z * side);
    g.beginPath();
    g.moveTo(0, -8);
    g.quadraticCurveTo(50, -48, 128, -26);
    g.quadraticCurveTo(100, -14, 98, 8);
    g.quadraticCurveTo(78, -4, 66, 20);
    g.quadraticCurveTo(46, 2, 30, 22);
    g.quadraticCurveTo(20, 6, 0, 14);
    g.closePath();
    g.fillStyle = p.fin;
    g.fill();
    g.strokeStyle = p.ink;
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.stroke();
    g.beginPath();
    for (const [x, y] of [[98, 8], [66, 20], [30, 22]]) { g.moveTo(0, -4); g.quadraticCurveTo(x * 0.5, -26, x, y); }
    g.lineWidth = 2.5;
    g.stroke();
    g.restore();
  };
  // Tail tip
  const tail = pts[N - 1];
  g.save(); g.translate(tail.x, tail.y); g.rotate(tail.a); g.scale(z, z);
  poly(g, [[6, 0], [-14, -17], [-34, 0], [-14, 17]], p.fin, p.ink);
  g.restore();
  wing(8, 1); wing(8, -1);
  // Body: ink, color, belly, shine
  for (let i = N - 1; i >= 0; i--) disc(g, pts[i].x, pts[i].y, pts[i].r + 4 * z, p.ink);
  // Spikes along the spine
  for (let i = N - 3; i > 0; i -= 2) {
    const q = pts[i];
    g.save(); g.translate(q.x, q.y); g.rotate(q.a); g.scale(z, z);
    const h = q.r / z;
    poly(g, [[8, -h + 3], [-9, -h - 13], [-8, -h + 3]], p.fin, p.ink, 3);
    g.restore();
  }
  for (let i = N - 1; i >= 0; i--) disc(g, pts[i].x, pts[i].y, pts[i].r, p.body);
  for (let i = N - 1; i >= 0; i--) {
    const q = pts[i];
    disc(g, q.x - Math.sin(q.a) * q.r * 0.5, q.y + Math.cos(q.a) * q.r * 0.5, q.r * 0.48, p.belly);
    if (i % 2) disc(g, q.x + Math.sin(q.a) * q.r * 0.42, q.y - Math.cos(q.a) * q.r * 0.42, q.r * 0.2, p.light);
  }
  // Head
  const [hx, hy] = at(18 * z), [bx, by] = at(44 * z);
  g.save();
  g.translate(hx, hy);
  g.rotate(Math.atan2(hy - by, hx - bx));
  g.scale(z, z);
  // Whiskers, mane, horns
  g.strokeStyle = p.fin; g.lineWidth = 4; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(26, s * 10); g.quadraticCurveTo(8, s * (34 + Math.sin(t * 9) * 5), -36, s * (30 + Math.cos(t * 8) * 7)); g.stroke();
    poly(g, [[-6, s * 14], [-46, s * 30], [-18, s * 6]], p.horn, p.ink, 3.5);
    poly(g, [[-14, s * 18], [-34, s * 14], [-22, s * 2]], p.fin, p.ink, 3);
  }
  // Lower jaw swings open under the snout; seen from the side.
  g.save(); g.rotate(jaw * 0.6);
  rr(g, -8, 2, 48, 15, 8, p.belly, p.ink);
  for (const x of [18, 28]) poly(g, [[x, 3], [x + 7, 3], [x + 3.5, -6]], '#fff', null);
  g.restore();
  g.save(); g.rotate(-jaw * 0.28);
  g.beginPath();
  g.moveTo(-26, 12); g.quadraticCurveTo(-32, -24, -4, -24); g.quadraticCurveTo(14, -24, 20, -14);
  g.quadraticCurveTo(46, -18, 48, -3); g.quadraticCurveTo(46, 8, 24, 8); g.closePath();
  g.fillStyle = p.body; g.fill(); g.strokeStyle = p.ink; g.lineWidth = 4; g.stroke();
  for (const x of [26, 36]) poly(g, [[x, 7], [x + 7, 7], [x + 3.5, 16]], '#fff', null);
  disc(g, 40, -8, 3, p.ink);
  g.beginPath(); g.ellipse(4, -11, 9, 10, 0, 0, TAU); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3; g.stroke();
  g.beginPath(); g.ellipse(7, -10, 3.4, 7, 0, 0, TAU); g.fillStyle = '#d3131a'; g.fill();
  poly(g, [[-8, -24], [16, -14], [14, -20], [-4, -29]], p.ink);
  g.restore();
  g.restore();
}

// ---------- Sleigh: the Quest drawing, in 4 gallop frames ----------
export const SLEIGH = { w: 314, h: 140 };
const frames = { plain: [], gold: [] };
const fly = MACHINES.sleigh.svg.match(/<g class="fly">([\s\S]*)<\/g>\s*$/)[1];
export const sleighReady = Promise.all(['plain', 'gold'].flatMap(kind => [0, 1, 2, 3].map(i => {
  const a = [22, 8, -22, -8][i];
  const colors = { '--c0': '#ef4444', '--c1': '#f59e0b', '--c2': '#22c55e', '--c3': '#3b82f6', '--c4': '#a855f7', '--c5': '#ec4899' };
  let art = fly.replace(/var\((--c\d)\)/g, (_, v) => colors[v]);
  if (kind === 'gold') art = art.replace(/#b91c1c|#8d5a3b/g, '#ffc21f').replace(/#991b1b/g, '#d18a00').replace(/#c62828/g, '#ff9d00');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 60 314 140" width="942" height="420"><style>
.trim{fill:#ffd34d}.metal-d{fill:#6b7280}.runner{fill:none!important;stroke:#ffd34d}.leg{transform-box:fill-box;transform-origin:50% 0}
.leg.a{transform:rotate(${a}deg)}.leg.b{transform:rotate(${-a}deg)}</style>${art}</svg>`;
  const img = new Image();
  frames[kind][i] = img;
  img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  return img.decode().catch(() => {});
})));
export function drawSleigh(g, x, y, w, t, gold = false, tilt = 0) {
  const img = frames[gold ? 'gold' : 'plain'][Math.floor(t * 12) % 4], h = w * SLEIGH.h / SLEIGH.w;
  if (!img?.complete || !img.naturalWidth) return;
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.drawImage(img, -w / 2, -h / 2, w, h);
  g.restore();
}

// ---------- Blocks ----------
export const COLORS = [
  { base: '#f0463a', light: '#ff8d7c', dark: '#a91f22' },
  { base: '#33bf5b', light: '#8cec94', dark: '#12733a' },
  { base: '#3d8dff', light: '#9ccbff', dark: '#1c4fae' },
  { base: '#ffc42a', light: '#fff2ad', dark: '#c27d00' },
];
export function starPath(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.46 : r;
    g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
}
// A block's face: glossy, with its machine's sign pressed into it.
export function paintBlock(g, s, color) {
  const c = COLORS[color], b = s * 0.12, r = s * 0.2;
  rr(g, 0.5, 0.5, s - 1, s - 1, r, c.dark);
  rr(g, 0.5, 0.5, s - 1, s - b - 0.5, r, c.light);
  const face = g.createLinearGradient(0, 0, 0, s);
  face.addColorStop(0, c.light);
  face.addColorStop(0.3, c.base);
  face.addColorStop(1, c.base);
  rr(g, 0.5, s * 0.05, s - 1, s - b - s * 0.05, r, face);
  g.save();
  g.translate(s / 2, s * 0.47);
  g.scale(s / 40, s / 40);
  g.strokeStyle = g.fillStyle = c.dark;
  g.globalAlpha = 0.5;
  g.lineWidth = 3;
  if (color === 0) {
    disc(g, 0, 0, 9.5, null, c.dark, 3.4);
    for (const a of [0, 1, 2]) { const k = a * Math.PI / 3; g.beginPath(); g.moveTo(-Math.cos(k) * 9, -Math.sin(k) * 9); g.lineTo(Math.cos(k) * 9, Math.sin(k) * 9); g.stroke(); }
  } else if (color === 1) {
    g.beginPath(); g.moveTo(1, -13); g.bezierCurveTo(3, -5, 11, -3, 9, 5); g.bezierCurveTo(8, 12, -8, 12, -9, 4);
    g.bezierCurveTo(-9, 0, -6, -2, -5, -6); g.bezierCurveTo(-2, -4, 1, -6, 1, -13); g.fill();
  } else if (color === 2) {
    g.strokeRect(-9, -5, 18, 14); g.beginPath(); g.moveTo(0, -5); g.lineTo(0, 9); g.stroke();
    g.beginPath(); g.ellipse(-4.5, -9, 4.5, 3, 0.4, 0, TAU); g.ellipse(4.5, -9, 4.5, 3, -0.4, 0, TAU); g.stroke();
  } else { starPath(g, 0, 0, 12); g.fill(); }
  g.restore();
}
