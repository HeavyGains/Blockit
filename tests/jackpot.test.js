import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIZE, PIECES, TRAY_SIZE, dealTray, emptyBoard, fullLines, place, resolveClear, seededRng, specialOf } from '../js/logic.js';
import { BANK_FULL, BANK_SAFE, COIN_POINTS, addCoins, burstChance, coinCells, deposit } from '../js/jackpot.js';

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

test('deposit adds coins, and a burst pays for every coin inside', () => {
  assert.deepEqual(deposit(2, 1, () => 0), { coins: 3, burst: false, points: 0 });
  assert.deepEqual(deposit(BANK_FULL - 1, 2, () => 0.999), { coins: BANK_FULL + 1, burst: true, points: (BANK_FULL + 1) * COIN_POINTS });
  assert.equal(deposit(8, 1, () => 0.999).burst, false);
  assert.equal(deposit(8, 1, () => 0).burst, true);
  assert.equal(deposit(BANK_FULL - 1, 0, () => 0).burst, false); // nothing went in
});
