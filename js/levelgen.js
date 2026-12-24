// Quest level generator: builds a level from a chapter, a level number and a
// difficulty, the same for everyone (everything comes from a seeded rng).
// A simple greedy bot plays the level to set how many sets it gets, so the
// difficulty number means about the same thing for every goal.
// Pure functions only (no DOM), so they can be tested with node --test.

import {
  SIZE, PIECES, COLORS, emptyBoard, canPlace, place, fullLines, dealTray, seededRng, fitsAnywhere,
} from './logic.js?v=88';
import { newQuest, useSet, playQuestMove, questStatus, spotsFor } from './quest.js?v=88';

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---------- The bot ----------

// How close the board is to clearing lines: points for rows and columns that
// are nearly full, more when they hold a gem or stone. Lets the bot set up
// multi-line clears instead of only taking what's there now.
function potential(board) {
  let v = 0;
  for (let i = 0; i < SIZE; i++) {
    let rf = 0, cf = 0, rs = 0, cs = 0;
    for (let j = 0; j < SIZE; j++) {
      const a = board[i][j], b = board[j][i];
      if (a !== null) { rf++; if (typeof a === 'object') rs++; }
      if (b !== null) { cf++; if (typeof b === 'object') cs++; }
    }
    if (rf >= 5) v += (rf - 4) * (rf - 4) * (1 + rs);
    if (cf >= 5) v += (cf - 4) * (cf - 4) * (1 + cs);
  }
  return v;
}

// One greedy move: the piece and spot that do the most for the goals now,
// with a nudge toward spots that touch other blocks (keeps the board tidy).
function botMove(q, left, rng) {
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
      const v = turn.gems * 300 + turn.stones * 300 + turn.cracks * 150
        + turn.lines * turn.lines * 40 + near + potential(quest.board) + rng();
      if (!best || v > best.v) best = { v, quest, i };
    }
  });
  return best;
}

// Play the level with plenty of sets. Returns how many sets the bot used to
// win, or Infinity if it got stuck (nothing fit) or ran past `cap`.
export function botSetsNeeded(level, seed, cap = 30) {
  const rng = seededRng(`quest-bot-${level.id}-${seed}`);
  const lv = { ...level, sets: cap };
  let q = newQuest(lv);
  for (;;) {
    if (q.setsLeft === 0) return Infinity;
    q = useSet(q);
    const left = dealTray(rng, q.board).slice();
    while (left.some(Boolean)) {
      const best = botMove(q, left, rng);
      if (!best) return Infinity;
      q = best.quest;
      left[best.i] = null;
      const s = questStatus(lv, q, left, fitsAnywhere);
      if (s === 'won') return cap - q.setsLeft;
      if (s === 'lost') return Infinity;
    }
  }
}

// Share of games the bot should win, by difficulty (0 easy .. 1 hard).
// The bot plays worse than a person, so even "hard" leaves room.
export const targetWinRate = d => clamp(0.9 - 0.55 * d, 0.3, 0.9);
export const BOT_GAMES = 16;

// Sets for a level: just enough that the bot wins about targetWinRate(d)
// of its games. null if the bot can't win often enough with any number.
export function tuneSets(level, d, games = BOT_GAMES) {
  const needed = [];
  for (let s = 0; s < games; s++) needed.push(botSetsNeeded(level, s));
  needed.sort((a, b) => a - b);
  const sets = needed[Math.ceil(targetWinRate(d) * games) - 1];
  return Number.isFinite(sets) ? clamp(sets, 3, 25) : null;
}

// ---------- Difficulty ----------

// Within a chapter: the first levels teach, then it climbs, the next to last
// is a breather, and the last is the boss. Later chapters start a bit higher.
export function levelDifficulty(chapter, n, count) {
  const ramp = Math.min(0.3, 0.06 * Math.max(0, chapter - 2));
  if (n === count) return clamp(0.85 + ramp / 2, 0, 1);
  const climb = count > 1 ? (n - 1) / (count - 1) : 0;
  const d = n === count - 1 && count >= 4 ? climb * 0.45 : climb * 0.75;
  return clamp(0.05 + d + ramp, 0, 1);
}

// ---------- Boards and goals ----------

// Scatter `pieces` random pieces on the board, never completing a line, in
// the lower `rows` rows. Returns the board.
function scatter(board, rng, pieces, rows = 5) {
  let b = board;
  for (let k = 0, tries = 0; k < pieces && tries < 200; tries++) {
    const p = pick(rng, PIECES);
    const r = SIZE - rows + Math.floor(rng() * rows), c = Math.floor(rng() * SIZE);
    if (!canPlace(b, p, r, c)) continue;
    const next = place(b, p, r, c, Math.floor(rng() * COLORS));
    const lines = fullLines(next);
    if (lines.rows.length || lines.cols.length) continue;
    b = next;
    k++;
  }
  return b;
}

// Put `n` specials ('G' or 'S') on empty cells, at most two per row and
// never completing a line.
function sprinkle(board, rng, n, kind) {
  const b = board.map(line => line.slice());
  const perRow = Array(SIZE).fill(0);
  for (let k = 0, tries = 0; k < n && tries < 400; tries++) {
    const r = Math.floor(rng() * SIZE), c = Math.floor(rng() * SIZE);
    if (b[r][c] !== null || perRow[r] >= 2) continue;
    b[r][c] = kind;
    const lines = fullLines(b);
    if (lines.rows.length || lines.cols.length) { b[r][c] = null; continue; }
    perRow[r]++;
    k++;
  }
  return b;
}

// Board (with 'G'/'S' marks) back to the level's 8 strings.
function toStrings(board) {
  return board.map(line => line.map(v => (v === null ? '.' : typeof v === 'string' ? v : String(v))).join(''));
}

// A goal of this type, sized by difficulty.
function makeGoal(type, d, rng) {
  const jitter = rng() < 0.5 ? 0 : 1;
  switch (type) {
    case 'score': return { type, n: Math.round((300 + 1100 * d) / 50) * 50 };
    case 'lines': return { type, n: Math.round(4 + 9 * d) + jitter };
    case 'gems': return { type, n: Math.round(3 + 4 * d) + jitter };
    case 'stones': return { type, n: Math.round(2 + 3 * d) };
    case 'combo': return { type, n: d > 0.8 ? 3 : 2 };
    default: return { type: 'score', n: 500 };
  }
}

const NAMES = {
  score: ['Point rush', 'High notes', 'Big numbers', 'Score run'],
  lines: ['Line up', 'Clean lines', 'Stripes', 'Row by row'],
  gems: ['Shiny', 'Gem hunt', 'Sparkle', 'Treasure'],
  stones: ['Rock bottom', 'Stone cold', 'Quarry', 'Pebbles'],
  combo: ['Double up', 'Two at once', 'Combo time', 'Stack and snap'],
};

export const COMBO_MAX_SETS = 8;
export const GEN_GOALS = ['score', 'lines', 'gems', 'stones', 'combo'];

// Build one level. opts: { chapter, n, count, goals (types to use), name }.
// The last level of a chapter (the boss) gets two goals.
export function generateLevel({ chapter, n, count, goals: types = GEN_GOALS, name = null }) {
  const id = `${chapter}-${n}`;
  const d = levelDifficulty(chapter, n, count);
  // Attempts 6-8 (only if 0-5 all failed) drop the boss's second goal.
  for (let attempt = 0; attempt < 9; attempt++) {
    const rng = seededRng(`blockit-quest-${id}-${attempt}`);
    // Easier goals each retry, in case the bot couldn't win the first try.
    const dd = d * (1 - (attempt % 6) * 0.15);
    const first = types[(n - 1 + chapter) % types.length];
    const kinds = [first];
    if (n === count && types.length > 1 && attempt < 6) {
      kinds.push(pick(rng, types.filter(t => t !== first && !(t === 'gems' && first === 'stones') && !(t === 'stones' && first === 'gems'))));
    }
    const goals = kinds.map(t => makeGoal(t, dd, rng));
    let board = scatter(emptyBoard(), rng, Math.round(1 + 6 * dd));
    for (const g of goals) {
      if (g.type === 'gems') board = sprinkle(board, rng, g.n + (dd < 0.5 ? 1 : 0), 'G');
      if (g.type === 'stones') board = sprinkle(board, rng, g.n, 'S');
    }
    const level = {
      id, chapter, generated: true, goals,
      name: name || (n === count ? `Boss: ${pick(rng, NAMES[first])}` : pick(rng, NAMES[first])),
      board: toStrings(board), sets: 30,
    };
    let sets = tuneSets(level, dd);
    // The bot is bad at setting up combos, so it overestimates those; a
    // person needs far fewer sets. Cap them.
    if (sets && kinds.includes('combo')) sets = Math.min(sets, COMBO_MAX_SETS);
    if (sets) return { ...level, sets, difficulty: Math.round(dd * 100) / 100 };
  }
  // Fallback that's always winnable: a small score goal on an empty board.
  return { id, chapter, generated: true, name: name || 'Warm up', goals: [{ type: 'score', n: 300 }], sets: 8, difficulty: 0 };
}

// All levels of a generated chapter.
export function generateChapter({ id, count, goals }) {
  return Array.from({ length: count }, (_, i) => generateLevel({ chapter: id, n: i + 1, count, goals }));
}
