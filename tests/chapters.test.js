import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MACHINES } from '../js/machines.js';
import {
  CHAPTERS, chapterOf, levelById, firstLevelId, nextLevel, prevLevel, inSeason, doorOpen, doorChapter, todaysDoor, DOORS,
} from '../js/chapters.js';

test('chapters link up in order, across chapter ends', () => {
  assert.equal(firstLevelId(), '1-1');
  assert.equal(nextLevel('1-3').id, '1-4');
  assert.equal(nextLevel('1-10').id, '2-1');
  assert.equal(prevLevel('2-1').id, '1-10');
  assert.equal(prevLevel('1-1'), null);
  assert.equal(nextLevel(CHAPTERS.at(-1).levels.at(-1).id), null);
  assert.equal(chapterOf('2-4').id, 2);
  assert.equal(levelById('2-3').chapter, 2);
  assert.equal(levelById('99-1'), null);
});

test('every chapter has a machine with one part per level', () => {
  for (const ch of CHAPTERS) {
    const m = MACHINES[ch.machine];
    assert.ok(m, `chapter ${ch.id} machine`);
    assert.equal(m.parts.length, ch.levels.length, `${ch.machine} parts`);
    for (let n = 1; n <= ch.levels.length; n++) assert.ok(m.svg.includes(`class="part" data-p="${n}"`), `${ch.machine} part ${n}`);
  }
});

test('the sleigh chapter is open in the Christmas season', () => {
  const sleigh = CHAPTERS.find(ch => ch.machine === 'sleigh');
  assert.ok(inSeason(sleigh, new Date(2026, 11, 1)));
  assert.ok(inSeason(sleigh, new Date(2027, 0, 5)));
  assert.ok(!inSeason(sleigh, new Date(2027, 5, 1)));
  assert.ok(!inSeason(CHAPTERS[0], new Date(2026, 11, 1)));
  const tree = CHAPTERS.find(ch => ch.machine === 'tree');
  assert.equal(tree.levels.length, 6);
  assert.ok(inSeason(tree, new Date(2026, 11, 24)));
});

test('generated levels are remembered and reused', async () => {
  const mem = new Map();
  const store = { get: (k, f) => (mem.has(k) ? mem.get(k) : f), set: (k, v) => mem.set(k, v) };
  const a = await import('../js/chapters.js?first');
  a.setLevelStore(store);
  const made = a.CHAPTERS[1].levels;
  const key = [...mem.keys()].find(k => k.startsWith('blockit.qgen.'));
  assert.ok(key, 'saved after generating');
  mem.set(key, mem.get(key).map(l => ({ ...l, name: 'From the store' })));
  const b = await import('../js/chapters.js?second');
  b.setLevelStore(store);
  assert.ok(b.CHAPTERS[1].levels.every(l => l.name === 'From the store'), 'read back, not made again');
  assert.equal(made.length, b.CHAPTERS[1].levels.length);
});

test('advent doors open on their day in December and stay open after', () => {
  assert.equal(DOORS, 24);
  assert.equal(doorChapter(1).machine, 'tree');
  assert.equal(doorChapter(24).machine, 'sleigh');
  assert.equal(doorChapter(23).machine, 'observatory');
  assert.equal(doorChapter(25), null);
  assert.ok(!doorOpen(1, new Date(2026, 10, 30)));
  assert.ok(doorOpen(1, new Date(2026, 11, 1)));
  assert.ok(!doorOpen(2, new Date(2026, 11, 1)));
  assert.ok(doorOpen(24, new Date(2026, 11, 24)));
  assert.ok(doorOpen(24, new Date(2027, 0, 3)));
  assert.ok(doorOpen(24, new Date(2027, 6, 3)));
  assert.equal(todaysDoor(new Date(2026, 11, 5)), 5);
  assert.equal(todaysDoor(new Date(2026, 11, 26)), null);
});

test('doors 2 and 3 are the snowman and the gingerbread house, with real bosses', () => {
  for (const [door, machine] of [[2, 'snowman'], [3, 'gingerbread']]) {
    const ch = doorChapter(door);
    assert.equal(ch.machine, machine);
    assert.equal(ch.levels.length, 3);
    assert.ok(ch.levels.at(-1).name.startsWith('Boss'), `${machine} boss`);
  }
});

test('every advent door from 1 to 24 has a machine and a real boss', () => {
  for (let n = 1; n <= DOORS; n++) {
    const ch = doorChapter(n);
    assert.ok(ch, `door ${n}`);
    assert.ok(ch.levels.at(-1).name.startsWith('Boss'), `door ${n} boss: ${ch.levels.at(-1).name}`);
  }
});
