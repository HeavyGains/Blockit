import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearestSpot } from '../js/logic.js';

const all = () => true;

test('a piece right over a free spot lands there', () => {
  assert.deepEqual(nearestSpot(2.3, 4.6, all), { row: 2, col: 5 });
});

test('a piece a little over a blocked spot slides to the nearest free one', () => {
  const fits = (r, c) => !(r === 2 && c === 5);
  // Closest free spot to (2.3, 4.6) is (2, 4): 0.67 away, vs (3, 5) 0.81 away.
  assert.deepEqual(nearestSpot(2.3, 4.6, fits), { row: 2, col: 4 });
});

test('a piece hanging a little off the edge snaps back on', () => {
  const fits = (r, c) => r >= 0 && c >= 0 && r <= 5 && c <= 5;
  assert.deepEqual(nearestSpot(-0.6, 5.7, fits), { row: 0, col: 5 });
});

test('nothing within a cell means no drop', () => {
  const fits = (r, c) => r === 6 && c === 6;
  assert.equal(nearestSpot(2, 2, fits), null);
});

test('a custom distance (Hex) changes which spot is nearest', () => {
  const fits = (r, c) => (r === 3 && c === 2) || (r === 2 && c === 2);
  // Plain distance ties; with a hex gap that adds half a row to x, (3, 2) is closer.
  const hexGap = (dr, dc) => Math.hypot(dc + dr / 2, dr * Math.sqrt(3) / 2);
  assert.deepEqual(nearestSpot(2.5, 2.25, fits, hexGap), { row: 3, col: 2 });
});
