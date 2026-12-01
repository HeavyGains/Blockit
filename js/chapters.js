// Every Quest chapter, in order. Chapter 1's levels are hand-made (quest.js);
// later chapters are generated (levelgen.js) the first time they're needed
// and remembered, since the same chapter always generates the same levels.
// Each chapter builds a machine (machines.js) with one part per level.

import { CHAPTERS as HANDMADE } from './quest.js?v=75';
import { generateChapter } from './levelgen.js?v=75';

// Raise this when the generator changes, so phones make the levels again.
export const GEN_VERSION = 1;

const DEFS = [
  ...HANDMADE,
  // Advent calendar doors: each opens on its day in December (see doorOpen),
  // whatever chapters come before it.
  { id: 2, name: 'Door 24', rules: 'classic', machine: 'sleigh', count: 5, season: ['11-20', '01-10'], door: 24 },
  { id: 3, name: 'Door 1', rules: 'classic', machine: 'tree', count: 6, season: ['11-20', '01-10'], door: 1 },
  { id: 4, name: 'Door 2', rules: 'classic', machine: 'snowman', count: 3, door: 2 },
  { id: 5, name: 'Door 3', rules: 'classic', machine: 'gingerbread', count: 3, door: 3 },
];

// Where generated levels are remembered: { get(key, fallback), set(key, value) }.
let saved = null;
export function setLevelStore(store) { saved = store; }

function generated(def) {
  const key = `blockit.qgen.${GEN_VERSION}.${def.id}`;
  const old = saved ? saved.get(key, null) : null;
  if (Array.isArray(old) && old.length === def.count && old.every(l => l && l.id && Array.isArray(l.goals))) return old;
  const levels = generateChapter({ id: def.id, count: def.count, goals: def.goals });
  if (saved) saved.set(key, levels);
  return levels;
}

export const CHAPTERS = DEFS.map(def => {
  const ch = { ...def };
  const finish = list => list.map(l => ({ ...l, chapter: def.id, rules: l.rules || def.rules }));
  if (def.levels) {
    ch.levels = finish(def.levels);
  } else {
    let cache = null;
    Object.defineProperty(ch, 'levels', { get: () => (cache ||= finish(generated(def))), enumerable: true });
  }
  return ch;
});

export const chapterById = id => CHAPTERS.find(ch => ch.id === id) || null;
// The chapter a level id ('2-3') belongs to.
export const chapterOf = levelId => chapterById(Number(String(levelId).split('-')[0]));
export function levelById(id) {
  const ch = chapterOf(id);
  return (ch && ch.levels.find(l => l.id === id)) || null;
}
export const firstLevelId = () => CHAPTERS[0].levels[0].id;

// The level after this one (into the next chapter), or null at the very end.
export function nextLevel(id) {
  const ch = chapterOf(id);
  if (!ch) return null;
  const i = ch.levels.findIndex(l => l.id === id);
  if (i >= 0 && i + 1 < ch.levels.length) return ch.levels[i + 1];
  const next = CHAPTERS[CHAPTERS.indexOf(ch) + 1];
  return next ? next.levels[0] : null;
}

// The level before this one (from the chapter before), or null for the first.
export function prevLevel(id) {
  const ch = chapterOf(id);
  if (!ch) return null;
  const i = ch.levels.findIndex(l => l.id === id);
  if (i > 0) return ch.levels[i - 1];
  const prev = CHAPTERS[CHAPTERS.indexOf(ch) - 1];
  return prev ? prev.levels[prev.levels.length - 1] : null;
}

// True if today ('MM-DD' of date) is in the chapter's season (wraps the new year).
export function inSeason(ch, date = new Date()) {
  if (!ch.season) return false;
  const p = n => String(n).padStart(2, '0');
  const md = `${p(date.getMonth() + 1)}-${p(date.getDate())}`;
  const [from, to] = ch.season;
  return from <= to ? md >= from && md <= to : md >= from || md <= to;
}

// ---------- Advent calendar ----------
export const DOORS = 24;
// The chapter behind door n, or null if that machine isn't built yet.
export const doorChapter = n => CHAPTERS.find(ch => ch.door === n) || null;
// Door n opens on Dec n. In November the calendar waits for December; from
// Christmas on (and the rest of the year) every door stays open.
export function doorOpen(n, date = new Date()) {
  const m = date.getMonth();
  if (m === 10) return false;
  if (m === 11) return date.getDate() >= n;
  return true;
}
// Today's door number in December, else null.
export const todaysDoor = (date = new Date()) => (date.getMonth() === 11 && date.getDate() <= DOORS ? date.getDate() : null);
