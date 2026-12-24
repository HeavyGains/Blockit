// Coin Storm on screen: the feature that bursts out of the piggy bank.
// The whole storm is decided by planStorm (jackpot.js) and already saved; this
// only plays it: the lights go down, coins spin in the open squares and lock,
// finished lines blast away, then everything pays out. Like the machine
// finales it always plays in full, also with reduced motion on.

import { sfx, music } from './sound.js?v=89';
import { haptic } from './haptics.js?v=89';
import { SIZE } from './logic.js?v=89';
import { STORM_SPINS, winName } from './jackpot.js?v=89';

const AUTO_MS = 600;     // a spin starts by itself after this, if nobody taps
const SPIN_MS = 420;     // how long the first column spins
const COL_MS = 45;       // each column to the right stops this much later
const LAST_MS = 550;     // extra suspense on the last spin
const WIN_MS = 3200;     // the win banner, unless tapped away

const wait = ms => new Promise(res => setTimeout(res, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const make = (tag, cls, parent) => {
  const el = document.createElement(tag);
  el.className = cls;
  parent?.append(el);
  return el;
};
const shortValue = v => (v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${v / 1000}k` : String(v));

// ---------- Particles: spinning coins and sparks on one full-screen canvas ----------

function makeFx(parent) {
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

// ---------- The show ----------

// plan: from planStorm. cells: the board's cell elements, still showing the
// board from before the storm. onTotal(): the win is on screen, so the score
// may jump. Resolves when the player is back on their board.
export async function runStorm({ plan, cells, boardEl, bankEl, trayEl, onTotal }) {
  const stage = make('div', 'storm', document.body);
  make('div', 'storm-rays', stage);
  const fx = makeFx(document.body);
  const coinsEl = make('div', 'storm-coins', boardEl);
  const at = (el, box) => Object.assign(el.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });

  const hud = make('div', 'storm-hud', document.body);
  at(hud, bankEl.getBoundingClientRect());
  hud.innerHTML = '<b class="storm-title">COIN STORM</b><span class="storm-total">0</span>';
  const totalEl = hud.querySelector('.storm-total');
  const panel = make('div', 'storm-panel', document.body);
  at(panel, trayEl.getBoundingClientRect());
  const button = make('button', 'storm-spin', panel);
  button.type = 'button';
  button.innerHTML = '<span>SPIN</span><em></em>';
  const lamps = button.querySelector('em');
  lamps.append(...Array.from({ length: STORM_SPINS }, () => document.createElement('i')));
  document.body.classList.add('storming');

  const middle = (r, c) => {
    const b = cells[r * SIZE + c].getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2];
  };
  const place = (el, r, c) => {
    const cell = cells[r * SIZE + c];
    Object.assign(el.style, { left: `${cell.offsetLeft}px`, top: `${cell.offsetTop}px`, width: `${cell.offsetWidth}px`, height: `${cell.offsetHeight}px` });
    return el;
  };
  const shake = px => boardEl.animate(
    [0, -px, px, -px * 0.6, px * 0.6, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? px / 2 : 0}px)` })), 260);
  const shout = (text, cls = '') => {
    const el = make('div', `storm-shout ${cls}`, boardEl);
    el.textContent = text;
    el.addEventListener('animationend', () => el.remove());
  };

  let total = 0;
  const earn = points => {
    total += points;
    totalEl.textContent = total.toLocaleString();
    totalEl.animate([{ scale: 1.35 }, { scale: 1 }], 180);
  };
  const setLeft = n => {
    [...lamps.children].forEach((lamp, i) => lamp.classList.toggle('on', i < n));
    document.body.classList.toggle('storm-last', n === 1);
  };

  const live = new Map(); // 'r,c' -> { el, v } for each coin on the board
  const label = coin => { coin.el.firstChild.textContent = shortValue(coin.v); };
  function lock({ r, c, v, x2 }) {
    const el = place(make('div', `storm-coin${v >= 1000 ? ' huge' : v >= 500 ? ' big' : ''}${x2 ? ' x2' : ''}`, coinsEl), r, c);
    make('span', '', el).textContent = x2 ? 'x2' : shortValue(v);
    live.set(`${r},${c}`, { el, v, r, c });
    el.animate([{ transform: 'translateY(-160%) scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.6 }, { transform: 'scale(1.18, 0.8)', offset: 0.75 }, { transform: 'none' }], { duration: 260, easing: 'ease-in' });
    setTimeout(() => {
      fx.sparks(...middle(r, c), v >= 500 || x2 ? 26 : 10);
      sfx.coinLock(live.size, v >= 500 || x2);
      haptic.place();
      if (v >= 500 || x2) shake(5);
    }, 150);
  }

  // After the coins of a step have landed: the doubler, then finished lines.
  async function settle(step) {
    if (step.land.some(coin => coin.x2)) {
      await wait(350);
      shout('ALL COINS x2!', 'x2');
      sfx.sparkle();
      haptic.combo();
      for (const coin of live.values()) {
        coin.v *= 2;
        label(coin);
        coin.el.animate([{ scale: 1 }, { scale: 1.45 }, { scale: 1 }], 350);
        fx.sparks(...middle(coin.r, coin.c), 6, 180, ['#b48cff', '#ffffff']);
      }
      await wait(650);
    }
    const n = step.rows.length + step.cols.length;
    if (!n) return;
    await wait(300);
    shout(n > 1 ? `${n} LINES! +${step.linePay.toLocaleString()}` : `LINE! +${step.linePay.toLocaleString()}`, 'line');
    sfx.boom();
    sfx.clear(n);
    haptic.boom();
    shake(9);
    const gone = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (!step.rows.includes(r) && !step.cols.includes(c)) continue;
        gone.push(cells[r * SIZE + c]);
        cells[r * SIZE + c].classList.add('clearing');
        const coin = live.get(`${r},${c}`);
        if (coin) { coin.el.remove(); live.delete(`${r},${c}`); fx.coins(...middle(r, c), 5); }
        fx.sparks(...middle(r, c), 7, 320);
      }
    }
    earn(step.linePay);
    await wait(230);
    for (const el of gone) {
      el.classList.remove('clearing');
      el.removeAttribute('data-c');
      el.removeAttribute('data-s');
    }
    await wait(450);
  }

  // Coins whirl down every open square, then stop column by column.
  async function spin(step, last) {
    const reels = [];
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (cells[r * SIZE + c].dataset.c || live.has(`${r},${c}`)) continue;
        const el = place(make('div', 'storm-reel', coinsEl), r, c);
        const strip = make('i', '', el);
        strip.style.animationDelay = `${-Math.random() * 300}ms`;
        reels.push([c, el]);
      }
    }
    sfx.whirl((SPIN_MS + SIZE * COL_MS + (last ? LAST_MS : 0)) / 1000);
    await wait(SPIN_MS + (last ? LAST_MS : 0));
    for (let c = 0; c < SIZE; c++) {
      for (const [col, el] of reels) if (col === c) el.remove();
      step.land.filter(coin => coin.c === c).forEach(lock);
      await wait(COL_MS);
    }
    await wait(step.land.length ? 260 : 80);
  }

  // Wait for a tap on Spin, or start by itself.
  const ready = () => new Promise(res => {
    button.classList.remove('busy');
    const go = () => { clearTimeout(timer); button.removeEventListener('click', go); button.classList.add('busy'); res(); };
    const timer = setTimeout(go, AUTO_MS);
    button.addEventListener('click', go);
  });

  try {
    music.start();
    shout('COIN STORM!', 'title');
    fx.rain(70, 1500);
    haptic.fanfare();
    button.classList.add('busy');
    setLeft(STORM_SPINS);
    await wait(900);
    const [first, ...spins] = plan.steps;
    for (const coin of first.land) { lock(coin); await wait(110); }
    await wait(250);
    await settle(first);
    let left = STORM_SPINS;
    for (const step of spins) {
      await ready();
      const last = left === 1;
      setLeft(left - 1);
      await spin(step, last);
      if (step.land.length && left < STORM_SPINS) sfx.combo(2);
      if (!step.land.length) sfx.thud();
      left = step.left;
      setLeft(left);
      music.level(Math.min(live.size / 14, 1));
      await settle(step);
    }

    // Pay out what's left, one coin after another, faster and higher.
    document.body.classList.remove('storm-last');
    panel.style.visibility = 'hidden';
    await wait(350);
    let hurry = false;
    const speed = () => { hurry = true; };
    stage.addEventListener('pointerdown', speed);
    let i = 0;
    for (const { r, c, v } of plan.pay) {
      const coin = live.get(`${r},${c}`);
      coin.el.classList.add('paid');
      earn(v);
      sfx.payNote(i);
      haptic.coin();
      fx.coins(...middle(r, c), 3, 260);
      await wait(hurry ? 25 : Math.max(60, 190 - i * 9));
      i++;
    }
    await wait(300);
    stage.removeEventListener('pointerdown', speed);

    // The big number.
    music.stop();
    const win = make('div', 'storm-win', document.body);
    make('b', '', win).textContent = winName(plan.points);
    const sum = make('span', '', win);
    sfx.bigWin(plan.points >= 4000);
    haptic.fanfare();
    onTotal();
    const big = plan.points >= 15000 ? 3 : plan.points >= 8000 ? 2 : plan.points >= 4000 ? 1 : 0;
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
      sum.textContent = `+${Math.round(plan.points * (1 - (1 - k) ** 3)).toLocaleString()}`;
      if (k === 1) clearInterval(roll);
    }, 40);
    await wait(700); // so a tap meant for the payout doesn't close it
    await Promise.race([wait(WIN_MS), new Promise(res => win.addEventListener('pointerdown', res, { once: true }))]);
    clearInterval(roll);
    win.classList.add('bye');
    await wait(250);
    win.remove();
  } finally {
    music.stop();
    fx.stop();
    document.body.classList.remove('storming', 'storm-last');
    cells.forEach(el => el.classList.remove('clearing'));
    document.querySelectorAll('.storm, .storm-fx, .storm-coins, .storm-hud, .storm-panel, .storm-win, .storm-shout').forEach(el => el.remove());
  }
}
