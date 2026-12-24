// The piggy bank above the board in Jackpot mode: how it looks and moves.
// The rules (when it bursts, what it pays) are in jackpot.js.
// Like the machine finales, this always plays, also with reduced motion on:
// it is the point of the mode.

import { sfx } from './sound.js?v=88';
import { haptic } from './haptics.js?v=88';
import { BANK_FULL } from './jackpot.js?v=88';

const FLY_MS = 520;   // one coin's flight
const FLY_GAP = 110;  // between coins
const RATTLE_MS = 800; // the shaking before a burst
const BURST_MS = 1300; // the burst itself, before play goes on

const wait = ms => new Promise(res => setTimeout(res, ms));
const el = document.getElementById('bank');
const pig = el.querySelector('.pig');
const count = el.querySelector('.bank-count');

// Show the bank holding this many coins: fatter and more restless as it fills.
export function drawBank(coins, show = true) {
  document.body.classList.toggle('banking', show);
  el.hidden = !show;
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

// The bank rattles, then bursts: coins spray everywhere and it pays out.
// onBurst runs at the bang (the score jumps then).
export async function burstBank(coins, points, onBurst) {
  el.dataset.mood = 'bursting';
  sfx.rattle();
  haptic.combo();
  await wait(RATTLE_MS);
  sfx.boom();
  haptic.boom();
  onBurst();
  const [x, y] = middle(pig);
  el.classList.add('burst');
  const flash = document.createElement('i');
  flash.className = 'bank-flash';
  const pay = document.createElement('div');
  pay.className = 'bank-pay';
  pay.style.top = `${y + 40}px`;
  pay.textContent = `+${points.toLocaleString()}`;
  const word = document.createElement('small');
  word.textContent = `${coins} coins!`;
  pay.append(word);
  document.body.append(flash, pay);
  for (let i = 0; i < 36; i++) {
    const coin = coinAt(x, y);
    const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 150;
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d - 60;
    const spin = (Math.random() - 0.5) * 1440;
    coin.animate([
      { transform: 'translate(-50%, -50%) scale(0.5)', opacity: 1, easing: 'ease-out' },
      { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotateY(${spin / 2}deg)`, opacity: 1, offset: 0.4, easing: 'ease-in' },
      { transform: `translate(-50%, -50%) translate(${dx * 1.4}px, ${dy + innerHeight * 0.7}px) rotateY(${spin}deg)`, opacity: 0.9 },
    ], { duration: BURST_MS + Math.random() * 400, fill: 'forwards' }).finished.catch(() => {}).then(() => coin.remove());
  }
  setTimeout(() => { sfx.fanfare(); haptic.fanfare(); }, 250);
  for (let i = 0; i < 8; i++) setTimeout(() => sfx.coin(i), 300 + i * 90);
  await wait(BURST_MS);
  flash.remove();
  pay.remove();
  el.classList.remove('burst');
  drawBank(0);
}
