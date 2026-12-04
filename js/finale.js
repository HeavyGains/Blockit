// The machine-complete show: fireworks, shooting stars and stardust on a
// full-screen canvas, plus each machine's own flourish (the sleigh leaves the
// picture, loops the screen trailing gold and drops presents; the factory
// fountains blocks). startMagic() returns stop(), called when the player
// taps Continue. No DOM outside the overlay is touched.

import { sfx } from './sound.js?v=80';

const FIRE = ['#ffd34d', '#ff4d5e', '#4ade80', '#ffffff', '#60a5fa', '#f472b6', '#c084fc'];
const GOLD = ['#ffd34d', '#fff3b0', '#ffe27a', '#ffffff'];
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = k => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

// A soft round glow, drawn once per color and stamped for every spark.
const sprites = new Map();
function glow(color) {
  if (sprites.has(color)) return sprites.get(color);
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = color; // any CSS color in, '#rrggbb' out, so the alpha suffixes below work
  const hex = /^#[0-9a-f]{6}$/i.test(g.fillStyle) ? g.fillStyle : '#ffd34d';
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.18, hex);
  grad.addColorStop(0.45, hex + '55');
  grad.addColorStop(1, hex + '00');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  sprites.set(color, c);
  return c;
}

export function startMagic(overlay, svg, machine, recipe = null) {
  const W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
  const S = Math.min(W, H) / 400; // scale, so phones and tablets look alike
  const layer = document.createElement('div');
  layer.className = 'magic';
  const glowCv = document.createElement('canvas');
  const solidCv = document.createElement('canvas');
  for (const cv of [glowCv, solidCv]) {
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  }
  layer.append(glowCv, solidCv);
  overlay.append(layer);
  const gx = glowCv.getContext('2d'), sx = solidCv.getContext('2d');
  gx.scale(dpr, dpr); sx.scale(dpr, dpr);

  const sparks = [];   // glowing dots that fade (fireworks, dust)
  const things = [];   // solid falling things (presents, blocks)
  const rockets = [];
  const rings = [];    // shock rings
  const timers = [];
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  let flight = null;
  let stopped = false;

  const box = svg.getBoundingClientRect();
  const mid = { x: box.left + box.width / 2, y: box.top + box.height / 2 };

  function spark(x, y, vx, vy, color, o = {}) {
    sparks.push({
      x, y, vx, vy, color, life: 0, max: o.max ?? rnd(50, 90), size: o.size ?? rnd(6, 11) * S,
      drag: o.drag ?? 0.965, grav: o.grav ?? 0.05, glitter: o.glitter ?? Math.random() < 0.35,
    });
  }

  // Firework bursts in a few shapes.
  const shapes = {
    peony: n => Array.from({ length: n }, () => [rnd(0, Math.PI * 2), rnd(0.35, 1)]),
    ring: n => Array.from({ length: n }, (_, i) => [(i / n) * Math.PI * 2, 1]),
    star: n => Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      const k = ((a / (Math.PI * 2)) * 5) % 1; // 5 points
      return [a - Math.PI / 2, 0.45 + 0.55 * Math.abs(1 - 2 * k)];
    }),
    heart: n => Array.from({ length: n }, (_, i) => {
      const t = (i / n) * Math.PI * 2;
      const x = 16 * Math.sin(t) ** 3, y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      return [Math.atan2(y, x), Math.hypot(x, y) / 17];
    }),
  };

  function burst(x, y, kind = pick(['peony', 'peony', 'ring', 'star', 'heart']), colors = null, loud = true) {
    const c1 = pick(FIRE), c2 = pick(FIRE);
    const willow = kind === 'willow';
    const n = willow ? 70 : kind === 'peony' ? 90 : 64;
    const speed = (willow ? 3.2 : 5.4) * S;
    for (const [a, r] of shapes[willow ? 'peony' : kind](n)) {
      const color = colors ? pick(colors) : willow ? pick(GOLD) : Math.random() < 0.7 ? c1 : c2;
      spark(x, y, Math.cos(a) * speed * r, Math.sin(a) * speed * r, color, {
        max: willow ? rnd(110, 150) : rnd(60, 95), drag: willow ? 0.975 : 0.955,
        grav: willow ? 0.035 : 0.05, glitter: willow || Math.random() < 0.4,
      });
    }
    rings.push({ x, y, r: 4, max: 70 * S, color: c1 });
    if (loud) sfx.pop();
  }

  function launch(x = rnd(0.15, 0.85) * W, ty = rnd(0.12, 0.42) * H, kind, colors) {
    const t = 45; // frames to climb
    rockets.push({ x, y: H + 10, vx: rnd(-0.6, 0.6), vy: -(H + 10 - ty) / t - 0.5 * 0.12 * t, ty, kind, colors });
  }

  function shootingStar() {
    const fromLeft = Math.random() < 0.5;
    const x = fromLeft ? rnd(-40, W * 0.4) : rnd(W * 0.6, W + 40), y = rnd(0, H * 0.3);
    const v = rnd(9, 13) * S;
    const vx = fromLeft ? v : -v;
    for (let i = 0; i < 14; i++) later(i * 16, () => spark(x + vx * i, y + v * 0.45 * i, vx * 0.05, 0.3, pick(GOLD), { max: 40, size: 9 * S, drag: 0.9, grav: 0, glitter: false }));
  }

  // ---------- The sleigh's flight ----------
  function startFlight() {
    const fly = svg.querySelector('.fly');
    if (!fly) return;
    const bb = fly.getBBox();
    const m = svg.getScreenCTM();
    const fw = bb.width * m.a, fh = bb.height * m.d;
    const home = { x: m.e + (bb.x + bb.width / 2) * m.a, y: m.f + (bb.y + bb.height / 2) * m.d };
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('viewBox', `${bb.x} ${bb.y} ${bb.width} ${bb.height}`);
    el.setAttribute('class', 'machine on flyer');
    el.style.width = `${fw}px`; el.style.height = `${fh}px`;
    const copy = fly.cloneNode(true);
    copy.classList.remove('fly');
    el.append(copy);
    layer.append(el);
    svg.classList.add('away');
    sfx.jingle();
    const R = Math.min(W, H) * 0.17;
    // Position along the flight, u from 0 to 1.
    const at = u => {
      if (u < 0.18) {
        const k = u / 0.18, e = k * k;
        return { x: home.x + (W + fw - home.x) * e, y: home.y + (H * 0.16 - home.y) * k - Math.sin(Math.PI * k) * 40 * S };
      }
      if (u < 0.8) {
        const k = (u - 0.18) / 0.62;
        const s = ease(clamp((k - 0.36) / 0.3, 0, 1));
        return {
          x: -fw + (W + 2 * fw) * k + R * Math.sin(2 * Math.PI * s),
          y: H * 0.34 - R * (1 - Math.cos(2 * Math.PI * s)) + Math.sin(k * Math.PI * 3) * 24 * S,
          loop: s > 0.3 && s < 0.7,
        };
      }
      const k = (u - 0.8) / 0.2, e = 1 - (1 - k) ** 3;
      return { x: -fw + (home.x + fw) * e, y: H * 0.62 + (home.y - H * 0.62) * e - Math.sin(Math.PI * e) * 50 * S };
    };
    flight = { el, at, home, fw, fh, start: performance.now(), dur: 5600, nextGift: 0, hohoho: false, angle: 0 };
  }

  function flyStep(now) {
    const f = flight;
    const u = Math.min(1, (now - f.start) / f.dur);
    const p = f.at(u), q = f.at(Math.min(1, u + 0.004));
    let a = Math.atan2(q.y - p.y, q.x - p.x);
    if (u > 0.92) a *= (1 - u) / 0.08; // level out to land
    f.angle = a;
    const scale = 1 + 0.35 * Math.sin(Math.PI * u);
    f.el.style.transform = `translate(${p.x - f.fw / 2}px, ${p.y - f.fh / 2}px) rotate(${f.angle}rad) scale(${scale})`;
    // Gold stardust off the back of the sleigh.
    const bx = p.x - Math.cos(f.angle) * f.fw * 0.45 * scale, by = p.y - Math.sin(f.angle) * f.fw * 0.45 * scale + 10 * S;
    for (let i = 0; i < 5; i++) spark(bx + rnd(-6, 6), by + rnd(-6, 6), rnd(-0.8, 0.8), rnd(-0.6, 0.6), pick(GOLD), { max: rnd(40, 80), size: rnd(5, 10) * S, drag: 0.94, grav: 0.015, glitter: true });
    if (u > 0.2 && u < 0.78 && now > f.nextGift) {
      f.nextGift = now + 300;
      things.push({ kind: 'gift', x: p.x, y: p.y + 10, vx: rnd(-1.5, 1.5), vy: rnd(-2, 0), rot: 0, vr: rnd(-0.08, 0.08), size: rnd(14, 20) * S, color: pick(['#ef4444', '#22c55e', '#3b82f6', '#a855f7', '#f59e0b']), ribbon: pick(['#ffd34d', '#ffffff']) });
    }
    if (p.loop && !f.hohoho) {
      f.hohoho = true;
      const t = document.createElement('div');
      t.className = 'hohoho';
      t.textContent = 'Ho ho ho!';
      t.style.left = `${p.x}px`; t.style.top = `${p.y - 30 * S}px`;
      layer.append(t);
      later(2200, () => t.remove());
    }
    if (u >= 1) {
      f.el.remove();
      svg.classList.remove('away');
      flight = null;
      for (let i = 0; i < 80; i++) {
        const ang = rnd(0, Math.PI * 2), v = rnd(1, 5) * S;
        spark(f.home.x, f.home.y, Math.cos(ang) * v, Math.sin(ang) * v, pick(GOLD), { glitter: true });
      }
      rings.push({ x: f.home.x, y: f.home.y, r: 10, max: 120 * S, color: '#ffd34d' });
      sfx.sparkle();
    }
  }

  // ---------- The factory's block fountain ----------
  const blockColors = [0, 1, 2, 3, 4, 5].map(i => getComputedStyle(document.documentElement).getPropertyValue(`--c${i}`).trim() || '#f5c542');
  function fountain(n) {
    for (let i = 0; i < n; i++) {
      things.push({ kind: 'block', x: mid.x + rnd(-20, 20) * S, y: box.top + box.height * 0.25, vx: rnd(-4.2, 4.2) * S, vy: rnd(-13, -8) * S, rot: rnd(0, 6), vr: rnd(-0.2, 0.2), size: rnd(12, 20) * S, color: pick(blockColors) });
    }
  }

  // ---------- The Christmas tree ----------
  // Drawing coordinates (the machine's viewBox) to the screen.
  const toScreen = (x, y) => { const m = svg.getScreenCTM(); return { x: m.e + x * m.a, y: m.f + y * m.d }; };
  const shout = (text, x, y) => {
    const t = document.createElement('div');
    t.className = 'hohoho';
    t.textContent = text;
    t.style.left = `${x}px`; t.style.top = `${y}px`;
    layer.append(t);
    later(2200, () => t.remove());
  };
  let spiral = null;
  const orbs = [];
  // A ribbon of light winds up the tree to the star; then the star bursts.
  function treeMagic() {
    sfx.carol();
    spiral = { start: performance.now(), dur: 1700 };
    later(1750, () => {
      const top = toScreen(160, 34);
      burst(top.x, top.y, 'star', GOLD);
      burst(top.x, top.y, 'ring', ['#ffffff', '#fff3b0'], false);
      rings.push({ x: top.x, y: top.y, r: 10, max: Math.max(W, H) * 0.6, color: '#ffd34d' });
      sfx.sparkle();
    });
    // The ornaments float off the tree, circle the whole screen, and come home.
    later(2300, () => {
      const colors = blockColors;
      [[136, 86, 0], [180, 92, 3], [120, 132, 2], [160, 122, 5], [200, 136, 1], [104, 176, 4], [148, 168, 0], [188, 176, 3], [224, 182, 2]].forEach(([x, y, c], i) => {
        orbs.push({ home: toScreen(x, y), color: colors[c], phase: (i / 9) * Math.PI * 2, start: performance.now() + i * 60, dur: 4200 });
      });
      const t = toScreen(160, 20);
      shout('Merry Christmas!', t.x, t.y - 30 * S);
    });
    // Glitter snow over everything.
    for (let k = 0; k < 40; k++) later(k * 180, () => {
      for (let i = 0; i < 3; i++) spark(rnd(0, W), -10, rnd(-0.4, 0.4), rnd(0.6, 1.4), pick(['#ffffff', '#e0f2fe', '#fff3b0']), { max: 260, size: rnd(5, 9) * S, drag: 1, grav: 0.004, glitter: true });
    });
  }
  function spiralStep(now) {
    const k = Math.min(1, (now - spiral.start) / spiral.dur);
    // Draw a few points along the helix up to k, so it looks like a ribbon.
    for (let j = 0; j < 4; j++) {
      const u = Math.max(0, k - j * 0.01);
      const y = 192 - 156 * u, w = 66 * (1 - u) + 4;
      const p = toScreen(160 + Math.sin(u * Math.PI * 8) * w, y);
      spark(p.x, p.y, rnd(-0.4, 0.4), rnd(-0.4, 0.4), pick(GOLD), { max: rnd(50, 80), size: rnd(8, 12) * S, drag: 0.95, grav: 0.01, glitter: true });
    }
    if (k >= 1) spiral = null;
  }
  function orbStep(now) {
    const R = { x: W * 0.4, y: H * 0.36 };
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      const k = (now - o.start) / o.dur;
      if (k < 0) continue;
      if (k >= 1) {
        orbs.splice(i, 1);
        for (let n = 0; n < 16; n++) { const a = rnd(0, Math.PI * 2), v = rnd(1, 3) * S; spark(o.home.x, o.home.y, Math.cos(a) * v, Math.sin(a) * v, o.color, { max: 40 }); }
        sfx.chime();
        continue;
      }
      // Out (0-0.2), round the screen (0.2-0.8), back home (0.8-1).
      const a = o.phase + k * Math.PI * 4;
      const ring = { x: W / 2 + Math.cos(a) * R.x, y: H * 0.45 + Math.sin(a) * R.y };
      const mix = k < 0.2 ? ease(k / 0.2) : k > 0.8 ? 1 - ease((k - 0.8) / 0.2) : 1;
      const x = o.home.x + (ring.x - o.home.x) * mix, y = o.home.y + (ring.y - o.home.y) * mix;
      const size = (10 + 10 * mix) * S;
      gx.globalAlpha = 1;
      gx.drawImage(glow(o.color), x - size * 1.6, y - size * 1.6, size * 3.2, size * 3.2);
      if (o.glyph) { sx.font = `${size * 1.6}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`; sx.textAlign = 'center'; sx.textBaseline = 'middle'; sx.fillText(o.glyph, x, y); }
      spark(x, y, rnd(-0.3, 0.3), rnd(-0.3, 0.3), o.color, { max: 30, size: 8 * S, drag: 0.9, grav: 0, glitter: false });
    }
  }

  // ---------- The effects kit: things that fly, fall and run ----------
  // Each kind: grav (per frame, scaled), draw(ctx, thing) at its center, and
  // done(thing) to end it early (a landing, a burst). New machines add kinds.
  const puff = (x, y, colors, n = 24, up = false) => {
    for (let k = 0; k < n; k++) {
      const a = up ? rnd(Math.PI, Math.PI * 2) : rnd(0, Math.PI * 2), v = rnd(1, 4) * S;
      spark(x, y, Math.cos(a) * v, Math.sin(a) * v, pick(colors), { max: 50 });
    }
  };
  const KINDS = {
    block: {
      grav: 0.35,
      draw(c, t) {
        const z = t.size, h = z / 2;
        c.fillStyle = t.color; c.fillRect(-h, -h, z, z);
        c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-h, -h, z, z * 0.18);
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-h, h - z * 0.18, z, z * 0.18);
      },
    },
    gift: {
      grav: 0.18,
      done(t) {
        if (t.y < H - 24 * S) return false;
        puff(t.x, t.y, [t.color, t.ribbon], 24, true); // a present lands and pops
        sfx.chime();
        return true;
      },
      draw(c, t) {
        const z = t.size, h = z / 2;
        c.fillStyle = t.color; c.fillRect(-h, -h, z, z);
        c.fillStyle = t.ribbon;
        c.fillRect(-z * 0.1, -h, z * 0.2, z);
        c.fillRect(-h, -z * 0.1, z, z * 0.2);
        c.beginPath(); c.ellipse(-z * 0.18, -h - z * 0.08, z * 0.18, z * 0.1, 0, 0, Math.PI * 2);
        c.ellipse(z * 0.18, -h - z * 0.08, z * 0.18, z * 0.1, 0, 0, Math.PI * 2); c.fill();
      },
    },
    // An emoji (cookie, toy, letter, note...) that tumbles under gravity.
    glyph: {
      grav: 0.25,
      draw(c, t) { c.font = `${t.size}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t.glyph, 0, 0); },
    },
    // An emoji that floats up and sways, fading out near the top.
    floater: {
      grav: -0.02,
      step(t) { t.vx = Math.sin(t.age * 0.06 + t.seed) * 1.2 * S; },
      done: t => t.y < -40,
      draw(c, t) { c.globalAlpha = clamp(t.y / (H * 0.3), 0, 1); c.font = `${t.size}px system-ui, "Apple Color Emoji", "Noto Color Emoji", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t.glyph, 0, 0); },
    },
    // A snowball on an arc; it bursts into powder when it reaches its target.
    snowball: {
      grav: 0.22,
      done(t) {
        if (t.age < t.life) return false;
        puff(t.x, t.y, ['#ffffff', '#e0f2fe', '#dbeafe'], 30);
        rings.push({ x: t.x, y: t.y, r: 4, max: 40 * S, color: '#ffffff' });
        if (Math.random() < 0.5) sfx.thud();
        return true;
      },
      draw(c, t) {
        const r = t.size / 2;
        const g = c.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c7d6ea');
        c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
      },
    },
    // A gingerbread man running along the ground, legs and arms swinging.
    ginger: {
      grav: 0.3,
      step(t) { if (t.y >= t.ground) { t.y = t.ground; t.vy = 0; } }, // run along the ground
      draw(c, t) {
        const z = t.size, step = Math.sin(t.age * 0.45);
        c.translate(0, -Math.abs(step) * z * 0.12); // bob as it runs
        c.rotate(-t.rot + (t.vx > 0 ? 0.12 : -0.12));
        if (t.vx < 0) c.scale(-1, 1);
        c.fillStyle = '#b8743a'; c.strokeStyle = '#7c4a1e'; c.lineWidth = Math.max(1, z * 0.04);
        c.lineCap = 'round';
        const limb = (x1, y1, x2, y2) => { c.lineWidth = z * 0.2; c.strokeStyle = '#b8743a'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
        limb(0, z * 0.15, -z * 0.18 - step * z * 0.12, z * 0.5); // legs
        limb(0, z * 0.15, z * 0.18 + step * z * 0.12, z * 0.5);
        limb(0, -z * 0.1, -z * 0.35, -z * 0.02 + step * z * 0.15); // arms
        limb(0, -z * 0.1, z * 0.35, -z * 0.02 - step * z * 0.15);
        c.beginPath(); c.ellipse(0, z * 0.02, z * 0.2, z * 0.26, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(0, -z * 0.32, z * 0.17, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#fff';
        for (const y of [-0.05, 0.08]) { c.beginPath(); c.arc(0, z * y, z * 0.035, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = '#3b2412';
        for (const x of [-0.06, 0.06]) { c.beginPath(); c.arc(z * x, -z * 0.35, z * 0.03, 0, Math.PI * 2); c.fill(); }
        c.strokeStyle = '#fff'; c.lineWidth = z * 0.03;
        c.beginPath(); c.arc(0, -z * 0.3, z * 0.07, 0.3, Math.PI - 0.3); c.stroke();
      },
    },
  };

  // ---------- Snowman: a snowball fight ----------
  function snowballFight() {
    sfx.tune('deck');
    const hand = toScreen(232, 132);
    const throwAt = (from, x, y, delay) => later(delay, () => {
      const life = rnd(36, 50); // frames in the air
      const g = KINDS.snowball.grav * S;
      things.push({ kind: 'snowball', x: from.x, y: from.y, vx: (x - from.x) / life, vy: (y - from.y) / life - (g * life) / 2, rot: 0, vr: 0, size: rnd(12, 18) * S, life });
    });
    // The snowman throws a volley all over the screen...
    for (let i = 0; i < 18; i++) throwAt(hand, rnd(0.05, 0.95) * W, rnd(0.05, 0.6) * H, 300 + i * 170);
    // ...and gets pelted back from both sides.
    for (let i = 0; i < 14; i++) {
      const left = i % 2 === 0;
      throwAt({ x: left ? -20 : W + 20, y: rnd(0.4, 0.9) * H }, mid.x + rnd(-0.3, 0.3) * box.width, mid.y + rnd(-0.3, 0.2) * box.height, 1200 + i * 210);
    }
    later(900, () => { const t = toScreen(160, 20); shout('Snowball fight!', t.x, t.y - 20 * S); });
    // A blizzard to finish.
    for (let k = 0; k < 30; k++) later(3600 + k * 60, () => {
      for (let i = 0; i < 4; i++) spark(rnd(-40, W), -10, rnd(1, 3) * S, rnd(2, 4) * S, '#ffffff', { max: 160, size: rnd(5, 9) * S, drag: 1, grav: 0.01, glitter: false });
    });
  }

  // ---------- Gingerbread House: the gingerbread men run out ----------
  function gingerRun() {
    sfx.tune('housetop');
    const door = toScreen(160, 196);
    for (let i = 0; i < 12; i++) later(400 + i * 380, () => {
      const right = i % 2 === 0;
      if (i < 6) {
        // Out of the front door, then off along the ground.
        things.push({ kind: 'ginger', x: door.x, y: door.y, vx: (right ? 1 : -1) * rnd(2.6, 3.6) * S, vy: -2.5 * S, rot: 0, vr: 0, size: rnd(26, 34) * S, ground: rnd(0.78, 0.92) * H });
        puff(door.x, door.y, ['#ffd34d', '#fff3b0', '#f59e0b'], 14, true);
      } else {
        // A second wave runs straight across the bottom of the screen.
        things.push({ kind: 'ginger', x: right ? -40 : W + 40, y: rnd(0.8, 0.94) * H, vx: (right ? 1 : -1) * rnd(3, 4.5) * S, vy: 0, rot: 0, vr: 0, size: rnd(30, 40) * S });
        things[things.length - 1].ground = things[things.length - 1].y;
      }
      if (i % 3 === 0) sfx.chime();
    });
    later(700, () => { const t = toScreen(160, 40); shout('Run, run, run!', t.x, t.y - 20 * S); });
    // Gumdrops and candy pop out of the roof.
    for (let k = 0; k < 10; k++) later(2600 + k * 120, () => {
      const top = toScreen(160, 70);
      things.push({ kind: 'block', x: top.x + rnd(-30, 30) * S, y: top.y, vx: rnd(-4, 4) * S, vy: rnd(-11, -7) * S, rot: rnd(0, 6), vr: rnd(-0.2, 0.2), size: rnd(10, 16) * S, color: pick(['#ef4444', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#ffffff']) });
    });
  }

  // ---------- Recipes: most machines' finales are built from these ----------
  // A recipe (machines.js, MACHINES[id].finale) lists effects and when:
  //   tune, shout: [text, ms], fountain / rain / float / orbit: { glyphs, n, at: [x, y] in
  //   drawing coordinates, ms }, fly: { sel, path: 'cross' | 'rise' | 'loop', trail: colors },
  //   blizzard, shake, aurora, bells: { at: [x, y] }, embers: { at }.
  const glyphOf = r => pick(r.glyphs || ['⭐']);
  const flyers = [];
  function flyOut({ sel, path = 'cross', trail = GOLD, ms = 400, dur = 4200 }) {
    later(ms, () => {
      const part = svg.querySelector(sel);
      if (!part) return;
      const bb = part.getBBox(), m = svg.getScreenCTM();
      const fw = bb.width * m.a, fh = bb.height * m.d;
      const home = { x: m.e + (bb.x + bb.width / 2) * m.a, y: m.f + (bb.y + bb.height / 2) * m.d };
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      el.setAttribute('viewBox', `${bb.x} ${bb.y} ${bb.width} ${bb.height}`);
      el.setAttribute('class', 'machine on flyer');
      el.style.width = `${fw}px`; el.style.height = `${fh}px`;
      el.append(part.cloneNode(true));
      layer.append(el);
      part.classList.add('gone');
      const R = Math.min(W, H) * 0.16;
      const paths = {
        // Off to the right, across the whole screen with a wave, home from the left.
        cross: u => u < 0.2 ? { x: home.x + (W + fw - home.x) * ease(u / 0.2), y: home.y - Math.sin(Math.PI * u / 0.2) * 30 * S }
          : u < 0.8 ? { x: -fw + (W + 2 * fw) * ((u - 0.2) / 0.6), y: H * 0.3 + Math.sin(((u - 0.2) / 0.6) * Math.PI * 4) * 30 * S }
          : { x: -fw + (home.x + fw) * ease((u - 0.8) / 0.2), y: H * 0.3 + (home.y - H * 0.3) * ease((u - 0.8) / 0.2) },
        // Straight up off the top, then back down with a bounce.
        rise: u => u < 0.35 ? { x: home.x, y: home.y - (home.y + fh + 20) * ease(u / 0.35) }
          : u < 0.5 ? { x: home.x, y: -fh - 20 }
          : { x: home.x, y: -fh - 20 + (home.y + fh + 20) * (1 - Math.abs(Math.cos(((u - 0.5) / 0.5) * Math.PI * 1.5)) * (1 - (u - 0.5) / 0.5)) },
        // Like cross, with a loop-de-loop in the middle.
        loop: u => {
          if (u < 0.2 || u >= 0.8) return paths.cross(u);
          const k = (u - 0.2) / 0.6, s2 = ease(clamp((k - 0.35) / 0.3, 0, 1));
          return { x: -fw + (W + 2 * fw) * k + R * Math.sin(2 * Math.PI * s2), y: H * 0.32 - R * (1 - Math.cos(2 * Math.PI * s2)) };
        },
      };
      flyers.push({ el, part, at: paths[path] || paths.cross, trail, fw, fh, path, start: performance.now(), dur });
    });
  }
  function flyersStep(now) {
    for (let i = flyers.length - 1; i >= 0; i--) {
      const f = flyers[i];
      const u = Math.min(1, (now - f.start) / f.dur);
      const p = f.at(u), q = f.at(Math.min(1, u + 0.005));
      const a = f.path === 'rise' || u > 0.95 ? 0 : clamp(Math.atan2(q.y - p.y, q.x - p.x), -1.2, 1.2) * (f.path === 'loop' ? 2.6 : 0.5);
      const scale = 1 + 0.3 * Math.sin(Math.PI * u);
      f.el.style.transform = `translate(${p.x - f.fw / 2}px, ${p.y - f.fh / 2}px) rotate(${a}rad) scale(${scale})`;
      for (let k = 0; k < 3; k++) spark(p.x + rnd(-8, 8), p.y + rnd(-8, 8), rnd(-0.6, 0.6), rnd(-0.6, 0.6), pick(f.trail), { max: rnd(40, 70), size: rnd(5, 10) * S, drag: 0.94, grav: 0.015, glitter: true });
      if (u >= 1) {
        f.el.remove(); f.part.classList.remove('gone'); flyers.splice(i, 1);
        puff(p.x, p.y, GOLD, 50);
        sfx.sparkle();
      }
    }
  }
  function runRecipe(r) {
    if (r.tune) later(r.tuneMs ?? 300, () => sfx.tune(r.tune));
    if (r.shout) later(r.shout[1] ?? 900, () => { const t = toScreen(160, 24); shout(r.shout[0], t.x, t.y - 20 * S); });
    if (r.aurora) overlay.classList.add('aurora-on');
    if (r.shake) later(r.shake.ms ?? 200, () => { svg.classList.add('shake'); later(1400, () => svg.classList.remove('shake')); });
    for (const f of [].concat(r.fly || [])) flyOut(f);
    for (const f of [].concat(r.fountain || [])) {
      for (let i = 0; i < (f.n ?? 30); i++) later((f.ms ?? 300) + i * (f.every ?? 90), () => {
        const o = toScreen(...(f.at || [160, 120]));
        things.push({ kind: f.kind || 'glyph', glyph: glyphOf(f), x: o.x + rnd(-10, 10) * S, y: o.y, vx: rnd(-4, 4) * S, vy: rnd(-12, -7) * S, rot: rnd(-1, 1), vr: rnd(-0.15, 0.15), size: rnd(22, 34) * S, color: pick(blockColors), ribbon: pick(['#ffd34d', '#ffffff']) });
      });
    }
    for (const f of [].concat(r.rain || [])) {
      for (let i = 0; i < (f.n ?? 30); i++) later((f.ms ?? 600) + i * (f.every ?? 110), () => {
        things.push({ kind: f.kind || 'glyph', glyph: glyphOf(f), x: rnd(0.04, 0.96) * W, y: -30, vx: rnd(-0.8, 0.8) * S, vy: rnd(1, 3) * S, rot: rnd(-1, 1), vr: rnd(-0.08, 0.08), size: rnd(24, 36) * S, color: pick(blockColors), ribbon: pick(['#ffd34d', '#ffffff']) });
      });
    }
    for (const f of [].concat(r.float || [])) {
      for (let i = 0; i < (f.n ?? 24); i++) later((f.ms ?? 300) + i * (f.every ?? 160), () => {
        const o = f.at ? toScreen(...f.at) : { x: rnd(0.05, 0.95) * W, y: H + 20 };
        things.push({ kind: 'floater', glyph: glyphOf(f), x: o.x + rnd(-16, 16) * S, y: o.y, vx: 0, vy: rnd(-3.5, -2) * S, rot: rnd(-0.3, 0.3), vr: 0, size: rnd(22, 34) * S, seed: rnd(0, 6) });
      });
    }
    for (const f of [].concat(r.orbit || [])) {
      later(f.ms ?? 1200, () => {
        const o = toScreen(...(f.at || [160, 120]));
        for (let i = 0; i < (f.n ?? 8); i++) orbs.push({ home: o, color: pick(FIRE), glyph: glyphOf(f), phase: (i / (f.n ?? 8)) * Math.PI * 2, start: performance.now() + i * 70, dur: f.dur ?? 4600 });
      });
    }
    if (r.bells) for (let i = 0; i < 8; i++) later(300 + i * 420, () => {
      const o = toScreen(...r.bells.at);
      rings.push({ x: o.x, y: o.y, r: 6, max: Math.max(W, H) * 0.5, color: pick(['#ffd34d', '#ffffff', '#f87171']) });
      sfx.chime();
    });
    if (r.embers) for (let i = 0; i < 60; i++) later(200 + i * 70, () => {
      const o = toScreen(...r.embers.at);
      for (let k = 0; k < 3; k++) spark(o.x + rnd(-20, 20) * S, o.y, rnd(-1, 1) * S, rnd(-6, -3) * S, pick(['#ffd34d', '#fb923c', '#ef4444', '#fff3b0']), { max: rnd(60, 110), size: rnd(6, 11) * S, drag: 0.98, grav: -0.02, glitter: true });
    });
    if (r.blizzard) for (let k = 0; k < 50; k++) later((r.blizzard.ms ?? 400) + k * 70, () => {
      for (let i = 0; i < 5; i++) spark(rnd(-60, W), -10, rnd(1, 4) * S, rnd(2, 5) * S, pick(['#ffffff', '#e0f2fe']), { max: 170, size: rnd(5, 10) * S, drag: 1, grav: 0.01, glitter: false });
    });
  }

  // ---------- The show ----------
  // A burst of gold from the machine as it powers on.
  for (let i = 0; i < 140; i++) {
    const a = rnd(0, Math.PI * 2), v = rnd(2, 9) * S;
    spark(mid.x, mid.y, Math.cos(a) * v, Math.sin(a) * v, pick(GOLD), { max: rnd(50, 90), glitter: true });
  }
  rings.push({ x: mid.x, y: mid.y, r: 20, max: Math.max(W, H) * 0.7, color: '#ffffff' });
  sfx.sparkle();

  [250, 800, 1300, 1700, 2300, 2800, 3400, 4000].forEach((ms, i) => later(ms, () => launch(undefined, undefined, i === 3 ? 'heart' : i === 5 ? 'star' : undefined)));
  [1100, 2600, 3900].forEach(ms => later(ms, shootingStar));
  // The big finish: a volley at once, then gold willows.
  later(5600, () => { for (let i = 0; i < 5; i++) launch((0.12 + i * 0.19) * W, rnd(0.15, 0.3) * H, i === 2 ? 'star' : 'ring'); });
  later(6400, () => { for (let i = 0; i < 3; i++) launch((0.25 + i * 0.25) * W, rnd(0.12, 0.22) * H, 'willow'); });
  // After that, it keeps going gently until Continue.
  let ambient = 7800;
  const keepGoing = () => later(ambient, () => {
    ambient = rnd(1300, 2200);
    launch(undefined, undefined, Math.random() < 0.25 ? 'willow' : undefined);
    if (Math.random() < 0.5) shootingStar();
    keepGoing();
  });
  keepGoing();

  if (machine === 'sleigh') later(500, startFlight);
  if (machine === 'tree') later(200, treeMagic);
  if (machine === 'snowman') later(200, snowballFight);
  if (machine === 'gingerbread') later(200, gingerRun);
  if (recipe) runRecipe(recipe);
  if (machine === 'factory') {
    for (let i = 0; i < 16; i++) later(i * 150, () => fountain(6));
    later(5600, () => fountain(40));
  }

  // ---------- Animation loop ----------
  let last = performance.now();
  function frame(now) {
    if (stopped) return;
    const dt = clamp((now - last) / 16.67, 0, 3);
    last = now;
    // Fade what's there (gives every spark a tail), then draw this frame.
    gx.globalCompositeOperation = 'destination-out';
    gx.fillStyle = `rgba(0,0,0,${clamp(0.22 * dt, 0.1, 0.6)})`;
    gx.fillRect(0, 0, W, H);
    gx.globalCompositeOperation = 'lighter';
    sx.clearRect(0, 0, W, H);

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.x += r.vx * dt; r.y += r.vy * dt; r.vy += 0.12 * dt;
      spark(r.x, r.y, rnd(-0.3, 0.3), rnd(0.5, 1.5), '#ffcf7a', { max: 22, size: 6 * S, glitter: false, grav: 0.02 });
      if (r.vy >= -0.5 || r.y <= r.ty) { rockets.splice(i, 1); burst(r.x, r.y, r.kind, r.colors); }
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      const g = rings[i];
      g.r += (g.max - g.r) * 0.12 * dt + 1;
      const alpha = 1 - g.r / g.max;
      if (alpha <= 0.02) { rings.splice(i, 1); continue; }
      gx.strokeStyle = g.color; gx.globalAlpha = alpha * 0.6; gx.lineWidth = 3 * S;
      gx.beginPath(); gx.arc(g.x, g.y, Math.max(0, g.r), 0, Math.PI * 2); gx.stroke();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += dt;
      if (p.life >= p.max) { sparks.splice(i, 1); continue; }
      const drag = p.drag ** dt;
      p.vx *= drag; p.vy = p.vy * drag + p.grav * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      let a = 1 - p.life / p.max;
      if (p.glitter && a < 0.6) a *= Math.random() < 0.5 ? 1 : 0.15;
      gx.globalAlpha = a;
      const s = p.size * (0.5 + a * 0.5);
      gx.drawImage(glow(p.color), p.x - s, p.y - s, s * 2, s * 2);
    }
    gx.globalAlpha = 1;
    for (let i = things.length - 1; i >= 0; i--) {
      const t = things[i];
      const kind = KINDS[t.kind];
      t.vy += kind.grav * S * dt;
      t.x += t.vx * dt; t.y += t.vy * dt; t.rot += t.vr * dt;
      t.age = (t.age || 0) + dt;
      if (kind.step) kind.step(t);
      if (kind.done && kind.done(t)) { things.splice(i, 1); continue; }
      if (t.y > H + 60 || t.x < -120 || t.x > W + 120) { things.splice(i, 1); continue; }
      sx.save();
      sx.translate(t.x, t.y); sx.rotate(t.rot);
      kind.draw(sx, t);
      sx.restore();
    }
    if (flight) flyStep(now);
    if (spiral) spiralStep(now);
    if (orbs.length) orbStep(now);
    if (flyers.length) flyersStep(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return function stop() {
    stopped = true;
    timers.forEach(clearTimeout);
    svg.classList.remove('away', 'shake');
    svg.querySelectorAll('.gone').forEach(el => el.classList.remove('gone'));
    overlay.classList.remove('aurora-on');
    layer.remove();
  };
}
