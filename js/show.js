// What Jackpot's features (storm.js, frenzy.js) share: coins and sparks on a
// canvas over the whole screen, and the win banner. Like the machine finales
// they always play in full, also with reduced motion on.

import { sfx, music } from './sound.js?v=92';
import { haptic } from './haptics.js?v=92';

const WIN_MS = 3200; // the win banner, unless tapped away

export const wait = ms => new Promise(res => setTimeout(res, ms));
export const rnd = (a, b) => a + Math.random() * (b - a);
export const make = (tag, cls, parent) => {
  const el = document.createElement(tag);
  el.className = cls;
  parent?.append(el);
  return el;
};

// ---------- Particles: spinning coins and sparks on one full-screen canvas ----------

export function makeFx(parent) {
  const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
  const cv = make('canvas', 'storm-fx', parent);
  cv.width = W * dpr;
  cv.height = H * dpr;
  const g = cv.getContext('2d');
  g.scale(dpr, dpr);
  const coin = document.createElement('canvas'); // drawn once, stamped for every coin
  coin.width = coin.height = 64;
  const k = coin.getContext('2d');
  for (const [r, color] of [[31, '#8a5a00'], [28, '#ffc933'], [21, '#c98a06'], [18, '#ffd84d']]) {
    k.fillStyle = color;
    k.beginPath();
    k.arc(32, 32, r, 0, 7);
    k.fill();
  }
  k.fillStyle = 'rgba(255, 255, 255, 0.85)';
  k.beginPath();
  k.ellipse(23, 20, 7, 4, -0.7, 0, 7);
  k.fill();
  let bits = [], frame = 0, last = performance.now();
  const tick = now => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    g.clearRect(0, 0, W, H);
    bits = bits.filter(b => b.life > 0 && b.y < H + 40);
    for (const b of bits) {
      b.vy += b.pull * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      g.globalAlpha = Math.min(1, b.life * 2.5);
      if (b.color) {
        g.fillStyle = b.color;
        g.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size);
      } else {
        b.turn += b.spin * dt;
        const w = b.size * Math.max(0.12, Math.abs(Math.cos(b.turn)));
        g.drawImage(coin, b.x - w / 2, b.y - b.size / 2, w, b.size);
      }
    }
    g.globalAlpha = 1;
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  const add = b => { if (bits.length < 500) bits.push({ pull: 900, life: 3, turn: rnd(0, 6), spin: rnd(5, 14), ...b }); };
  const COLORS = ['#ffd84d', '#fff3b0', '#ff5fa2', '#62e6ff', '#b48cff', '#ffffff'];
  return {
    // Coins pouring from the top of the screen.
    rain(n, ms = 1200) {
      for (let i = 0; i < n; i++) setTimeout(() => add({ x: rnd(0, W), y: -30, vx: rnd(-30, 30), vy: rnd(150, 450), size: rnd(16, 34), life: 4 }), rnd(0, ms));
    },
    coins(x, y, n, power = 420) {
      for (let i = 0; i < n; i++) add({ x, y, vx: rnd(-power, power), vy: rnd(-power * 1.5, -power * 0.3), size: rnd(14, 28) });
    },
    sparks(x, y, n, power = 260, colors = COLORS) {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, Math.PI * 2), v = rnd(power * 0.3, power);
        add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, pull: 260, size: rnd(3, 7), life: rnd(0.4, 1), color: colors[Math.floor(rnd(0, colors.length))] });
      }
    },
    stop() { cancelAnimationFrame(frame); bits = []; },
  };
}

// The big number, counting up under fireworks. onTotal() runs as it appears,
// so the score may jump. Resolves when it closes, by itself or with a tap.
export async function showWin(fx, points, name, onTotal) {
  music.stop();
  const win = make('div', 'storm-win', document.body);
  make('b', '', win).textContent = name;
  const sum = make('span', '', win);
  sfx.bigWin(points >= 4000);
  haptic.fanfare();
  onTotal();
  const big = points >= 15000 ? 3 : points >= 8000 ? 2 : points >= 4000 ? 1 : 0;
  fx.rain(50 + big * 60, 1800);
  for (let k = 0; k < 4 + big * 3; k++) {
    setTimeout(() => {
      fx.sparks(rnd(0.1, 0.9) * innerWidth, rnd(0.1, 0.6) * innerHeight, 40, 340);
      if (k % 2 === 0) sfx.pop();
    }, 200 + k * 260);
  }
  const t0 = performance.now();
  const roll = setInterval(() => {
    const k = Math.min((performance.now() - t0) / 1100, 1);
    sum.textContent = `+${Math.round(points * (1 - (1 - k) ** 3)).toLocaleString()}`;
    if (k === 1) clearInterval(roll);
  }, 40);
  await wait(700); // so a tap meant for the game doesn't close it
  await Promise.race([wait(WIN_MS), new Promise(res => win.addEventListener('pointerdown', res, { once: true }))]);
  clearInterval(roll);
  win.classList.add('bye');
  await wait(250);
  win.remove();
}
