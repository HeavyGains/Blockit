import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIZE, PIECES, TRAY_SIZE, canPlace, filledCount, fitsAnywhere, dealTray, emptyBoard, fullLines, place, resolveClear, seededRng, specialOf } from '../js/logic.js';
import { BANK_FULL, BANK_SAFE, LINE_PAY, STORM_FLOOR, STORM_MAX, STORM_MIN, STORM_SPINS, STORM_START, addCoins, burstChance, coinCells, deposit, planStorm, winName,
  BLAST_POINTS, FRENZY_LOW, FRENZY_MULT_MAX, FRENZY_POINTS, frenzyBand, frenzyBlast, frenzyFill, frenzyMove, frenzyPiece, frenzyTray, newFrenzy } from '../js/jackpot.js';

test('addCoins puts one coin on a real cell of about the asked share of pieces', () => {
  const rng = seededRng('coins');
  let coins = 0;
  for (let i = 0; i < 1000; i++) {
    const tray = dealTray(rng);
    const out = addCoins(tray, rng, 0.5);
    assert.equal(out.length, TRAY_SIZE);
    out.forEach((p, k) => {
      assert.equal(p.id, tray[k].id);
      if (!p.special) return;
      coins++;
      assert.equal(p.special.s, 'coin');
      assert.ok(p.cells[p.special.i]);
    });
  }
  assert.ok(coins > 1350 && coins < 1650, `${coins} coins`);
  assert.deepEqual(addCoins([null, null, null], () => 0), [null, null, null]);
});

test('clearing a line collects its coins and leaves the others on the board', () => {
  let b = emptyBoard();
  for (let c = 0; c < SIZE - 2; c++) b[7][c] = 1;
  b[7][0] = { c: 1, s: 'coin' };
  b[3][3] = { c: 2, s: 'coin' };
  const bar = { ...PIECES.find(p => p.id === 'bar2h'), special: { i: 1, s: 'coin' } };
  b = place(b, bar, 7, 6, 0);
  const res = resolveClear(b, fullLines(b));
  assert.deepEqual(coinCells(b, res.hit).sort(), [[7, 0], [7, 7]]);
  assert.ok(res.board[7].every(v => v === null));
  assert.equal(specialOf(res.board[3][3]), 'coin');
});

test('a coin where a row and a column cross counts once', () => {
  const b = emptyBoard();
  for (let i = 0; i < SIZE; i++) { b[2][i] = 0; b[i][5] = 0; }
  b[2][5] = { c: 0, s: 'coin' };
  assert.deepEqual(coinCells(b, resolveClear(b, fullLines(b)).hit), [[2, 5]]);
});

test('the bank never bursts nearly empty, always when full, and gets likelier in between', () => {
  for (let n = 0; n <= BANK_SAFE; n++) assert.equal(burstChance(n), 0);
  for (let n = BANK_SAFE + 1; n <= BANK_FULL; n++) assert.ok(burstChance(n) > burstChance(n - 1));
  assert.equal(burstChance(BANK_FULL), 1);
  assert.equal(burstChance(BANK_FULL + 3), 1);
});

test('deposit adds coins and says when the bank bursts', () => {
  assert.deepEqual(deposit(2, 1, () => 0), { coins: 3, burst: false });
  assert.deepEqual(deposit(BANK_FULL - 1, 2, () => 0.999), { coins: BANK_FULL + 1, burst: true });
  assert.equal(deposit(8, 1, () => 0.999).burst, false);
  assert.equal(deposit(8, 1, () => 0).burst, true);
  assert.equal(deposit(BANK_FULL - 1, 0, () => 0).burst, false); // nothing went in
});

// A board with about this share of its squares filled, and no full lines.
function someBoard(rng, share) {
  const b = emptyBoard().map(line => line.map(() => (rng() < share ? 1 : null)));
  for (let i = 0; i < SIZE; i++) b[i][(i * 3) % SIZE] = null; // one gap in every row and column
  return b;
}

test('a storm plays out by the rules, from any board', () => {
  for (let n = 0; n < 400; n++) {
    const rng = seededRng(`storm-${n}`);
    const start = someBoard(rng, (n % 9) / 10);
    const copy = JSON.stringify(start);
    const storm = planStorm(start, rng);
    assert.equal(JSON.stringify(start), copy); // the board passed in is left alone
    // Replay it the way the screen does.
    const grid = start.map(line => line.slice());
    let points = 0, left = STORM_SPINS;
    storm.steps.forEach((step, i) => {
      if (i > 0) {
        left = step.land.length ? STORM_SPINS : left - 1;
        assert.equal(step.left, left);
      }
      for (const { r, c, v } of step.land) { assert.equal(grid[r][c], null); grid[r][c] = { v }; }
      if (step.land.some(coin => coin.x2)) grid.flat().forEach(cell => { if (cell?.v) cell.v *= 2; });
      const lines = fullLines(grid);
      assert.deepEqual({ rows: step.rows, cols: step.cols }, lines);
      let pay = (lines.rows.length + lines.cols.length) * LINE_PAY;
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (!lines.rows.includes(r) && !lines.cols.includes(c)) continue;
          pay += (grid[r][c].v || 0) * 2;
          grid[r][c] = null;
        }
      }
      assert.equal(step.linePay, pay);
      points += pay;
    });
    assert.ok(left === 0 || storm.steps.length === STORM_MAX + 1);
    for (const { r, c, v } of storm.pay) { assert.equal(grid[r][c].v, v); points += v; grid[r][c] = null; }
    assert.equal(storm.points, points);
    assert.deepEqual(storm.board, grid); // only the player's own blocks remain
  }
});

test('the burst throws coins on the board, as many as fit', () => {
  assert.equal(planStorm(emptyBoard(), seededRng('a')).steps[0].land.length, STORM_START);
  // Two open squares left: both fill, and what they finish clears.
  const b = emptyBoard().map((line, r) => line.map((_, c) => ((r === 0 && c === 0) || (r === 1 && c === 1) ? null : 1)));
  const [first] = planStorm(b, seededRng('b')).steps;
  assert.equal(first.land.length, 2);
  assert.equal(first.rows.length + first.cols.length, 2 * SIZE);
});

test('no storm is a dud', () => {
  for (let n = 0; n < 300; n++) {
    const rng = seededRng(`dud-${n}`);
    const storm = planStorm(someBoard(rng, (n % 7) / 10), rng);
    assert.ok(storm.steps.length > STORM_MIN && storm.points >= STORM_FLOOR);
  }
});

test('bigger wins get bigger names', () => {
  assert.equal(new Set([500, 4000, 8000, 15000].map(winName)).size, 4);
});

test('frenzy rows never cover a block or fill a line, and leave plenty to clear', () => {
  for (let n = 0; n < 400; n++) {
    const rng = seededRng(`band-${n}`);
    const b = someBoard(rng, (n % 9) / 10);
    for (const { board, added } of [frenzyBand(b, rng), frenzyFill(b, rng)]) {
      assert.deepEqual(fullLines(board), { rows: [], cols: [] });
      assert.equal(filledCount(board), filledCount(b) + added.length);
      b.forEach((line, r) => line.forEach((v, c) => { if (v !== null) assert.equal(board[r][c], v); }));
    }
    assert.ok(filledCount(frenzyFill(b, rng).board) >= FRENZY_LOW);
  }
});

test('every frenzy block fits, through whole frenzies', () => {
  for (let n = 0; n < 25; n++) {
    const rng = seededRng(`frenzy-${n}`);
    let board = frenzyFill(someBoard(rng, (n % 9) / 10), rng).board;
    let tray = frenzyTray(board, [null, null, null], rng);
    let state = newFrenzy();
    for (let i = 0; i < 25; i++) {
      assert.ok(tray.every(p => p && fitsAnywhere(board, p)));
      const k = Math.floor(rng() * 3), spots = [];
      for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (canPlace(board, tray[k], r, c)) spots.push([r, c]);
      const [r, c] = spots[Math.floor(rng() * spots.length)];
      const move = frenzyMove(state, board, tray[k], r, c);
      assert.equal(move.state.points, state.points + move.gained);
      assert.equal(move.state.mult, Math.min(state.mult + (move.n ? 1 : 0), FRENZY_MULT_MAX));
      state = move.state;
      board = frenzyFill(move.board, rng).board;
      tray[k] = null;
      tray = frenzyTray(board, tray, rng);
    }
    assert.equal(frenzyBlast(state, board), filledCount(board) * BLAST_POINTS * state.mult);
  }
});

test('a frenzy clear pays by the multiplier, then raises it', () => {
  const b = emptyBoard();
  for (let c = 0; c < SIZE - 1; c++) { b[0][c] = 0; b[1][c] = 0; }
  const bar = { ...PIECES.find(p => p.id === 'bar2v'), color: 1 };
  const move = frenzyMove({ mult: 3, points: 5, lines: 2 }, b, bar, 0, 7);
  assert.equal(move.gained, 2 + FRENZY_POINTS * 16 * 2 * 3);
  assert.deepEqual(move.state, { mult: 4, points: 5 + move.gained, lines: 4 });
  assert.equal(filledCount(move.board), 0);
});
