// Machine Mayhem rules, with no DOM (tests/mayhem.test.js).
// Blocks come in three colors and each color fuels one machine. A full machine
// can be sent onto the board. A golden star on a block sets off all of them.
import { SIZE, dealTray, colorOf, specialOf, fitsAnywhere } from '../js/logic.js';

export const MACHINES = ['train', 'dragon', 'sleigh']; // color 0, 1, 2
export const GOLD = 3; // the color of the blocks that pour in for Mayhem
export const BLOCK_PAY = 20; // the nth block of a run pays n times this...
export const PAY_MAX = 25;   // ...up to this n
export const LOW = 14;       // fewer blocks than this: a delivery drops in

export const newMachines = () => [{ fuel: 9, uses: 0 }, { fuel: 5, uses: 0 }, { fuel: 2, uses: 0 }];
export const need = m => Math.min(14 + m.uses * 3, 32);
export const isReady = m => m.fuel >= need(m);
export const level = m => Math.min(1 + Math.floor(m.uses / 2), 3);
// Rows for the train, columns for the dragon; presents for the sleigh.
export const reach = m => level(m) + 1;
export const gifts = m => 2 + level(m) * 2;

export const blockPay = (n, mult = 1) => Math.min(n, PAY_MAX) * BLOCK_PAY * mult;
export const linePay = (cells, lines, streak) => cells * 10 * lines * Math.min(streak, 5);

export const count = board => board.flat().filter(v => v !== null).length;

// Three pieces that fit; star: one of them carries the golden star.
export function deal(board, rng = Math.random, star = false) {
  const tray = dealTray(rng, board).map(p => ({ ...p, color: Math.floor(rng() * 3) }));
  if (star) {
    const p = tray[Math.floor(rng() * 3)];
    p.special = { i: Math.floor(rng() * p.cells.length), s: 'gold' };
  }
  return tray;
}

// Cells the train (rows) or dragon (columns) hits with its band starting at `at`.
export function band(kind, at, n) {
  const cells = [];
  for (let a = at; a < at + n; a++) for (let b = 0; b < SIZE; b++) cells.push(kind === 'train' ? [a, b] : [b, a]);
  return cells;
}
export const blocksIn = (board, cells) => cells.filter(([r, c]) => board[r][c] !== null).length;

// The band start with the most blocks.
export function bestBand(board, kind, n) {
  let best = 0, most = -1;
  for (let at = 0; at <= SIZE - n; at++) {
    const k = blocksIn(board, band(kind, at, n));
    if (k > most) { most = k; best = at; }
  }
  return best;
}

// A present blows up the 3x3 around it.
export function blast(r, c) {
  const cells = [];
  for (let y = Math.max(0, r - 1); y <= Math.min(SIZE - 1, r + 1); y++) for (let x = Math.max(0, c - 1); x <= Math.min(SIZE - 1, c + 1); x++) cells.push([y, x]);
  return cells;
}

// Where n presents do the most damage, one after the other.
export function giftSpots(board, n) {
  const left = board.map(row => row.slice()), spots = [];
  for (let k = 0; k < n; k++) {
    let best = null, most = 0;
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      const hit = blocksIn(left, blast(r, c));
      if (hit > most) { most = hit; best = [r, c]; }
    }
    if (!best) break;
    spots.push(best);
    for (const [r, c] of blast(...best)) left[r][c] = null;
  }
  return spots;
}

// Rows of blocks, each with a gap, dropped in the lowest empty rows.
// red: the share of color changes that turn red whatever the dice say.
export function delivery(board, rows = 4, rng = Math.random, red = 0) {
  const added = [], next = board.map(row => row.slice());
  let gap = Math.floor(rng() * 6), color = Math.floor(rng() * 3);
  for (let r = SIZE - 1; r >= 0 && rows > 0; r--) {
    if (next[r].some(v => v !== null)) continue;
    rows--;
    if (rng() < 0.5) gap = Math.floor(rng() * 6);
    const width = rng() < 0.6 ? 2 : 3;
    for (let c = 0; c < SIZE; c++) {
      if (rng() < 0.4) color = rng() < red ? 0 : Math.floor(rng() * 3); // runs of a color
      if (c >= gap && c < gap + width) continue;
      next[r][c] = color;
      added.push([r, c]);
    }
  }
  return { board: next, added };
}

export const stuck = (board, tray) => !tray.some(p => p && fitsAnywhere(board, p));
export { colorOf, specialOf };
