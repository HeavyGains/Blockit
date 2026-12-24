// Jackpot mode rules, with no DOM (tested in tests/jackpot.test.js).
// Classic rules, but some blocks carry a gold coin. Clearing a coin drops it
// in the piggy bank. The fuller the bank, the likelier it bursts; a full bank
// always does. Coins are only ever earned by playing.

import { SIZE, clearLines, specialOf } from './logic.js?v=89';

export const COIN_CHANCE = 0.5;  // share of pieces that carry a coin
export const BANK_FULL = 12;     // a bank with this many coins always bursts
export const BANK_SAFE = 4;      // up to this many coins it never bursts

// Put a coin on some pieces of a tray. Returns new piece objects.
export function addCoins(tray, rng = Math.random, chance = COIN_CHANCE) {
  return tray.map(p => (!p || rng() >= chance ? p
    : { ...p, special: { i: Math.floor(rng() * p.cells.length), s: 'coin' } }));
}

// The [row, col] of every coin among these cells ("r,c" keys, as in resolveClear's hit).
export function coinCells(board, hit) {
  return hit.map(k => k.split(',').map(Number)).filter(([r, c]) => specialOf(board[r][c]) === 'coin');
}

// How likely a bank holding this many coins is to burst after a deposit:
// 0 while nearly empty, climbing slowly and then fast, to 1 when full.
export function burstChance(coins) {
  if (coins >= BANK_FULL) return 1;
  if (coins <= BANK_SAFE) return 0;
  return ((coins - BANK_SAFE) / (BANK_FULL - BANK_SAFE)) ** 2 * 0.6;
}

// Drop n coins in the bank. Returns the coins now inside, and whether it bursts
// (the caller then empties the bank and starts a Coin Storm).
export function deposit(bank, n, rng = Math.random) {
  const coins = bank + n;
  return { coins, burst: n > 0 && rng() < burstChance(coins) };
}

// ---------- Coin Storm ----------
// What bursts out of the bank. Coins land in the open squares of the player's
// own board and lock. There are 3 spins to land more, and any new coin puts
// the count back to 3. A row or column finished by blocks and coins clears at
// once: LINE_PAY, plus double for each coin in it. A doubler coin doubles
// every coin on the board. When the spins run out, the coins left pay out.

export const STORM_SPINS = 3;
export const STORM_START = 8;       // coins the burst itself throws on the board
export const STORM_HIT = 0.45;      // chance that a spin lands anything
export const STORM_MAX = 14;        // spins at most, so a storm always ends
export const STORM_MIN = 6;         // a storm with fewer spins is rolled again...
export const STORM_FLOOR = 2500;    // ...and so is one that pays less
export const LINE_PAY = 500;
export const DOUBLER_CHANCE = 0.12; // share of landing spins that bring a doubler
export const DOUBLERS_MAX = 2;      // per storm, so one lucky storm can't dwarf every other score
export const COIN_VALUES = [[100, 0.55], [200, 0.28], [500, 0.13], [1000, 0.04]];

function weighted(rng, list) {
  let roll = rng() * list.reduce((a, [, w]) => a + w, 0);
  for (const [v, w] of list) { if (roll < w) return v; roll -= w; }
  return list[list.length - 1][0];
}

// An open square for the next coin. The fuller its row or column, the likelier,
// so storms finish lines instead of scattering.
function openSpot(grid, rng) {
  const used = (r, c) => grid[r][c] !== null;
  const rows = grid.map((line, r) => line.filter((_, c) => used(r, c)).length / SIZE);
  const cols = grid.map((_, c) => grid.filter((_, r) => used(r, c)).length / SIZE);
  const open = [];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) if (!used(r, c)) open.push([[r, c], 1 + 12 * Math.max(rows[r], cols[c]) ** 3]);
  }
  return open.length ? weighted(rng, open) : null;
}

// The whole storm, decided up front, so it can be saved before it is shown.
// Returns {
//   steps: one for the burst, then one per spin: {
//     land: [{ r, c, v, x2 }],   coins that landed (x2: a doubler)
//     rows, cols, linePay,       lines that cleared, and what they paid
//     left },                    spins left after it
//   pay: [{ r, c, v }],          coins still on the board at the end
//   points, board }              everything it paid, and the board afterwards
// A storm is the big moment of the mode, so a dud (over at once, or worth
// little) is rolled again.
export function planStorm(board, rng = Math.random) {
  let best = null;
  for (let i = 0; i < 20; i++) {
    const storm = rollStorm(board, rng);
    if (storm.steps.length > STORM_MIN && storm.points >= STORM_FLOOR) return storm;
    if (!best || storm.points > best.points) best = storm;
  }
  return best;
}

function rollStorm(board, rng) {
  let grid = board.map(line => line.slice());
  let coins = []; // on the board now: { r, c, v }
  let points = 0, doublers = 0;
  const steps = [];

  const turn = (n, doubler, left) => {
    const land = [];
    for (let i = 0; i < n; i++) {
      const spot = openSpot(grid, rng);
      if (!spot) break;
      const [r, c] = spot;
      const coin = { r, c, v: weighted(rng, COIN_VALUES), x2: doubler && i === 0 };
      if (coin.x2) coin.v = 100;
      grid[r][c] = 'coin';
      land.push({ ...coin });
      coins.push(coin);
    }
    if (land.some(coin => coin.x2)) { doublers++; coins.forEach(coin => { coin.v *= 2; }); }
    const rows = [], cols = [];
    for (let i = 0; i < SIZE; i++) {
      if (grid[i].every(v => v !== null)) rows.push(i);
      if (grid.every(line => line[i] !== null)) cols.push(i);
    }
    const inLine = coin => rows.includes(coin.r) || cols.includes(coin.c);
    const linePay = (rows.length + cols.length) * LINE_PAY + coins.filter(inLine).reduce((a, coin) => a + coin.v * 2, 0);
    coins = coins.filter(coin => !inLine(coin));
    grid = clearLines(grid, { rows, cols });
    points += linePay;
    steps.push({ land, rows, cols, linePay, left });
  };

  turn(STORM_START, false, STORM_SPINS);
  for (let left = STORM_SPINS, spins = 0; left > 0 && spins < STORM_MAX; spins++) {
    const hit = rng() < STORM_HIT;
    left = hit ? STORM_SPINS : left - 1;
    turn(hit ? weighted(rng, [[1, 0.5], [2, 0.3], [3, 0.2]]) : 0, hit && doublers < DOUBLERS_MAX && rng() < DOUBLER_CHANCE, left);
  }
  const pay = coins.map(({ r, c, v }) => ({ r, c, v }));
  points += pay.reduce((a, coin) => a + coin.v, 0);
  // Coins only visit: what stays is the player's blocks that didn't clear.
  return { steps, pay, points, board: grid.map(line => line.map(v => (v === 'coin' ? null : v))) };
}

// How big a win to shout about.
export function winName(points) {
  return points >= 15000 ? 'JACKPOT!' : points >= 8000 ? 'MEGA WIN!' : points >= 4000 ? 'BIG WIN!' : 'Nice win!';
}
