import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIZE, fullLines } from '../js/logic.js';
import { levelBoard, countSpecial, GOAL_TYPES, goalLabel } from '../js/quest.js';
import { generateLevel, generateChapter, levelDifficulty, botSetsNeeded, targetWinRate } from '../js/levelgen.js';

test('difficulty climbs, dips before the boss, and the boss is hardest', () => {
  const d = n => levelDifficulty(2, n, 5);
  assert.ok(d(1) < d(2) && d(2) < d(3));
  assert.ok(d(4) < d(3));
  assert.ok(d(5) > d(3));
  assert.ok(levelDifficulty(6, 1, 5) > levelDifficulty(2, 1, 5)); // later chapters start higher
  for (let n = 1; n <= 10; n++) assert.ok(levelDifficulty(9, n, 10) <= 1);
});

const ch = generateChapter({ id: 2, count: 5 });

test('generated levels are well formed', () => {
  assert.equal(ch.length, 5);
  ch.forEach((l, i) => {
    assert.equal(l.id, `2-${i + 1}`);
    assert.ok(l.name && l.sets >= 3 && l.sets <= 25, `${l.id} sets ${l.sets}`);
    for (const g of l.goals) { assert.ok(GOAL_TYPES.includes(g.type)); assert.ok(goalLabel(g)); }
    if (l.board) {
      assert.equal(l.board.length, SIZE);
      l.board.forEach(line => assert.match(line, /^[.0-5GS]{8}$/));
    }
    const b = levelBoard(l);
    const lines = fullLines(b);
    assert.equal(lines.rows.length + lines.cols.length, 0, `${l.id} starts with a full line`);
    for (const g of l.goals) {
      if (g.type === 'gems') assert.ok(countSpecial(b, 'gem') >= g.n);
      if (g.type === 'stones') assert.ok(countSpecial(b, 'stone') >= g.n);
    }
  });
  assert.equal(ch[4].goals.length, 2); // the boss has two goals
});

test('the same chapter and level always make the same level', () => {
  assert.deepEqual(generateLevel({ chapter: 2, n: 3, count: 5 }), ch[2]);
  assert.notDeepEqual(generateLevel({ chapter: 3, n: 3, count: 5 }).board, ch[2].board);
});

test('the bot can win every generated level with its sets', () => {
  for (const l of ch) {
    let wins = 0;
    for (let s = 200; s < 220; s++) if (botSetsNeeded(l, s) <= l.sets) wins++;
    assert.ok(wins >= 4, `${l.id} bot won ${wins}/20`);
  }
  assert.ok(targetWinRate(0) > targetWinRate(1));
});

test('the Christmas tree chapter boss is a real level, not the fallback', () => {
  const boss = generateLevel({ chapter: 3, n: 6, count: 6 });
  assert.notEqual(boss.name, 'Warm up');
  assert.ok(boss.name.startsWith('Boss'));
});
