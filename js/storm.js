// Coin Storm on screen: the feature that bursts out of the piggy bank.
// The whole storm is decided by planStorm (jackpot.js) and already saved; this
// only plays it: the lights go down, coins spin in the open squares and lock,
// finished lines blast away, then everything pays out.

import { makeFx, make, showWin, wait } from './show.js?v=90';
import { sfx, music } from './sound.js?v=90';
import { haptic } from './haptics.js?v=90';
import { SIZE } from './logic.js?v=90';
import { STORM_SPINS, winName } from './jackpot.js?v=90';

const AUTO_MS = 600;     // a spin starts by itself after this, if nobody taps
const SPIN_MS = 420;     // how long the first column spins
const COL_MS = 45;       // each column to the right stops this much later
const LAST_MS = 550;     // extra suspense on the last spin

const shortValue = v => (v >= 10000 ? `${Math.round(v / 1000)}k` : v >= 1000 ? `${v / 1000}k` : String(v));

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

    await showWin(fx, plan.points, winName(plan.points), onTotal);
  } finally {
    music.stop();
    fx.stop();
    document.body.classList.remove('storming', 'storm-last');
    cells.forEach(el => el.classList.remove('clearing'));
    document.querySelectorAll('.storm, .storm-fx, .storm-coins, .storm-hud, .storm-panel, .storm-win, .storm-shout').forEach(el => el.remove());
  }
}
