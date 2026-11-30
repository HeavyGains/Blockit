import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SIZE, PIECES, emptyBoard, dealTray, seededRng, fitsAnywhere, specialOf } from '../js/logic.js';
import {
  LEVELS, CHAPTERS, GOAL_TYPES, levelBoard, countSpecial, newQuest, useSet, playQuestMove,
  questStatus, starsFor, goalDone, goalHave, allGoalsDone, newProgress, addTurn, goalLabel,
  spotsFor, levelById,
} from '../js/quest.js';

const piece = id => PIECES.find(p => p.id === id);

test('every level is well formed', () => {
  const ids = new Set();
  for (const l of LEVELS) {
    assert.ok(!ids.has(l.id), `duplicate id ${l.id}`); ids.add(l.id);
    assert.ok(l.sets > 0 && l.goals.length > 0, l.id);
    for (const g of l.goals) {
      assert.ok(GOAL_TYPES.includes(g.type), `${l.id} goal ${g.type}`);
      assert.ok(goalLabel(g), `${l.id} label`);
    }
    if (l.board) {
      assert.equal(l.board.length, SIZE, `${l.id} rows`);
      l.board.forEach(line => assert.match(line, /^[.0-5GS]{8}$/, `${l.id} row ${line}`));
    }
    const b = levelBoard(l);
    for (const g of l.goals) {
      if (g.type === 'gems') assert.ok(countSpecial(b, 'gem') >= g.n, `${l.id} has too few gems`);
      if (g.type === 'stones') assert.ok(countSpecial(b, 'stone') >= g.n, `${l.id} has too few stones`);
    }
  }
  assert.equal(CHAPTERS[0].levels.length, 10);
  assert.equal(levelById('1-7').name, 'Gem vault');
  assert.equal(levelById('9-9'), null);
});

test('board strings become blocks, gems and stones', () => {
  const b = levelBoard({ board: ['1G S....'.replace(' ', '.'), ...Array(7).fill('........')] });
  assert.equal(b[0][0], 1);
  assert.equal(specialOf(b[0][1]), 'gem');
  assert.equal(b[0][2], null);
  assert.equal(specialOf(b[0][3]), 'stone');
  assert.deepEqual(levelBoard({}), emptyBoard());
});

const rowLevel = extra => ({
  id: 't', sets: 3, goals: [{ type: 'gems', n: 1 }],
  board: ['G' + '1'.repeat(SIZE - 2) + '.', ...Array(SIZE - 1).fill('.'.repeat(SIZE)), ...(extra || [])].slice(0, SIZE),
});

test('clearing a gem line collects the gem and wins', () => {
  const level = rowLevel();
  let q = newQuest(level);
  const { quest, turn } = playQuestMove(q, piece('dot'), 0, SIZE - 1);
  assert.equal(turn.gems, 1);
  assert.equal(turn.lines, 1);
  assert.equal(quest.progress.gems, 1);
  assert.ok(quest.progress.score > 0);
  assert.equal(questStatus(level, quest, [null, piece('dot'), null], fitsAnywhere), 'won');
});

test('a stone takes two clears to break', () => {
  const level = { id: 't', sets: 5, goals: [{ type: 'stones', n: 1 }], board: ['S111111.', ...Array(7).fill('........')] };
  let { quest, turn } = playQuestMove(newQuest(level), piece('dot'), 0, 7);
  assert.equal(turn.stones, 0);
  assert.equal(turn.cracks, 1);
  assert.equal(specialOf(quest.board[0][0]), 'crack');
  assert.equal(allGoalsDone(level, quest.progress), false);
  // Refill row 0 around the cracked stone and clear it again.
  for (let c = 1; c < 7; c++) ({ quest } = playQuestMove(quest, piece('dot'), 0, c));
  ({ quest, turn } = playQuestMove(quest, piece('dot'), 0, 7));
  assert.equal(turn.stones, 1);
  assert.equal(quest.board[0][0], null);
  assert.ok(allGoalsDone(level, quest.progress));
});

test('combo and wipe are tracked', () => {
  let p = addTurn(newProgress(), { lines: 2, gained: 10 });
  p = addTurn(p, { lines: 1, wiped: true });
  assert.equal(p.combo, 2);
  assert.equal(p.lines, 3);
  assert.equal(p.wipe, 1);
  assert.ok(goalDone({ type: 'wipe' }, p));
  assert.ok(goalDone({ type: 'combo', n: 2 }, p));
  assert.equal(goalHave({ type: 'lines', n: 2 }, p), 2);
  // Clearing the only line on an otherwise empty board is a wipe.
  const level = { id: 't', sets: 2, goals: [{ type: 'wipe' }], board: ['1111111.', ...Array(7).fill('........')] };
  const { quest } = playQuestMove(newQuest(level), piece('dot'), 0, 7);
  assert.equal(quest.progress.wipe, 1);
});

test('losing: out of sets, or nothing fits', () => {
  const level = { id: 't', sets: 1, goals: [{ type: 'score', n: 99999 }] };
  let q = useSet(newQuest(level));
  assert.equal(q.setsLeft, 0);
  assert.equal(useSet(q).setsLeft, 0);
  assert.equal(questStatus(level, q, [piece('dot'), null, null], fitsAnywhere), 'playing');
  assert.equal(questStatus(level, q, [null, null, null], fitsAnywhere), 'lost');
  const full = { ...q, setsLeft: 3, board: levelBoard({ board: Array(8).fill('11111111') }) };
  assert.equal(questStatus(level, full, [piece('dot'), null, null], fitsAnywhere), 'lost');
});

test('stars depend on sets left', () => {
  const l = { sets: 10 };
  assert.equal(starsFor(l, 3), 3);
  assert.equal(starsFor(l, 1), 2);
  assert.equal(starsFor(l, 0), 1);
  assert.equal(starsFor({ sets: 10, stars: [5, 2] }, 4), 2);
});

// A simple greedy player: each piece goes where it does the most for the goals.
function botPlays(level, seed) {
  const rng = seededRng(`quest-bot-${level.id}-${seed}`);
  let q = newQuest(level);
  while (true) {
    q = useSet(q);
    const tray = dealTray(rng, q.board);
    const left = tray.slice();
    while (left.some(Boolean)) {
      let best = null;
      left.forEach((p, i) => {
        if (!p) return;
        for (const [r, c] of spotsFor(q.board, p)) {
          const { quest, turn } = playQuestMove(q, p, r, c);
          let near = 0;
          for (const [y, x] of p.cells) for (const [dy, dx] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const Y = r + y + dy, X = c + x + dx;
            if (Y < 0 || Y >= SIZE || X < 0 || X >= SIZE || quest.board[Y][X] !== null) near++;
          }
          const v = turn.gems * 300 + turn.stones * 300 + turn.cracks * 150 + turn.lines * turn.lines * 40 + near + rng();
          if (!best || v > best.v) best = { v, quest, i };
        }
      });
      if (!best) return false;
      q = best.quest; left[best.i] = null;
      const s = questStatus(level, q, left, fitsAnywhere);
      if (s !== 'playing') return s === 'won';
    }
  }
}

test('a simple greedy player can win every chapter 1 level', () => {
  for (const level of LEVELS.filter(l => l.chapter === 1)) {
    let wins = 0;
    for (let s = 0; s < 20; s++) if (botPlays(level, s)) wins++;
    assert.ok(wins >= 2, `${level.id} won ${wins}/20`);
  }
});

import { buildTower, betterPiece, tierFor, TOWER_WIDTH } from '../js/quest.js';

test('best piece: more lines, then more points', () => {
  assert.ok(betterPiece(null, { lines: 0, gained: 3 }));
  assert.ok(betterPiece({ lines: 1, gained: 90 }, { lines: 2, gained: 10 }));
  assert.ok(!betterPiece({ lines: 2, gained: 90 }, { lines: 1, gained: 500 }));
  assert.ok(betterPiece({ lines: 1, gained: 90 }, { lines: 1, gained: 91 }));
  assert.equal(tierFor(3), 'gold');
  assert.equal(tierFor(2), 'silver');
  assert.equal(tierFor(1), 'plain');
});

test('tower pieces stack without overlapping and stay in the well', () => {
  const ids = ['bar4h', 'sq2', 't1', 'l1', 'bar3v', 'z1', 'j2', 'sq3', 'corner1', 'bar5h'];
  const { cells, height } = buildTower(ids.map(id => ({ id })));
  const seen = new Set();
  for (const { r, c } of cells) {
    assert.ok(c >= 0 && c < TOWER_WIDTH && r >= 0 && r < height);
    assert.ok(!seen.has(`${r},${c}`), `overlap at ${r},${c}`);
    seen.add(`${r},${c}`);
  }
  // A flat bar lands on the ground; the square goes beside it, not on top.
  const first = buildTower([{ id: 'bar4h' }, { id: 'sq2' }]);
  assert.ok(first.cells.every(({ r }) => r <= 1));
  assert.equal(first.height, 2);
  assert.deepEqual(buildTower([]), { cells: [], height: 0 });
  assert.equal(buildTower([{ id: 'nope' }]).cells.length, 0);
});
