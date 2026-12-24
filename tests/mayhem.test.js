import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyBoard, fullLines, seededRng, canPlaceAll } from '../js/logic.js';
import { band, bestBand, blast, blocksIn, count, deal, delivery, giftSpots, isReady, need, reach } from '../proto/mayhem-rules.js';

test('the train hits rows, the dragon hits columns', () => {
  assert.deepEqual(band('train', 6, 1), [0, 1, 2, 3, 4, 5, 6, 7].map(c => [6, c]));
  assert.deepEqual(band('dragon', 6, 1), [0, 1, 2, 3, 4, 5, 6, 7].map(r => [r, 6]));
});

test('a tapped machine picks the fullest rows', () => {
  const board = emptyBoard();
  board[3] = board[3].map((_, c) => (c < 6 ? 0 : null));
  board[4][0] = 1;
  assert.equal(bestBand(board, 'train', 2), 3);
});

test('presents go where the blocks are and never twice on the same ones', () => {
  const board = emptyBoard();
  for (const [r, c] of [...blast(1, 1), ...blast(6, 6)]) board[r][c] = 2;
  const spots = giftSpots(board, 5);
  assert.equal(spots.length, 2);
  assert.equal(spots.reduce((n, s) => n + blocksIn(board, blast(...s)), 0), 18);
});

test('a delivery adds rows with gaps, leaves other blocks alone, and completes no row', () => {
  for (let i = 0; i < 200; i++) {
    const board = emptyBoard();
    board[7][2] = 1;
    const { board: next, added } = delivery(board, 4, seededRng(`d${i}`));
    assert.equal(next[7][2], 1);
    assert.equal(count(next), added.length + 1);
    assert.equal(fullLines(next).rows.length, 0);
  }
});

test('deals fit, use the three machine colors, and carry a star when asked', () => {
  const rng = seededRng('deal'), board = delivery(emptyBoard(), 4, rng).board;
  const tray = deal(board, rng, true);
  assert.ok(canPlaceAll(board, tray));
  assert.ok(tray.every(p => p.color < 3));
  assert.equal(tray.filter(p => p.special?.s === 'gold').length, 1);
});

test('machines cost more and reach further each time', () => {
  assert.ok(need({ uses: 3 }) > need({ uses: 0 }));
  assert.ok(reach({ uses: 9 }) === 4 && reach({ uses: 0 }) === 2);
  assert.ok(isReady({ uses: 0, fuel: 14 }) && !isReady({ uses: 0, fuel: 13 }));
});
