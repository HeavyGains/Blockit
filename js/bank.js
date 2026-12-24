// The piggy bank above the board in Jackpot mode: how it looks and moves.
// The rules (when it bursts, what it pays) are in jackpot.js.
// Like the machine finales, this always plays, also with reduced motion on:
// it is the point of the mode.

import { sfx } from './sound.js?v=92';
import { haptic } from './haptics.js?v=92';
import { BANK_FULL } from './jackpot.js?v=92';

const FLY_MS = 520;   // one coin's flight
const FLY_GAP = 110;  // between coins
const RATTLE_MS = 800; // the shaking before a burst

const wait = ms => new Promise(res => setTimeout(res, ms));
const el = document.getElementById('bank');
const pig = el.querySelector('.pig');
const count = el.querySelector('.bank-count');

// Show the bank holding this many coins: fatter and more restless as it fills.
export function drawBank(coins, show = true) {
  document.body.classList.toggle('banking', show);
  el.hidden = !show;
  el.classList.remove('burst');
  const fill = Math.min(coins / BANK_FULL, 1);
  el.style.setProperty('--fill', fill);
  el.dataset.mood = fill >= 0.75 ? 'wild' : fill >= 0.45 ? 'restless' : 'calm';
  count.textContent = coins;
}

function coinAt(x, y) {
  const coin = document.createElement('i');
  coin.className = 'flycoin';
  coin.style.left = `${x}px`;
  coin.style.top = `${y}px`;
  document.body.append(coin);
  return coin;
}

const middle = node => {
  const b = node.getBoundingClientRect();
  return [b.left + b.width / 2, b.top + b.height / 2];
};

// Fly coins from these screen points into the bank, which held `before`.
export async function flyCoins(points, before) {
  const [tx, ty] = middle(pig);
  await Promise.all(points.map(async ([x, y], i) => {
    await wait(i * FLY_GAP);
    const coin = coinAt(x, y);
    const dx = tx - x, dy = ty - 14 - y;
    const fly = coin.animate([
      { transform: 'translate(-50%, -50%) scale(1)' },
      { transform: `translate(-50%, -50%) translate(${dx * 0.35}px, ${dy * 0.35 - 40}px) scale(1.7) rotateY(360deg)`, offset: 0.45 },
      { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0.6) rotateY(720deg)` },
    ], { duration: FLY_MS, easing: 'ease-in' });
    await fly.finished.catch(() => {});
    coin.remove();
    drawBank(before + i + 1);
    sfx.coin(before + i);
    haptic.coin();
    pig.animate([{ scale: 1 }, { scale: '1.18 0.86' }, { scale: '0.94 1.1' }, { scale: 1 }], 220);
  }));
}

// The bank rattles, then bursts and sprays coins. A Coin Storm follows, so this
// ends at the bang; drawBank brings the pig back afterwards.
export async function burstBank() {
  el.dataset.mood = 'bursting';
  sfx.rattle();
  haptic.combo();
  await wait(RATTLE_MS);
  sfx.boom();
  haptic.boom();
  const [x, y] = middle(pig);
  el.classList.add('burst');
  const flash = document.createElement('i');
  flash.className = 'bank-flash';
  document.body.append(flash);
  setTimeout(() => flash.remove(), 600);
  for (let i = 0; i < 36; i++) {
    const coin = coinAt(x, y);
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 150;
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d - 60;
    const spin = (Math.random() - 0.5) * 1440;
    coin.animate([
      { transform: 'translate(-50%, -50%) scale(0.5)', opacity: 1, easing: 'ease-out' },
      { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotateY(${spin / 2}deg)`, opacity: 1, offset: 0.4, easing: 'ease-in' },
      { transform: `translate(-50%, -50%) translate(${dx * 1.4}px, ${dy + innerHeight * 0.7}px) rotateY(${spin}deg)`, opacity: 0.9 },
    ], { duration: 1300 + Math.random() * 400, fill: 'forwards' }).finished.catch(() => {}).then(() => coin.remove());
  }
  await wait(450);
}
