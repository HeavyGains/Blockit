// Quest mode rules: levels with goals, a limited number of sets, and stars.
// Pure functions only (no DOM), so they can be tested with node --test.
//
// A level:
//   id:    '1-3' (chapter-level)
//   name:  shown on the map
//   rules: 'classic' for now ('gravity' and 'hex' come in later chapters)
//   sets:  how many sets (trays of 3) the player gets
//   goals: list of { type, n }, all must be done to win:
//     score  - reach n points
//     lines  - clear n lines in total
//     gems   - collect n gems (gem blocks clear when their line clears)
//     stones - break n stones (a stone takes 2 clears: crack, then break)
//     combo  - clear n lines with one piece
//     wipe   - clear the whole board once (n is ignored)
//   board: optional 8 strings of 8 characters for the starting board:
//     '.' empty, '0'-'5' a block of that color, 'G' gem block, 'S' stone
//   stars: optional [setsLeftFor3, setsLeftFor2]; winning always gives 1.

import {
  SIZE, emptyBoard, canPlace, place, fullLines, resolveClear, scorePlacement,
  newScore, boardEmpty, specialOf, pieceSize, PIECES,
} from './logic.js?v=66';

export const GOAL_TYPES = ['score', 'lines', 'gems', 'stones', 'combo', 'wipe'];
export const GEM_COLOR = 3;   // color index gem blocks are drawn with
export const STONE_COLOR = 0; // stones have a color too, used once broken open

// Starting board from the level's strings.
export function levelBoard(level) {
  const board = emptyBoard();
  (level.board || []).forEach((line, r) => [...line].forEach((ch, c) => {
    if (/[0-5]/.test(ch)) board[r][c] = Number(ch);
    else if (ch === 'G') board[r][c] = { c: GEM_COLOR, s: 'gem' };
    else if (ch === 'S') board[r][c] = { c: STONE_COLOR, s: 'stone' };
  }));
  return board;
}

// How many cells of the board hold this special ('gem', 'stone').
export function countSpecial(board, kind) {
  return board.reduce((n, line) => n + line.filter(v => specialOf(v) === kind).length, 0);
}

export function newProgress() {
  return { score: 0, lines: 0, gems: 0, stones: 0, combo: 0, wipe: 0 };
}

// A fresh attempt at a level. setsLeft counts sets not yet dealt.
export function newQuest(level) {
  return {
    id: level.id, board: levelBoard(level), setsLeft: level.sets,
    progress: newProgress(), scoring: newScore(),
  };
}

// What one clear collected: compare the board before and after resolveClear.
// A gem is collected when its cell empties; a stone breaks when a cracked
// stone empties (the first hit only cracks it).
export function collected(before, after, hit) {
  let gems = 0, stones = 0, cracks = 0;
  for (const key of hit) {
    const [r, c] = key.split(',').map(Number);
    const s = specialOf(before[r][c]);
    if (after[r][c] !== null) { if (s === 'stone') cracks++; continue; }
    if (s === 'gem') gems++;
    else if (s === 'crack') stones++;
  }
  return { gems, stones, cracks };
}

// Add one placement's results to the progress.
// turn: { gained, lines, gems, stones, wiped }
export function addTurn(progress, { gained = 0, lines = 0, gems = 0, stones = 0, wiped = false }) {
  return {
    score: progress.score + gained,
    lines: progress.lines + lines,
    gems: progress.gems + gems,
    stones: progress.stones + stones,
    combo: Math.max(progress.combo, lines),
    wipe: progress.wipe + (wiped ? 1 : 0),
  };
}

// The number shown as "have / need" for a goal.
export const goalNeed = goal => (goal.type === 'wipe' ? 1 : goal.n);
export const goalHave = (goal, progress) => Math.min(progress[goal.type], goalNeed(goal));
export const goalDone = (goal, progress) => progress[goal.type] >= goalNeed(goal);
export const allGoalsDone = (level, progress) => level.goals.every(g => goalDone(g, progress));

// Stars for a win with this many sets left (never dealt).
export function starsFor(level, setsLeft) {
  const [three, two] = level.stars || [Math.ceil(level.sets * 0.3), Math.ceil(level.sets * 0.1)];
  return setsLeft >= three ? 3 : setsLeft >= two ? 2 : 1;
}

// 'won' as soon as every goal is done. 'lost' when the pieces run out
// (last set placed, or nothing in the tray fits). Otherwise 'playing'.
// tray: the current tray (pieces, or null where placed).
export function questStatus(level, quest, tray, fits) {
  if (allGoalsDone(level, quest.progress)) return 'won';
  const left = tray.filter(Boolean);
  if (left.length === 0 && quest.setsLeft === 0) return 'lost';
  if (left.length > 0 && !left.some(p => fits(quest.board, p))) return 'lost';
  return 'playing';
}

// Take the next set: one fewer left. The caller deals the pieces.
export function useSet(quest) {
  return { ...quest, setsLeft: Math.max(0, quest.setsLeft - 1) };
}

// One Classic placement, with no animation: place, clear (with specials),
// score, and track goals. Returns the new quest and what this turn did.
export function playQuestMove(quest, piece, row, col, color = piece.color ?? 0) {
  const placed = place(quest.board, piece, row, col, color);
  const lines = fullLines(placed);
  const count = lines.rows.length + lines.cols.length;
  let board = placed, gems = 0, stones = 0, cracks = 0;
  if (count) {
    const res = resolveClear(placed, lines);
    ({ gems, stones, cracks } = collected(placed, res.board, res.hit));
    board = res.board;
  }
  const wiped = count > 0 && boardEmpty(board);
  const scoring = scorePlacement(quest.scoring, piece.cells.length, lines, wiped);
  const turn = { gained: scoring.gained, lines: count, gems, stones, cracks, wiped };
  const { score, streak, miss } = scoring;
  return {
    quest: { ...quest, board, scoring: { score, streak, miss }, progress: addTurn(quest.progress, turn) },
    turn,
  };
}

// Short label for a goal, for the goal bar and the map.
export function goalLabel(goal) {
  return {
    score: `Score ${goal.n.toLocaleString('en-US')}`,
    lines: `Clear ${goal.n} lines`,
    gems: `Gems ${goal.n}`,
    stones: `Break ${goal.n} stones`,
    combo: `Clear ${goal.n} lines at once`,
    wipe: 'Wipe the board',
  }[goal.type];
}

// Every spot where the piece fits (used by tests and hints).
export function spotsFor(board, piece) {
  const { rows, cols } = pieceSize(piece);
  const list = [];
  for (let r = 0; r + rows <= SIZE; r++) for (let c = 0; c + cols <= SIZE; c++) {
    if (canPlace(board, piece, r, c)) list.push([r, c]);
  }
  return list;
}

// ---------- Best piece and towers ----------
// Each won level adds its best piece (the one behind the biggest clear) to
// the chapter's tower: gold for 3 stars, silver for 2, its own color for 1.

// Is this turn's piece a better "best piece" than the one so far?
// More lines at once wins; then more points.
export function betterPiece(best, turn) {
  if (!best) return true;
  if (turn.lines !== best.lines) return turn.lines > best.lines;
  return turn.gained > best.gained;
}

export const tierFor = stars => (stars >= 3 ? 'gold' : stars === 2 ? 'silver' : 'plain');
export const TOWER_WIDTH = 6;

// Stack pieces like a game of falling blocks in a well TOWER_WIDTH wide.
// Each piece drops in the column where its top ends up lowest (leftmost on
// a tie), so the tower stays tidy. entries: [{ id, ... }] in level order,
// id a piece id from PIECES. Returns { cells: [{ r, c, i }], height } with
// r counted up from the ground (0 = bottom row) and i the entry's index.
export function buildTower(entries, width = TOWER_WIDTH) {
  const tops = Array(width).fill(0); // height of each column so far
  const cells = [];
  entries.forEach((e, i) => {
    const piece = PIECES.find(p => p.id === e.id);
    if (!piece) return;
    const { rows, cols } = pieceSize(piece);
    if (cols > width) return;
    let best = null;
    for (let c = 0; c + cols <= width; c++) {
      // Lowest base row where no cell of the piece hits the stack. A piece
      // cell at shape row y sits at tower row base + (rows - 1 - y).
      let base = 0;
      for (const [y, x] of piece.cells) base = Math.max(base, tops[c + x] - (rows - 1 - y));
      if (!best || base + rows < best.base + best.rows) best = { c, base, rows };
    }
    for (const [y, x] of piece.cells) {
      const r = best.base + (rows - 1 - y), c = best.c + x;
      cells.push({ r, c, i });
      tops[c] = Math.max(tops[c], r + 1);
    }
  });
  return { cells, height: Math.max(0, ...tops) };
}

// ---------- Chapter 1 (Classic) ----------
// Sawtooth: 1-3 teach one goal each, 4-7 mix, 8 is a breather, 9 is hard,
// 10 is the boss with two goals.

export const CHAPTERS = [
  {
    id: 1, name: 'Chapter 1', rules: 'classic',
    levels: [
      { id: '1-1', name: 'First steps', sets: 8, goals: [{ type: 'score', n: 300 }] },
      { id: '1-2', name: 'Line up', sets: 8, goals: [{ type: 'lines', n: 5 }] },
      {
        id: '1-3', name: 'Shiny', sets: 9, goals: [{ type: 'gems', n: 3 }],
        board: [
          '........',
          '........',
          '..G.....',
          '........',
          '.....G..',
          '........',
          '.G......',
          '........',
        ],
      },
      {
        id: '1-4', name: 'Gem rows', sets: 10, goals: [{ type: 'gems', n: 5 }, { type: 'score', n: 500 }],
        board: [
          '........',
          'G.......',
          '........',
          '...G....',
          '........',
          '......G.',
          '........',
          '.G...G..',
        ],
      },
      {
        id: '1-5', name: 'Half full', sets: 10, goals: [{ type: 'lines', n: 8 }],
        board: [
          '........',
          '........',
          '........',
          '........',
          '11..22..',
          '1...2..3',
          '44.55.33',
          '44.55..3',
        ],
      },
      {
        id: '1-6', name: 'Stone garden', sets: 10, goals: [{ type: 'stones', n: 3 }],
        board: [
          '........',
          '........',
          '........',
          '22S..S22',
          '........',
          '........',
          '4..5..S4',
          '4..5..44',
        ],
      },
      {
        id: '1-7', name: 'Gem vault', sets: 13, goals: [{ type: 'gems', n: 6 }, { type: 'stones', n: 2 }],
        board: [
          'G....33.',
          '.0...33.',
          'G0.S....',
          '00..22..',
          'G4..22.5',
          'G44S..55',
          '.4....5.',
          '11..G..G',
        ],
      },
      { id: '1-8', name: 'Breather', sets: 8, goals: [{ type: 'score', n: 800 }] },
      {
        id: '1-9', name: 'Double up', sets: 10, goals: [{ type: 'combo', n: 2 }, { type: 'lines', n: 10 }],
        board: [
          '........',
          '........',
          '........',
          '........',
          '0000.000',
          '1111.111',
          '........',
          '........',
        ],
      },
      {
        id: '1-10', name: 'Boss: Quarry', sets: 14, goals: [{ type: 'stones', n: 4 }, { type: 'gems', n: 4 }],
        board: [
          'S......S',
          '........',
          '..G..G..',
          '...22...',
          '...22...',
          '..G..G..',
          '........',
          'S......S',
        ],
      },
    ],
  },
];

export const LEVELS = CHAPTERS.flatMap(ch => ch.levels.map(l => ({ ...l, chapter: ch.id, rules: l.rules || ch.rules })));
export const levelById = id => LEVELS.find(l => l.id === id) || null;
