// Jackpot mode rules, with no DOM (tested in tests/jackpot.test.js).
// Classic rules, but some blocks carry a gold coin. Clearing a coin drops it
// in the piggy bank. The fuller the bank, the likelier it bursts; a full bank
// always does. Coins are only ever earned by playing.

import {
  SIZE, COLORS, PIECES, clearLines, clearedCellCount, filledCount, fitsAnywhere, fullLines, place,
  previewLines, specialOf,
} from './logic.js?v=92';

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

// ---------- Block Frenzy ----------
// The other thing that can burst out of the bank: FRENZY_SECS of placing
// blocks as fast as you can. Rows with a gap drop in, the tray refills the
// moment a block leaves it, and every block in it fits. Each clear raises the
// multiplier and adds a second. At time up all blocks left blow up for points
// times the multiplier, so the player gets a clean board back.

export const FRENZY_SECS = 20;
export const FRENZY_BONUS_SECS = 1;   // per line cleared
export const FRENZY_MAX_SECS = 30;    // the whole frenzy, bonus seconds included
export const FRENZY_MULT_MAX = 10;
export const FRENZY_CLEARER = 0.75;   // chance that a new block can finish a line right away
export const FRENZY_LOW = 24;         // fewer blocks than this: more rows drop in
export const FRENZY_POINTS = 4;        // per cleared cell; Classic pays 10, but clears are easy here
export const BLAST_POINTS = 10;       // per block left at the end, times the multiplier
export const FRENZY_COINS_MAX = 6;    // coins on the board that can start the next bank

export const newFrenzy = () => ({ mult: 1, points: 0, lines: 0 });

// Drop in a band of 2 or 3 rows that share a gap 1 to 3 wide, over what's
// there. Never fills a line. Returns the new board and the [row, col] added.
export function frenzyBand(board, rng = Math.random) {
  const h = 2 + Math.floor(rng() * 2), w = 1 + Math.floor(rng() * 3);
  // The emptiest place for it, so bands spread out.
  let top = 0, least = Infinity;
  for (let r = 0; r + h <= SIZE; r++) {
    const n = filledCount(board.slice(r, r + h)) + rng();
    if (n < least) { least = n; top = r; }
  }
  const gap = Math.floor(rng() * (SIZE - w + 1));
  const color = Math.floor(rng() * COLORS);
  const next = board.map(line => line.slice());
  for (let r = top; r < top + h; r++) {
    for (let c = 0; c < SIZE; c++) if (next[r][c] === null && (c < gap || c >= gap + w)) next[r][c] = color;
    if (next[r].every(v => v !== null)) next[r][board[r].indexOf(null)] = null;
  }
  for (const c of fullLines(next).cols) next[board.findIndex(line => line[c] === null)][c] = null;
  const added = [];
  next.forEach((line, r) => line.forEach((v, c) => { if (v !== null && board[r][c] === null) added.push([r, c]); }));
  return { board: next, added };
}

// Bands until there is plenty to clear.
export function frenzyFill(board, rng = Math.random) {
  let next = board, added = [];
  for (let i = 0; i < 6 && filledCount(next) < FRENZY_LOW; i++) {
    const band = frenzyBand(next, rng);
    next = band.board;
    added = added.concat(band.added);
  }
  return { board: next, added };
}

// A block that fits right now, and usually one that can finish a line. Blocks
// that can finish more lines at once come up more. null only on a full board.
export function frenzyPiece(board, rng = Math.random) {
  const fits = [], clears = [];
  for (const piece of PIECES) {
    let ok = false, best = 0;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const lines = previewLines(board, piece, r, c);
        if (!lines) continue;
        ok = true;
        best = Math.max(best, lines.rows.length + lines.cols.length);
      }
    }
    if (ok) fits.push([piece, 1]);
    if (best) clears.push([piece, best ** 2]);
  }
  if (!fits.length) return null;
  const list = clears.length && rng() < FRENZY_CLEARER ? clears : fits;
  return { ...weighted(rng, list), color: Math.floor(rng() * COLORS) };
}

// Keep the blocks that still fit where they are; replace the rest.
export const frenzyTray = (board, tray, rng = Math.random) =>
  tray.map(p => (p && fitsAnywhere(board, p) ? p : frenzyPiece(board, rng)));

// One placement: the board after its clears, and what it paid. A clear pays
// for its cells, times the lines, with the multiplier in place of the streak, and then raises
// the multiplier by one, up to FRENZY_MULT_MAX.
export function frenzyMove(state, board, piece, row, col) {
  const placed = place(board, piece, row, col, piece.color);
  const lines = fullLines(placed);
  const n = lines.rows.length + lines.cols.length;
  const gained = piece.cells.length + FRENZY_POINTS * clearedCellCount(lines) * n * state.mult;
  return {
    placed, lines, n, gained,
    board: clearLines(placed, lines),
    state: { mult: Math.min(state.mult + (n ? 1 : 0), FRENZY_MULT_MAX), points: state.points + gained, lines: state.lines + n },
  };
}

// Time up: everything left on the board blows up.
export const frenzyBlast = (state, board) => filledCount(board) * BLAST_POINTS * state.mult;
