import {
  SIZE, emptyBoard, canPlace, place, fullLines,
  isGameOver, dealTray, trayEmpty, fitsAnywhere, previewLines,
  newScore, scorePlacement, boardEmpty,
  dealTrickTray, TRICK_CHANCE, TRICK_BONUS, playMove, gravityMove,
  applyGravity, scoreChain, MODES,
  dayKey, dailyTray, shareText, shortDay, duelId, duelName,
  addSpecials, resolveClear, SPECIAL_CHANCE, SPECIAL_KINDS, GRAVITY_KINDS, GRAVITY_SPECIAL_CHANCE, specialPoints, colorOf, specialOf, nearestSpot,
} from './logic.js?v=92';
import {
  HEX_RADIUS, emptyHexBoard, canPlaceHex, placeHex, hexFullLines, hexLineCount, hexClearedCells,
  fitsAnywhereHex, isHexGameOver, previewHexLines, dealHexTray, scoreHexPlacement, dailyHexTray, resolveHexClear,
  applyHexGravity, scoreHexChain, hexMove, hexGravityMove, dealHexTrickTray,
} from './hex.js?v=92';
import {
  levelBoard, newProgress, addTurn, countSpecial, goalHave, goalNeed, goalDone,
  goalLabel, allGoalsDone, starsFor, questStatus, tierFor,
} from './quest.js?v=92';
import { MACHINES } from './machines.js?v=92';
import {
  CHAPTERS, chapterById, chapterOf, levelById, firstLevelId, nextLevel, prevLevel, setLevelStore,
  DOORS, doorChapter, doorOpen, todaysDoor,
} from './chapters.js?v=92';
import { addCoins, coinCells, deposit, planStorm, BANK_FULL, FRENZY_COINS_MAX } from './jackpot.js?v=92';
import { drawBank, flyCoins, burstBank } from './bank.js?v=92';
import { runStorm } from './storm.js?v=92';
import { startFrenzy } from './frenzy.js?v=92';
import { online, queueScore, fetchBoard, queuePlay, fetchPopular } from './online.js?v=92';
import { sfx, unlock, setSoundOn } from './sound.js?v=92';
import { startMagic } from './finale.js?v=92';
import { haptic, setHapticsOn, tapHaptics } from './haptics.js?v=92';

const LIFT = 84;      // px the dragged piece floats above the finger, so it stays visible
const GAIN = 1.4;     // the piece travels 1.4x the finger's movement, so short swipes reach the far side
const CLEAR_MS = 220; // matches the pop animation in style.css
const BLAST_MS = 560; // a clear with a bomb in it takes a little longer
const FALL_MS = 260;  // matches the fall animation in style.css
const HEX_FALL_MS = 300; // Hex Gravity's shortest fall; longer falls take a bit longer
const CHAIN_PAUSE = 120; // beat between a landing and the next clear
const WAVE_MS = 170;  // a clear ripples out from the piece over at most this long
// The version number from this file's own ?v= (raised by npm run bump), shown
// at the bottom of the Game sheet so a phone can tell which build it runs.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
document.getElementById('version').textContent = `Version ${new URL(import.meta.url).searchParams.get('v') || 'dev'}${calm() ? ' · reduced motion' : ''}`;
const wait = ms => new Promise(res => setTimeout(res, ms));

const boardEl = document.getElementById('board');
const trayEl = document.getElementById('tray');
const dragEl = document.getElementById('drag');
const overEl = document.getElementById('over');
const scoreEl = document.getElementById('score');
const streakEl = document.getElementById('streak');
const bestEl = document.getElementById('best');
const whoEl = document.getElementById('who');
const modeTagEl = document.getElementById('modetag');
const modeNameEl = document.getElementById('modename');
const bestLabelEl = document.querySelector('.best-label');
const goalsEl = document.getElementById('goals');

let board = emptyBoard();
let tray = [null, null, null]; // dealt by loadGame or newGame below
let busy = false; // true while lines are clearing
let score = newScore();
let newBest = false; // beat the saved best during this game
let trickSet = false; // the tray in play is a trick set
let day = '';  // Daily Duel: the day this game belongs to
let setNo = 0; // Daily Duel: which set of the day is in the tray
let qs = null;        // Quest: { id, setsLeft, progress } of the level being played
let turnStart = null; // Quest: gems and stones on the board before this turn
let questEnd = null;  // Quest: { id, won, stars } once a level is over
let bank = 0;         // Jackpot: coins in the piggy bank
let frenzy = null;    // Jackpot: the Block Frenzy being played (frenzy.js)

// ?bank=10 is a test link: Jackpot with that many coins already in the bank
// and a line ready to clear. &play=frenzy or &play=storm picks what bursts out. Nothing from it is saved or sent.
const TEST_BANK = Math.min(Number.parseInt(new URLSearchParams(location.search).get('bank'), 10) || 0, 99);

// ---------- Players and best scores (saved on this device) ----------

const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) {
    if (TEST_BANK) return;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: just don't save */ }
  },
};
setLevelStore(store); // generated Quest levels are made once and kept
// Players are added by name on this device. Phones that already had Jason and
// Amy keep them; a new phone starts by asking for a name.
const savedPlayer = store.get('blockit.player', null);
const firstVisit = savedPlayer === null;
let players = store.get('blockit.players', null);
if (!Array.isArray(players) || !players.length) players = firstVisit ? [] : ['Jason', 'Amy'];
if (typeof savedPlayer === 'string' && !players.includes(savedPlayer)) players.push(savedPlayer);
let player = players.includes(savedPlayer) ? savedPlayer : (players[0] || 'Player');
// ---------- Mode (saved on this device) ----------

// Daily Duel used to be its own mode (Classic rules). Now it's a switch that
// works with every mode; an old 'daily' setting becomes Classic with the switch on.
let duel = store.get('blockit.duel', false) === true;
let specials = store.get('blockit.specials', false) === true;
if (store.get('blockit.mode') === 'daily') {
  duel = true;
  specials = false; // the old duel never had specials; keeps today's game going
  store.set('blockit.duel', true);
  store.set('blockit.specials', false);
  store.set('blockit.mode', 'classic');
}
let mode = MODES.some(m => m.id === store.get('blockit.mode')) ? store.get('blockit.mode') : 'classic';
if (TEST_BANK) mode = 'jackpot';
const gravity = () => mode === 'gravity';
// Hex: a hexagon board where lines clear 3 ways (rules in hex.js). Specials
// work as in Classic (a bomb blasts the 6 hexes around it).
const hex = () => mode === 'hex' || mode === 'hexgravity';
// Hex Gravity: Hex, where blocks pour down like sand after a clear (hex.js).
const hexGravity = () => mode === 'hexgravity';
// Either kind of Gravity: blocks fall after a clear, and chains score more.
const anyGravity = () => gravity() || hexGravity();
// Quest: levels with goals and a set limit, played on the Classic board.
const quest = () => mode === 'quest';
// Jackpot: Classic with coins on some blocks and a piggy bank (jackpot.js).
const jackpot = () => mode === 'jackpot';
// Quest and Jackpot have no Special blocks or Daily Duel.
const noExtras = id => id === 'quest' || id === 'jackpot';
let soundOn = store.get('blockit.sound', true) !== false;
setSoundOn(soundOn);
let hapticsOn = store.get('blockit.haptics', true) !== false;
setHapticsOn(hapticsOn);
tapHaptics();
// Phones only allow sound after a touch, so wake the audio on the first one.
document.addEventListener('pointerdown', unlock, { capture: true });

// Each mode, with or without special blocks, keeps its own game and best.
// Classic without specials keeps the original 'blockit.best'.
// Each of those also has its own Daily Duel, with its own best.
const daily = () => duel && !noExtras(mode);
const withExtras = () => specials && !noExtras(mode);
const variant = () => (withExtras() ? `${mode}-special` : mode);
const plainBestKey = v => (v === 'classic' ? 'blockit.best' : `blockit.best.${v}`);
const bestKey = () => (daily() ? `blockit.best.${duelId(variant())}` : plainBestKey(variant()));
let bests = store.get(bestKey(), {});
const best = () => bests[player] || 0;

function saveBest() {
  if (score.score > best()) {
    bests[player] = score.score;
    store.set(bestKey(), bests);
    newBest = true;
    // A Duel score goes online when the Duel ends, with its day.
    if (!daily() && !quest() && !TEST_BANK) queueScore({ player, mode: variant(), score: score.score });
  }
}

// ---------- Styles (saved per player) ----------

const STYLES = [
  { id: 'paper', name: 'Paper stickers' },
  { id: 'neon', name: 'Neon arcade' },
  { id: 'neon-sunset', name: 'Neon sunset' },
  { id: 'neon-ice', name: 'Neon ice' },
  { id: 'neon-toxic', name: 'Neon toxic' },
  { id: 'candy', name: 'Candy jelly' },
  { id: 'wood', name: 'Woodshop' },
  { id: 'chalk', name: 'Chalkboard' },
  { id: 'pixel', name: 'Pixel' },
  { id: 'garden', name: 'Garden' },
  { id: 'camo', name: 'Camo' },
  { id: 'cubes', name: 'Cubes' },
  { id: 'softcubes', name: 'Soft cubes' },
  { id: 'jewel', name: 'Jewel' },
  { id: 'neoncubes', name: 'Neon cubes' },
  { id: 'classic', name: 'Classic' },
  // Seasonal styles: a tab of their own in the Style sheet.
  { id: 'spring', name: 'Spring', group: 'seasonal' },
  { id: 'easter', name: 'Easter', group: 'seasonal' },
  { id: 'summer', name: 'Summer', group: 'seasonal' },
  { id: 'july4', name: '4th of July', group: 'seasonal' },
  { id: 'fall', name: 'Fall', group: 'seasonal' },
  { id: 'halloween', name: 'Halloween', group: 'seasonal' },
  { id: 'thanksgiving', name: 'Thanksgiving', group: 'seasonal' },
  { id: 'snowfall', name: 'Winter', group: 'seasonal' },
  { id: 'gift', name: 'Christmas', group: 'seasonal' },
];
const STYLE_GROUPS = [
  { id: 'everyday', name: 'Everyday' },
  { id: 'seasonal', name: '❄️ Seasonal' },
];
const groupOf = s => s.group || 'everyday';
const styles = store.get('blockit.style', {});
const stylesEl = document.getElementById('styles');
const swatchesEl = document.getElementById('swatches');
const styleTabsEl = document.getElementById('styletabs');
let styleTab = 'everyday';

function currentStyle() {
  return STYLES.some(s => s.id === styles[player]) ? styles[player] : STYLES[0].id;
}

function showStyleTab(tab) {
  styleTab = tab;
  for (const b of styleTabsEl.children) b.setAttribute('aria-pressed', String(b.dataset.id === tab));
  for (const b of swatchesEl.children) b.hidden = b.dataset.group !== tab;
}

function applyStyle() {
  const id = currentStyle();
  document.documentElement.dataset.style = id;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]').content = bg;
  for (const b of swatchesEl.children) b.setAttribute('aria-pressed', String(b.dataset.id === id));
}

styleTabsEl.replaceChildren(...STYLE_GROUPS.map(g => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip';
  b.dataset.id = g.id;
  b.textContent = g.name;
  b.addEventListener('click', () => showStyleTab(g.id));
  return b;
}));

swatchesEl.replaceChildren(...STYLES.map(s => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'swatch';
  b.dataset.id = s.id;
  b.dataset.group = groupOf(s);
  const mini = document.createElement('span');
  mini.className = 'mini';
  mini.dataset.style = s.id; // the mini board takes that style's colors
  mini.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
  b.append(mini, s.name);
  b.addEventListener('click', () => {
    styles[player] = s.id;
    store.set('blockit.style', styles);
    applyStyle();
    stylesEl.hidden = true;
  });
  return b;
}));
showStyleTab(styleTab);

document.getElementById('palette').addEventListener('click', () => {
  // Open on the tab that holds the style in use.
  showStyleTab(groupOf(STYLES.find(s => s.id === currentStyle())));
  stylesEl.hidden = false;
});
document.getElementById('styles-close').addEventListener('click', () => { stylesEl.hidden = true; });
stylesEl.addEventListener('click', e => { if (e.target === stylesEl) stylesEl.hidden = true; });

// ---------- Players sheet ----------
// Tap the name at the top right to pick who's playing or add a new name.

const playersEl = document.getElementById('players');
const playerListEl = document.getElementById('playerlist');
const nameForm = document.getElementById('nameform');
const nameInput = document.getElementById('name');
const NAME_MAX = 12;

function choosePlayer(name) {
  player = name;
  store.set('blockit.player', player);
  store.set('blockit.players', players);
  applyStyle();
  newBest = false;
  saveBest();
  drawScore();
  playersEl.hidden = true;
  if (daily() || quest()) switchGame(); // each player has their own Daily Duel game and Quest
}

function drawPlayers() {
  playerListEl.replaceChildren(...players.map(name => {
    const row = document.createElement('div');
    row.className = 'player-row';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mode-btn';
    b.setAttribute('aria-pressed', String(name === player));
    const n = document.createElement('b');
    n.textContent = name;
    const sub = document.createElement('span');
    sub.textContent = `Best ${(bests[name] || 0).toLocaleString()}`;
    b.append(n, sub);
    b.addEventListener('click', () => choosePlayer(name));
    row.append(b);
    // Anyone but the one playing can be taken off the list (their bests stay saved).
    if (name !== player) {
      const x = document.createElement('button');
      x.type = 'button';
      x.className = 'remove-btn';
      x.setAttribute('aria-label', `Remove ${name}`);
      x.textContent = '✕';
      x.addEventListener('click', () => {
        players = players.filter(p => p !== name);
        store.set('blockit.players', players);
        drawPlayers();
      });
      row.append(x);
    }
    return row;
  }));
}

function openPlayers(first = false) {
  document.getElementById('players-title').textContent = first ? 'Enter your name' : "Who's playing?";
  playerListEl.hidden = first;
  document.getElementById('players-close').hidden = first;
  nameInput.value = '';
  nameInput.placeholder = first ? 'Your name' : 'New player name';
  document.getElementById('name-go').textContent = first ? 'Play' : 'Add';
  drawPlayers();
  playersEl.hidden = false;
  if (first) nameInput.focus();
}

nameForm.addEventListener('submit', e => {
  e.preventDefault();
  const name = nameInput.value.trim().replace(/\s+/g, ' ').slice(0, NAME_MAX);
  if (!name) { nameInput.focus(); return; }
  const same = players.find(p => p.toLowerCase() === name.toLowerCase());
  if (!same) players.push(name);
  nameInput.blur();
  choosePlayer(same || name);
});

document.getElementById('player').addEventListener('click', () => {
  if (busy || drag) return;
  openPlayers();
});
document.getElementById('players-close').addEventListener('click', () => { playersEl.hidden = true; });
playersEl.addEventListener('click', e => {
  if (e.target === playersEl && !document.getElementById('players-close').hidden) playersEl.hidden = true;
});

// ---------- Board shape ----------
// Square modes use logic.js; Hex uses hex.js. The app works in board rows and
// columns either way: for Hex, row = r + HEX_RADIUS and col = q + HEX_RADIUS,
// which is how hex.js stores its board, and a hex piece's cells are [q, r].

const HR = HEX_RADIUS;
const HEX_H = 2 / Math.sqrt(3); // a hex cell's height, in cell widths
const HEX_ROW = Math.sqrt(3) / 2; // distance between hex rows, in cell widths
const side = () => (hex() ? HR * 2 + 1 : SIZE);
const G = {
  empty: () => (hex() ? emptyHexBoard() : emptyBoard()),
  canPlace: (b, p, row, col) => (hex() ? canPlaceHex(b, p, col - HR, row - HR) : canPlace(b, p, row, col)),
  place: (b, p, row, col, color) => (hex() ? placeHex(b, p, col - HR, row - HR, color) : place(b, p, row, col, color)),
  fullLines: b => (hex() ? hexFullLines(b) : fullLines(b)),
  count: lines => (hex() ? hexLineCount(lines) : lines.rows.length + lines.cols.length),
  fits: (b, p) => (hex() ? fitsAnywhereHex(b, p) : fitsAnywhere(b, p)),
  over: (b, t) => (hex() ? isHexGameOver(b, t) : isGameOver(b, t)),
  preview: (b, p, row, col) => (hex() ? previewHexLines(b, p, col - HR, row - HR) : previewLines(b, p, row, col)),
  // How a turn plays out, for the fair-deal search (with falls in Gravity).
  move: () => (hex() ? (hexGravity() ? hexGravityMove : hexMove) : (gravity() ? gravityMove : playMove)),
  deal: b => (hex() ? dealHexTray(Math.random, b, G.move()) : dealTray(Math.random, b, G.move())),
  trick: b => (hex() ? dealHexTrickTray(Math.random, b, G.move()) : dealTrickTray(Math.random, b, undefined, G.move())),
  score: (st, n, lines, wiped) => (hex() ? scoreHexPlacement(st, n, lines, wiped) : scorePlacement(st, n, lines, wiped)),
  // Board [row, col] of each cell of a piece placed at (row, col).
  spots: (p, row, col) => p.cells.map(([a, b]) => (hex() ? [row + b, col + a] : [row + a, col + b])),
  // Board [row, col] of every cell in these lines.
  lineSpots(lines) {
    if (hex()) return hexClearedCells(lines).map(([q, r]) => [r + HR, q + HR]);
    const out = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (lines.rows.includes(r) || lines.cols.includes(c)) out.push([r, c]);
    return out;
  },
};


// A hex cell's top-left, in cell widths, from its [q, r] (rows shift half a cell).
const hexXY = (q, r) => [q + r / 2, r * HEX_ROW];

// ---------- Drawing ----------

let cells = [];
let shape = ''; // 'square' or 'hex': which board the cells were built for

// (Re)build the board's cells when the shape changes.
function buildCells() {
  const want = hex() ? 'hex' : 'square';
  if (want === shape) return;
  shape = want;
  boardEl.classList.toggle('hex', hex());
  cells = [];
  const n = side();
  for (let i = 0; i < n * n; i++) {
    const el = document.createElement('div');
    el.className = 'cell';
    if (hex()) {
      const q = (i % n) - HR, r = Math.floor(i / n) - HR;
      if (Math.abs(q + r) > HR) el.classList.add('off');
      const [x, y] = hexXY(q + HR, r + HR);
      el.style.setProperty('--hx', x - HR / 2);
      el.style.setProperty('--hy', y);
    }
    cells.push(el);
  }
  boardEl.replaceChildren(...cells);
}

function drawBoard() {
  buildCells();
  board.forEach((line, r) => line.forEach((v, c) => {
    const el = cells[r * side() + c];
    if (v === null) el.removeAttribute('data-c'); else el.dataset.c = colorOf(v);
    const kind = specialOf(v);
    if (kind) el.dataset.s = kind; else el.removeAttribute('data-s');
  }));
}

function pieceEl(piece) {
  const el = document.createElement('div');
  el.className = 'piece';
  // Hex pieces are laid out by position; --pw/--ph are their size in cell widths.
  const isHex = hex();
  const xy = isHex ? piece.cells.map(([q, r]) => hexXY(q, r)) : [];
  const minX = isHex ? Math.min(...xy.map(([x]) => x)) : 0;
  if (isHex) {
    el.classList.add('hex');
    el.style.setProperty('--pw', Math.max(...xy.map(([x]) => x)) - minX + 1);
    el.style.setProperty('--ph', Math.max(...xy.map(([, y]) => y)) + HEX_H);
  }
  piece.cells.forEach(([r, c], i) => {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.c = piece.color;
    if (piece.special && piece.special.i === i) cell.dataset.s = piece.special.s;
    if (isHex) {
      cell.style.setProperty('--hx', xy[i][0] - minX);
      cell.style.setProperty('--hy', xy[i][1]);
    } else {
      cell.style.setProperty('--r', r + 1);
      cell.style.setProperty('--col', c + 1);
    }
    el.appendChild(cell);
  });
  return el;
}

function drawTray() {
  trayEl.replaceChildren(...tray.map((piece, i) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.dataset.i = i;
    if (piece) {
      slot.appendChild(pieceEl(piece));
      if (!G.fits(board, piece)) slot.classList.add('nofit');
    }
    return slot;
  }));
}

function drawScore() {
  scoreEl.textContent = score.score.toLocaleString();
  streakEl.hidden = score.streak < 2;
  streakEl.textContent = `x${score.streak}`;
  whoEl.textContent = player;
  bestEl.textContent = best().toLocaleString();
  bestLabelEl.firstChild.textContent = quest() ? '★ ' : 'Best ';
  if (quest()) bestEl.textContent = String(totalStars());
  modeNameEl.textContent = quest() ? `Quest ${qs ? qs.id : ''}` : daily()
    ? duelName(variant())
    : `${MODES.find(m => m.id === mode).name}${withExtras() ? ' 💣' : ''}`;
}

function draw() {
  drawBoard();
  drawTray();
  drawScore();
  drawGoals();
  drawBank(bank, jackpot());
}

// Floating "+points" at the middle of the placed piece, which is where the clear happened.
function showPop(piece, row, col, result) {
  const n = piece.cells.length;
  let top, left;
  if (hex()) {
    // Middle of the piece's cells on the board, as a share of the board's size.
    const els = G.spots(piece, row, col).map(([r, c]) => cells[r * side() + c]);
    top = els.reduce((a, e) => a + e.offsetTop + e.offsetHeight / 2, 0) / n / boardEl.offsetHeight;
    left = els.reduce((a, e) => a + e.offsetLeft + e.offsetWidth / 2, 0) / n / boardEl.offsetWidth;
  } else {
    top = (row + piece.cells.reduce((a, [y]) => a + y, 0) / n + 0.5) / SIZE;
    left = (col + piece.cells.reduce((a, [, x]) => a + x, 0) / n + 0.5) / SIZE;
  }
  const el = document.createElement('div');
  el.className = 'pop';
  el.style.top = `${Math.min(Math.max(top, 0.12), 0.88) * 100}%`;
  el.style.left = `${Math.min(Math.max(left, 0.2), 0.8) * 100}%`;
  el.textContent = `+${result.gained.toLocaleString()}`;
  const notes = [];
  if (result.lines > 1) notes.push(`${result.lines} lines`);
  if (result.chain) notes.push(`chain x${result.chain}`);
  else if (result.streak > 1) notes.push(`streak x${result.streak}`);
  if (result.bonus) notes.push('board clear!');
  if (result.specialNotes) notes.push(...result.specialNotes);
  if (result.specialNotes?.includes('boom!')) el.classList.add('boom');
  if (notes.length) {
    const small = document.createElement('small');
    small.textContent = notes.join(' · ');
    el.appendChild(small);
  }
  boardEl.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

// "Solved!" when every piece of a trick set got placed. Shown near the top,
// clear of the last move's points.
function showSolved() {
  const el = document.createElement('div');
  el.className = 'pop solved';
  el.style.top = '18%';
  el.style.left = '50%';
  el.textContent = 'Solved!';
  const small = document.createElement('small');
  small.textContent = `tricky set +${TRICK_BONUS}`;
  el.appendChild(small);
  boardEl.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

// Gravity also deals anchor and flip blocks.
const withSpecials = t => (gravity()
  ? addSpecials(t, Math.random, GRAVITY_SPECIAL_CHANCE, GRAVITY_KINDS)
  : addSpecials(t, Math.random, SPECIAL_CHANCE, SPECIAL_KINDS));

// Every set can be placed whole (see dealFairTray). About 1 set in
// TRICK_CHANCE is a trick set when the board allows one, in every mode:
// a piece doesn't fit until one or two others clear a line in the right spot.
function dealNext() {
  if (daily()) {
    setNo++;
    trickSet = false;
    return hex() ? dailyHexTray(day, setNo, board, specials, mode) : dailyTray(day, setNo, board, variant());
  }
  if (jackpot()) { trickSet = false; return addCoins(G.deal(board)); }
  // Specials change how clears work (stones only crack), so no trick sets.
  if (specials) { trickSet = false; return withSpecials(G.deal(board)); }
  const trick = Math.random() < TRICK_CHANCE ? G.trick(board) : null;
  trickSet = !!trick;
  return trick || G.deal(board);
}

// ---------- Dragging ----------

let drag = null; // { index, piece, pointerId, slot, sx, sy }

// Where the piece is, from the finger: it moves GAIN times as far as the finger
// has moved since pick up.
function dragPoint(x, y) {
  return { x: drag.sx + (x - drag.sx) * GAIN, y: drag.sy + (y - drag.sy) * GAIN };
}

function cellPitch() {
  const r = boardEl.getBoundingClientRect();
  const pad = parseFloat(getComputedStyle(boardEl).paddingLeft);
  return { left: r.left + pad, top: r.top + pad, size: (r.width - pad * 2) / side() };
}

// Where the piece's top-left cell is over the board, in rows/cols, not rounded.
function targetCell(x, y) {
  const { left, top, size } = cellPitch();
  const w = dragEl.offsetWidth, h = dragEl.offsetHeight;
  const px = x - w / 2, py = y - h - LIFT;
  if (hex()) return hexTarget(px, py, left, top, size);
  return { fy: (py - top) / size, fx: (px - left) / size };
}

// Hex: where the piece's [0, 0] cell sits, in board rows/cols (row = r + HR,
// col = q + HR), not rounded.
function hexTarget(px, py, left, top, size) {
  const minX = Math.min(...drag.piece.cells.map(([q, r]) => hexXY(q, r)[0]));
  // Top-left of the piece's [0, 0] cell, in cell widths from the board's corner.
  const x = (px - left) / size - minX, y = (py - top) / size;
  // Undo buildCells' layout: y = (r + HR) * HEX_ROW, x = (q + HR) + (r + HR) / 2 - HR / 2.
  const fr = y / HEX_ROW - HR;
  const fq = x + HR / 2 - (fr + HR) / 2 - HR;
  return { fy: fr + HR, fx: fq + HR };
}

// On screen distance, in cell widths, for a shift of dr rows and dc cols.
// Hex rows are offset half a cell and are closer together.
const hexGap = (dr, dc) => Math.hypot(dc + dr / 2, dr * HEX_ROW);

// The spot the piece would land in: the nearest one it fits, within a cell.
function dropSpot(x, y) {
  const { fy, fx } = targetCell(x, y);
  const fits = (row, col) => G.canPlace(board, drag.piece, row, col);
  return nearestSpot(fy, fx, fits, hex() ? hexGap : Math.hypot);
}

function moveDrag(fx, fy) {
  const { x, y } = dragPoint(fx, fy);
  const w = dragEl.offsetWidth, h = dragEl.offsetHeight;
  dragEl.style.transform = `translate(${x - w / 2}px, ${y - h - LIFT}px)`;
  // Remember it, so the drop lands exactly where the ghost shows: a finger
  // shifts a little as it lifts, which used to move the drop a cell.
  drag.spot = dropSpot(x, y);
  if (drag.spot) showGhost(drag.piece, drag.spot.row, drag.spot.col);
  else clearGhost();
}

// ---------- Ghost preview ----------
// Where the piece would land, and the rows/columns that would clear (glow).

let ghostKey = '';

function clearGhost() {
  ghostKey = '';
  for (const el of cells) el.classList.remove('ghost', 'glow');
}

function showGhost(piece, row, col) {
  const key = `${row},${col}`;
  if (key === ghostKey) return;
  clearGhost();
  const lines = G.preview(board, piece, row, col);
  if (!lines) return;
  ghostKey = key;
  haptic.snap();
  boardEl.style.setProperty('--g', `var(--c${piece.color})`);
  for (const [r, c] of G.spots(piece, row, col)) cells[r * side() + c].classList.add('ghost');
  for (const [r, c] of G.lineSpots(lines)) cells[r * side() + c].classList.add('glow');
}

trayEl.addEventListener('pointerdown', e => {
  const slot = e.target.closest('.slot');
  if (!slot || busy || drag) return;
  const index = Number(slot.dataset.i);
  const piece = tray[index];
  if (!piece) return;
  e.preventDefault();
  slot.setPointerCapture(e.pointerId);
  drag = { index, piece, pointerId: e.pointerId, slot, sx: e.clientX, sy: e.clientY };
  dragEl.replaceChildren(pieceEl(piece));
  dragEl.hidden = false;
  slot.classList.add('lifted');
  haptic.pick();
  moveDrag(e.clientX, e.clientY);
});

trayEl.addEventListener('pointermove', e => {
  if (drag && e.pointerId === drag.pointerId) moveDrag(e.clientX, e.clientY);
});

function endDrag(e, drop) {
  if (!drag || e.pointerId !== drag.pointerId) return;
  const { index, piece, slot, spot } = drag;
  drag = null;
  clearGhost();
  dragEl.hidden = true;
  slot.classList.remove('lifted');
  if (drop && spot && G.canPlace(board, piece, spot.row, spot.col)) placePiece(index, piece, spot.row, spot.col);
}

// Let go of the piece without placing it (time ran out in a Block Frenzy).
function stopDrag() {
  if (!drag) return;
  drag.slot.classList.remove('lifted');
  drag = null;
  clearGhost();
  dragEl.hidden = true;
}

trayEl.addEventListener('pointerup', e => endDrag(e, true));
trayEl.addEventListener('pointercancel', e => endDrag(e, false));

// ---------- Turn ----------

function placePiece(index, piece, row, col) {
  if (frenzy) { frenzy.place(index, piece, row, col); return; }
  if (quest()) turnStart = { gems: countSpecial(board, 'gem'), stones: stonesOn(board) };
  board = G.place(board, piece, row, col, piece.color);
  tray[index] = null;
  const lines = G.fullLines(board);
  drawBoard();
  seamGlow(piece, row, col);
  landFx(piece, row, col, G.count(lines) > 0);
  fuseFx(piece, row, col);
  sfx.place();
  haptic.place();
  const flip = gravity() && piece.special?.s === 'flip';
  if (G.count(lines)) {
    busy = true;
    resolveClears(piece, row, col, lines, pieceCenter(piece, row, col)).then(() => { busy = false; afterTurn(); });
  } else if (flip) {
    // A flip works the moment it lands: its column falls up right away,
    // which can fill lines and start a chain.
    busy = true;
    (async () => {
      await wait(80);
      await drop([col + piece.cells[piece.special.i][1]]);
      const after = fullLines(board);
      if (after.rows.length || after.cols.length) await resolveClears(piece, row, col, after);
      else { score = scorePlacement(score, piece.cells.length, after); saveBest(); }
      busy = false;
      afterTurn();
    })();
  } else {
    score = G.score(score, piece.cells.length, lines);
    saveBest();
    afterTurn();
  }
}

// A placed piece's seams light up: every block's edge glows in the piece's
// color with a bright core, then fades. Drawn as one SVG over the board so it
// looks the same in every style and on square or hex cells.
const SVG_NS = 'http://www.w3.org/2000/svg';
const SEAM_MS = 750;
function seamGlow(piece, row, col) {
  boardEl.querySelectorAll('.seams').forEach(el => el.remove());
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.classList.add('seams');
  svg.setAttribute('width', boardEl.offsetWidth);
  svg.setAttribute('height', boardEl.offsetHeight);
  svg.style.setProperty('--sg', `var(--c${piece.color})`);
  let d = '';
  for (const [r, c] of G.spots(piece, row, col)) {
    const el = cells[r * side() + c];
    const x = el.offsetLeft, y = el.offsetTop, w = el.offsetWidth, h = el.offsetHeight;
    if (hex()) {
      d += `M${x + w / 2},${y}L${x + w},${y + h / 4}L${x + w},${y + h * 3 / 4}L${x + w / 2},${y + h}L${x},${y + h * 3 / 4}L${x},${y + h / 4}Z`;
    } else {
      const i = 2, k = 4; // the visible square: 2px in, 4px corners
      const l = x + i, t = y + i, rr = x + w - i, b = y + h - i;
      d += `M${l + k},${t}H${rr - k}Q${rr},${t} ${rr},${t + k}V${b - k}Q${rr},${b} ${rr - k},${b}H${l + k}Q${l},${b} ${l},${b - k}V${t + k}Q${l},${t} ${l + k},${t}Z`;
    }
  }
  for (const cls of ['halo', 'core']) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    path.setAttribute('class', cls);
    svg.appendChild(path);
  }
  boardEl.appendChild(svg);
  setTimeout(() => svg.remove(), SEAM_MS);
}

// A placed piece lands with a bit of pizzazz: its blocks drop in a touch big
// and squash into place one after another, sparkles of its color fly off its
// outer edges, and (when nothing clears) the board gives a small thud. About
// 300ms, so play never waits. Plays even with reduced motion on, like finales.
const LAND_MS = 320;
function landFx(piece, row, col, clearing) {
  const spots = G.spots(piece, row, col);
  const pts = spots.map(([r, c]) => cellCenter(r, c));
  const o = { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length };
  const far = Math.max(...pts.map(p => Math.hypot(p.x - o.x, p.y - o.y)), 1);
  spots.forEach(([r, c], i) => {
    const el = cells[r * side() + c];
    el.classList.remove('land');
    void el.offsetWidth;
    el.style.setProperty('--ld', `${Math.round(Math.hypot(pts[i].x - o.x, pts[i].y - o.y) / far * 50)}ms`);
    el.classList.add('land');
    setTimeout(() => el.classList.remove('land'), LAND_MS + 60);
  });
  boardEl.querySelectorAll('.landfx').forEach(el => el.remove());
  const fx = document.createElement('div');
  fx.className = 'landfx';
  fx.style.color = getComputedStyle(cells[spots[0][0] * side() + spots[0][1]]).getPropertyValue('--k').trim() || '#fff';
  const size = cellSize();
  const per = spots.length > 4 ? 1 : 2;
  pts.forEach(p => {
    const dx = p.x - o.x, dy = p.y - o.y, len = Math.hypot(dx, dy);
    for (let k = 0; k < per; k++) {
      const a = (len < 2 ? Math.random() * Math.PI * 2 : Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.6);
      const d = size * (0.45 + Math.random() * 0.5);
      const bit = document.createElement('i');
      bit.style.left = `${p.x + Math.cos(a) * size * 0.35}px`;
      bit.style.top = `${p.y + Math.sin(a) * size * 0.35}px`;
      bit.style.setProperty('--s', `${size * (0.1 + Math.random() * 0.08)}px`);
      bit.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      bit.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      fx.append(bit);
    }
  });
  boardEl.appendChild(fx);
  setTimeout(() => fx.remove(), LAND_MS + 100);
  if (clearing) return; // the clear gives the board its own knock
  boardEl.classList.remove('thud');
  void boardEl.offsetWidth;
  boardEl.classList.add('thud');
  setTimeout(() => boardEl.classList.remove('thud'), 200);
}

// A sparking fuse runs once around the placed piece's outline: a white-hot
// head throws golden sparks and leaves a glowing trail in the piece's color,
// which fades once the fuse is round. Decoration only: play never waits.
const FUSE_MS = 384; // 25% faster than the first 480ms, per Jason
function fuseFx(piece, row, col) {
  boardEl.querySelectorAll('.fuse, .fusefx').forEach(el => el.remove());
  const loops = pieceOutline(G.spots(piece, row, col));
  if (!loops.length) return;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.classList.add('fuse');
  svg.setAttribute('width', boardEl.offsetWidth);
  svg.setAttribute('height', boardEl.offsetHeight);
  svg.style.setProperty('--sg', `var(--c${piece.color})`);
  const fx = document.createElement('div');
  fx.className = 'fusefx';
  const runs = loops.map(pts => {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', `M${pts.map(p => `${p.x},${p.y}`).join('L')}Z`);
    path.setAttribute('class', 'trail');
    const core = path.cloneNode();
    core.setAttribute('class', 'core');
    svg.append(path, core);
    const head = document.createElement('b');
    fx.append(head);
    return { path, core, head, len: path.getTotalLength() };
  });
  runs.forEach(r => [r.path, r.core].forEach(el => { el.style.strokeDasharray = `${r.len} ${r.len}`; el.style.strokeDashoffset = r.len; }));
  boardEl.append(svg, fx);
  const size = cellSize();
  const t0 = performance.now();
  let last = t0;
  const step = now => {
    if (!svg.isConnected) { fx.remove(); return; }
    const t = Math.min(1, (now - t0) / FUSE_MS);
    const e = 1 - (1 - t) * (1 - t) * 0.35 - 0.65 * (1 - t); // quick start, steady run
    for (const r of runs) {
      const at = r.path.getPointAtLength(r.len * e);
      r.path.style.strokeDashoffset = r.core.style.strokeDashoffset = r.len * (1 - e);
      r.head.style.transform = `translate(${at.x}px, ${at.y}px)`;
      const n = Math.max(1, Math.round((now - last) / 9));
      for (let k = 0; k < n && t < 1; k++) {
        const a = Math.random() * Math.PI * 2;
        const d = size * (0.2 + Math.random() * 0.45);
        const bit = document.createElement('i');
        bit.style.left = `${at.x}px`;
        bit.style.top = `${at.y}px`;
        bit.style.setProperty('--dx', `${Math.cos(a) * d}px`);
        bit.style.setProperty('--dy', `${Math.sin(a) * d + size * 0.15}px`);
        if (Math.random() < 0.4) bit.className = 'k';
        fx.append(bit);
        setTimeout(() => bit.remove(), 300);
      }
    }
    last = now;
    if (t < 1) requestAnimationFrame(step);
    else {
      svg.classList.add('done');
      fx.classList.add('done');
      setTimeout(() => { svg.remove(); fx.remove(); }, 420);
    }
  };
  requestAnimationFrame(step);
}

// The outside edge of a group of board cells, as closed loops of points (px).
// Edges two cells share are inside the piece and dropped; the rest are joined
// end to end. Works for square and hex cells.
function pieceOutline(spots) {
  const verts = [];
  const vid = (x, y) => {
    let i = verts.findIndex(v => Math.abs(v.x - x) < 2.5 && Math.abs(v.y - y) < 2.5);
    if (i < 0) { verts.push({ x, y }); i = verts.length - 1; }
    return i;
  };
  const edges = new Map();
  for (const [r, c] of spots) {
    const el = cells[r * side() + c];
    const x = el.offsetLeft, y = el.offsetTop, w = el.offsetWidth, h = el.offsetHeight;
    const poly = hex()
      ? [[x + w / 2, y], [x + w, y + h / 4], [x + w, y + h * 3 / 4], [x + w / 2, y + h], [x, y + h * 3 / 4], [x, y + h / 4]]
      : [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const ids = poly.map(([px, py]) => vid(px, py));
    ids.forEach((a, i) => {
      const b = ids[(i + 1) % ids.length];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      if (edges.has(key)) edges.delete(key); else edges.set(key, [a, b]);
    });
  }
  const next = new Map();
  for (const [a, b] of edges.values()) { if (!next.has(a)) next.set(a, b); }
  const loops = [];
  const used = new Set();
  // Start each loop at its top-left corner, so the fuse lights where the eye starts.
  const starts = [...next.keys()].sort((a, b) => (verts[a].y - verts[b].y) || (verts[a].x - verts[b].x));
  for (const s of starts) {
    if (used.has(s)) continue;
    const loop = [];
    let v = s;
    while (v !== undefined && !used.has(v)) { used.add(v); loop.push(verts[v]); v = next.get(v); }
    if (loop.length > 2) loops.push(loop);
  }
  return loops;
}

// Middle of a placed piece on the board, in px: where its clear ripples from.
function pieceCenter(piece, row, col) {
  const pts = G.spots(piece, row, col).map(([r, c]) => cellCenter(r, c));
  return { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length };
}

// Flash the full lines (and any bomb blasts), then empty them. Stones only
// crack. Line blocks pop one after another in a wave from `from` (the piece
// that filled them), each bursting into shards of its own color. Returns what
// the specials did, for scoring.
async function clearWithFlash(lines, from = null) {
  const res = hex() ? resolveHexClear(board, lines) : resolveClear(board, lines);
  const lineSet = new Set(G.lineSpots(lines).map(([r, c]) => `${r},${c}`));
  const inLine = (r, c) => lineSet.has(`${r},${c}`);
  const popping = [];
  for (const key of res.hit) {
    const [r, c] = key.split(',').map(Number);
    const el = cells[r * side() + c];
    if (specialOf(board[r][c]) === 'stone') el.classList.add('cracking');
    else if (res.bombs.length && !inLine(r, c)) {
      if (board[r][c] !== null) el.classList.add('blasting');
    } else popping.push([r, c, el]);
  }
  const n = G.count(lines);
  pickFx(false);
  const waveMs = clearFx(popping, from, lines);
  if (res.bombs.length) { explode(res); sfx.boom(); haptic.boom(); }
  else { sfx.clear(n); haptic.clear(n); }
  if (n > 1) cheerLines(n);
  await wait(Math.max(res.bombs.length ? BLAST_MS : 0, waveMs + CLEAR_MS));
  clearTimeout(waveTimer);
  cells.forEach(el => el.classList.remove('clearing', 'cracking', 'blasting', 'cracked', 'shattered'));
  board = res.board;
  drawBoard();
  return res;
}

// ---------- Line clears ----------
// Three effects, picked at random each game and swapped for a new one every
// FX_STEP points: Ripple (blocks pop in a wave from the piece and throw chips),
// Laser (a beam sweeps each line and blocks burst as it passes) and Shatter
// (the lines crack, then break into pieces that tumble off the board).

const FX = ['ripple', 'laser', 'shatter'];
const FX_NAMES = { ripple: 'Ripple', laser: 'Laser', shatter: 'Shatter' };
const FX_STEP = 1000;
const CRACK_MS = 110; // Shatter: how long the cracks show before the blocks break
let fxName = FX[Math.floor(Math.random() * FX.length)];
let fxLevel = 0;
let waveTimer = 0;

// For trying one effect: add ?fx=laser (or ripple, shatter) to the address.
const FX_PIN = FX.find(f => new URLSearchParams(location.search).get('fx') === f);

// A new game gets a random effect; each FX_STEP points swaps to a different one.
function pickFx(fresh) {
  if (FX_PIN) { fxName = FX_PIN; return; }
  const level = Math.floor((score?.score || 0) / FX_STEP);
  if (fresh) { fxLevel = level; fxName = FX[Math.floor(Math.random() * FX.length)]; return; }
  if (level <= fxLevel) return;
  fxLevel = level;
  const others = FX.filter(f => f !== fxName);
  fxName = others[Math.floor(Math.random() * others.length)];
  announceFx();
}

function announceFx() {
  const el = document.createElement('div');
  el.className = 'fxnote';
  el.textContent = `New effect: ${FX_NAMES[fxName]}!`;
  boardEl.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}

// Each line's cells (board [row, col]), for the laser beams.
function lineGroups(lines) {
  if (hex()) {
    const out = [];
    for (const axis of ['q', 'r', 's']) for (const i of lines[axis]) {
      const one = { q: [], r: [], s: [] };
      one[axis] = [i];
      out.push(hexClearedCells(one).map(([q, r]) => [r + HR, q + HR]));
    }
    return out;
  }
  const all = [...Array(SIZE).keys()];
  return [...lines.rows.map(r => all.map(c => [r, c])), ...lines.cols.map(c => all.map(r => [r, c]))];
}

// Runs this game's effect on the cells being cleared. Returns how long it
// takes before the board can be emptied, in ms (not counting the pop itself).
function clearFx(popping, from, lines) {
  if (!popping.length) return 0;
  const pts = popping.map(([r, c]) => cellCenter(r, c));
  const o = from || { x: pts.reduce((a, p) => a + p.x, 0) / pts.length, y: pts.reduce((a, p) => a + p.y, 0) / pts.length };
  const fx = document.createElement('div');
  fx.className = 'shards';
  boardEl.appendChild(fx);
  setTimeout(() => fx.remove(), 1200);
  bump();
  const still = calm();
  const color = el => getComputedStyle(el).getPropertyValue('--k').trim();
  if (still) { popping.forEach(([, , el]) => el.classList.add('clearing')); return 0; }

  if (fxName === 'shatter') {
    popping.forEach(([, , el]) => el.classList.add('cracked'));
    waveTimer = setTimeout(() => popping.forEach(([, , el], i) => {
      el.classList.add('shattered');
      breakAt(fx, pts[i], color(el), (pts[i].x - o.x));
    }), CRACK_MS);
    return CRACK_MS;
  }

  // When each block goes: Ripple by distance from the piece, Laser by how far
  // along its beam it is (a block on two lines goes at the first beam).
  const size = cellSize();
  const due = new Array(popping.length).fill(Infinity);
  if (fxName === 'laser') {
    const idx = new Map(popping.map(([r, c], i) => [`${r},${c}`, i]));
    lineGroups(lines).forEach((group, g) => {
      const ends = beamEnds(group);
      const len = Math.hypot(ends.b.x - ends.a.x, ends.b.y - ends.a.y) || 1;
      beam(fx, ends.a, ends.b, g * 40);
      for (const [r, c] of group) {
        const i = idx.get(`${r},${c}`);
        if (i === undefined) continue;
        const along = Math.hypot(pts[i].x - ends.a.x, pts[i].y - ends.a.y) / len;
        due[i] = Math.min(due[i], g * 40 + Math.round(along * WAVE_MS / 10) * 10);
      }
    });
    popping.forEach((_, i) => { if (due[i] === Infinity) due[i] = 0; });
  } else {
    const dist = pts.map(p => Math.hypot(p.x - o.x, p.y - o.y));
    const far = Math.max(...dist, 1);
    dist.forEach((d, i) => { due[i] = Math.round((d / far) * WAVE_MS / 10) * 10; });
    ringAt(fx, o, size);
  }
  const go = i => {
    const el = popping[i][2];
    el.classList.add('clearing');
    if (fxName === 'laser') sparksAt(fx, pts[i], size, color(el));
    else shardsAt(fx, pts[i], o, color(el));
  };
  const order = due.map((ms, i) => [ms, i]).sort((a, b) => a[0] - b[0]);
  const t0 = performance.now();
  const tick = () => {
    while (order.length && performance.now() - t0 >= order[0][0] - 8) go(order.shift()[1]);
    if (order.length) waveTimer = setTimeout(tick, 10);
  };
  tick();
  return Math.max(...due);
}

// A cell's width in px. In Hex the corner cells are hidden (0 wide), so use a shown one.
const cellSize = () => (cells.find(el => el.offsetWidth) || cells[0]).offsetWidth;

// Every clear gives the board a small knock.
function bump() {
  if (calm()) return;
  boardEl.classList.remove('bump');
  void boardEl.offsetWidth;
  boardEl.classList.add('bump');
  setTimeout(() => boardEl.classList.remove('bump'), 220);
}

// The two cells of a line farthest apart: where its beam starts and ends.
function beamEnds(group) {
  const p = group.map(([r, c]) => cellCenter(r, c));
  let best = [p[0], p[0]], d = -1;
  for (const a of p) for (const b of p) {
    const e = Math.hypot(b.x - a.x, b.y - a.y);
    if (e > d) { d = e; best = [a, b]; }
  }
  // Sweep left to right (or top to bottom), so beams feel the same each time.
  const [a, b] = best;
  return (a.x < b.x - 1 || (Math.abs(a.x - b.x) <= 1 && a.y < b.y)) ? { a, b } : { a: b, b: a };
}

function beam(fx, a, b, delay) {
  const size = cellSize();
  const el = document.createElement('b');
  el.className = 'beam';
  const len = Math.hypot(b.x - a.x, b.y - a.y) + size;
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  el.style.left = `${a.x - Math.cos(ang) * size / 2}px`;
  el.style.top = `${a.y - Math.sin(ang) * size / 2}px`;
  el.style.width = `${len}px`;
  el.style.setProperty('--s', `${size}px`);
  el.style.transform = `rotate(${ang}rad)`;
  el.style.animationDelay = `${delay}ms`;
  fx.append(el);
}

// Ripple: a ring of light spreads from the piece.
function ringAt(fx, o, size) {
  const el = document.createElement('b');
  el.className = 'wave';
  el.style.left = `${o.x}px`;
  el.style.top = `${o.y}px`;
  el.style.setProperty('--s', `${size}px`);
  fx.append(el);
}

// Laser: bright sparks spray off each block as the beam hits it.
function sparksAt(fx, at, size, color) {
  for (let k = 0; k < 4; k++) {
    const a = Math.random() * Math.PI * 2;
    const d = size * (0.6 + Math.random() * 1.1);
    const bit = document.createElement('i');
    bit.className = 'spk';
    bit.style.left = `${at.x}px`;
    bit.style.top = `${at.y}px`;
    bit.style.setProperty('--s', `${size * 0.16}px`);
    bit.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    bit.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    bit.style.setProperty('--rot', '0deg');
    if (color) bit.style.color = color;
    fx.append(bit);
  }
}

// Shatter: the block breaks into 4 pieces that tumble down and off the board.
function breakAt(fx, at, color, side) {
  const size = cellSize();
  const h = size / 2;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sy]) => {
    const bit = document.createElement('i');
    bit.className = 'chunk';
    bit.style.left = `${at.x + (sx * h) / 2}px`;
    bit.style.top = `${at.y + (sy * h) / 2}px`;
    bit.style.setProperty('--s', `${h - 1}px`);
    bit.style.setProperty('--dx', `${(sx * 0.5 + Math.sign(side) * 0.3 + (Math.random() - 0.5) * 0.6) * size}px`);
    bit.style.setProperty('--dy', `${(sy * 0.2 - 0.9 - Math.random() * 0.5) * size}px`);
    bit.style.setProperty('--fall', `${size * (3 + Math.random() * 2)}px`);
    bit.style.setProperty('--rot', `${(sx * 120 + (Math.random() - 0.5) * 240)}deg`);
    if (color) { bit.style.background = color; bit.style.color = color; }
    fx.append(bit);
  });
}

// Ripple: 5 chips fly out of a block, away from where the wave started, and drop.
function shardsAt(fx, at, o, color) {
  const size = cellSize();
  const ux = at.x - o.x, uy = at.y - o.y, len = Math.hypot(ux, uy) || 1;
  for (let k = 0; k < 5; k++) {
    const a = Math.atan2(uy / len, ux / len) + (Math.random() - 0.5) * 2.4 + (len < 2 ? Math.random() * 6.3 : 0);
    const d = size * (0.9 + Math.random() * 1.3);
    const bit = document.createElement('i');
    bit.style.left = `${at.x + (Math.random() - 0.5) * size * 0.5}px`;
    bit.style.top = `${at.y + (Math.random() - 0.5) * size * 0.5}px`;
    bit.style.setProperty('--s', `${size * (0.24 + Math.random() * 0.2)}px`);
    bit.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    bit.style.setProperty('--dy', `${Math.sin(a) * d - size * 0.6}px`);
    bit.style.setProperty('--rot', `${(Math.random() - 0.5) * 600}deg`);
    if (color) { bit.style.background = color; bit.style.color = color; }
    fx.append(bit);
  }
}

// Two or more lines at once: the board jolts, flashes, and a word bursts out.
const LINE_WORDS = ['', '', 'Double!', 'Triple!', 'Mega!', 'Insane!'];
function cheerLines(n) {
  const word = document.createElement('div');
  word.className = `cheer x${Math.min(n, 5)}`;
  word.textContent = LINE_WORDS[Math.min(n, 5)];
  boardEl.appendChild(word);
  word.addEventListener('animationend', () => word.remove());
  if (calm()) return;
  const flash = document.createElement('div');
  flash.className = 'board-flash';
  boardEl.appendChild(flash);
  flash.addEventListener('animationend', () => flash.remove());
  boardEl.classList.remove('jolt', 'bump');
  void boardEl.offsetWidth;
  boardEl.classList.add('jolt');
  setTimeout(() => boardEl.classList.remove('jolt'), 320);
}

// ---------- Explosions ----------
// Each bomb: a flash, a shock ring, sparks, and the blocks it destroys flying
// outward as debris. The board shakes and Android phones buzz.

function cellCenter(r, c) {
  const el = cells[r * side() + c];
  return { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2, size: el.offsetWidth };
}

function explode(res) {
  boardEl.classList.remove('shake');
  void boardEl.offsetWidth; // restart the shake if it was already running
  boardEl.classList.add('shake');
  setTimeout(() => boardEl.classList.remove('shake'), 450);
  res.bombs.forEach(([br, bc], n) => setTimeout(() => blastAt(br, bc, res), n * 110));
}

function blastAt(br, bc, res) {
  const { x, y, size } = cellCenter(br, bc);
  const fx = document.createElement('div');
  fx.className = 'blast';
  fx.style.left = `${x}px`;
  fx.style.top = `${y}px`;
  fx.style.setProperty('--s', `${size}px`);
  const flash = document.createElement('i');
  flash.className = 'flash';
  const ring = document.createElement('i');
  ring.className = 'ring';
  fx.append(flash, ring);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
    const d = size * (1.6 + Math.random() * 1.6);
    const spark = document.createElement('i');
    spark.className = 'spark';
    spark.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    spark.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    fx.append(spark);
  }
  // Debris: the blocks around this bomb fly away from it, tumbling.
  // In Hex, the neighbours are the 6 hexes around it.
  const near = (r, c) => (hex()
    ? [[0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1], [1, 0], [0, 0]].some(([a, b]) => r - br === a && c - bc === b)
    : Math.abs(r - br) <= 1 && Math.abs(c - bc) <= 1);
  for (const key of res.hit) {
    const [r, c] = key.split(',').map(Number);
    if (!near(r, c)) continue;
    const el = cells[r * side() + c];
    if (!el.dataset.c || el.dataset.s === 'stone') continue;
    const chunk = document.createElement('i');
    chunk.className = 'debris';
    chunk.style.background = getComputedStyle(el).getPropertyValue('--k');
    const at = cellCenter(r, c);
    const ux = (at.x - x) / size, uy = (at.y - y) / size; // offset from the bomb, in cells
    const dx = (ux || (Math.random() - 0.5)) * size * (1.8 + Math.random());
    const dy = (uy || (Math.random() - 0.5)) * size * (1.8 + Math.random()) - size * 0.8;
    chunk.style.setProperty('--x0', `${at.x - x}px`);
    chunk.style.setProperty('--y0', `${at.y - y}px`);
    chunk.style.setProperty('--dx', `${dx}px`);
    chunk.style.setProperty('--dy', `${dy}px`);
    chunk.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
    fx.append(chunk);
  }
  boardEl.appendChild(fx);
  setTimeout(() => fx.remove(), 900);
}

// Add the points specials earned (bomb blasts, stars) to the last score result.
function addSpecialPoints(res) {
  const extra = specialPoints(res, score.streak);
  const notes = [];
  if (res.blast) notes.push('boom!');
  if (res.stars) notes.push(res.stars > 1 ? `${res.stars} stars` : 'star!');
  score = { ...score, score: score.score + extra, gained: score.gained + extra, specialNotes: notes };
}

// Clears from one placement. In Gravity, blocks then fall, and any lines they
// fill clear too, again and again (a chain), each step worth more.
async function resolveClears(piece, row, col, lines, from = null) {
  const before = board;
  const res = await clearWithFlash(lines, from);
  if (!anyGravity()) {
    score = G.score(score, piece.cells.length, lines, boardEmpty(board));
    addSpecialPoints(res);
    showPop(piece, row, col, score);
    cheer(score);
    saveBest();
    if (jackpot()) await bankCoins(coinCells(before, res.hit));
    return;
  }
  await drop();
  score = G.score(score, piece.cells.length, lines, boardEmpty(board));
  addSpecialPoints(res);
  showPop(piece, row, col, score);
  cheer(score);
  saveBest();
  for (let chain = 2; ; chain++) {
    const next = G.fullLines(board);
    if (!G.count(next)) break;
    await wait(CHAIN_PAUSE);
    const step = await clearWithFlash(next);
    await drop();
    score = (hex() ? scoreHexChain : scoreChain)(score, next, chain, boardEmpty(board));
    addSpecialPoints(step);
    showChainPop(next, score);
    if (score.bonus) { sfx.fanfare(); haptic.fanfare(); } else { sfx.combo(chain); haptic.combo(); }
    saveBest();
  }
}

// Jackpot: cleared coins fly into the piggy bank, which may burst into a feature:
// a Coin Storm or a Block Frenzy.
async function bankCoins(spots) {
  if (!spots.length) return;
  drawScore();
  drawTray(); // the placed piece leaves the tray before the coins fly
  const { coins, burst } = deposit(bank, spots.length);
  await flyCoins(spots.map(([r, c]) => {
    const b = cells[r * side() + c].getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2];
  }), bank);
  bank = coins;
  if (!burst) return;
  const want = new URLSearchParams(location.search).get('play');
  const isFrenzy = TEST_BANK && want ? want === 'frenzy' : Math.random() < 0.5;
  if (isFrenzy) await playFrenzy(); else await playStorm();
}

// Block Frenzy: its own tray and clock on the player's board, which it leaves empty.
async function playFrenzy() {
  const kept = { board, tray, score };
  // Closing the game halfway gives the frenzy another chance: the bank is
  // saved full, so the next coin bursts it.
  bank = BANK_FULL;
  saveGame();
  const coins = Math.min(countSpecial(board, 'coin'), FRENZY_COINS_MAX);
  await burstBank();
  try {
    frenzy = startFrenzy({
      cells, boardEl, bankEl: document.getElementById('bank'), stopDrag,
      board: () => kept.board,
      show(b, t) { board = b; tray = t; drawBoard(); drawTray(); },
      open(isOpen) { busy = !isOpen; },
      onTotal(points) {
        score = { ...kept.score, score: kept.score.score + points };
        saveBest();
        drawScore();
      },
    });
    await frenzy.done;
    board = emptyBoard();
    bank = coins; // coins that were still on the board start the next bank
  } catch (err) { // never leave the game stuck
    console.error(err);
    board = kept.board;
    bank = 0;
  }
  frenzy = null;
  busy = true; // until the turn that set this off is finished
  tray = kept.tray;
}

async function playStorm() {
  // The storm is decided, scored and saved before it plays, so closing the
  // game halfway neither loses it nor gives another try.
  const plan = planStorm(board);
  const coinBlocks = b => countSpecial(b, 'coin');
  bank = coinBlocks(board) - coinBlocks(plan.board); // coins on blocks the storm clears start the next bank
  board = plan.board;
  score = { ...score, score: score.score + plan.points };
  saveBest();
  saveGame();
  await burstBank();
  await runStorm({ plan, cells, boardEl, bankEl: document.getElementById('bank'), trayEl, onTotal: drawScore })
    .catch(err => console.error(err)); // the points are in; never leave the game stuck
}

// Extra sound on top of the clear: a fanfare for an empty board, a rising run for a streak.
function cheer(result) {
  if (result.bonus) { sfx.fanfare(); haptic.fanfare(); }
  else if (result.streak > 1) { sfx.combo(result.streak); haptic.combo(); }
}

// Let every block fall, with each one sliding down from where it was.
async function drop(onlyCols = null) {
  if (hex()) return dropHex();
  const { board: next, falls } = applyGravity(board, onlyCols);
  board = next;
  drawBoard();
  let moved = false;
  falls.forEach((line, r) => line.forEach((n, c) => {
    if (!n) return;
    moved = true;
    const el = cells[r * SIZE + c];
    el.style.setProperty('--fall', n);
    el.classList.add('falling');
  }));
  if (!moved) return;
  await wait(FALL_MS);
  for (const el of cells) { el.classList.remove('falling'); el.style.removeProperty('--fall'); }
}

// Hex Gravity: every block that moved slides from where it started to where
// it landed. The whole cell moves (a hex cell clips anything drawn outside it).
async function dropHex() {
  const { board: next, paths, ticks } = applyHexGravity(board);
  board = next;
  drawBoard();
  if (!paths.length) return;
  const ms = Math.min(HEX_FALL_MS + ticks * 25, 2 * HEX_FALL_MS);
  boardEl.style.setProperty('--fall-ms', `${ms}ms`);
  for (const { from: [q0, r0], path } of paths) {
    const [q, r] = path.at(-1);
    const [x0, y0] = hexXY(q0, r0), [x, y] = hexXY(q, r);
    const el = cells[(r + HR) * side() + q + HR];
    el.style.setProperty('--fx', x0 - x);
    el.style.setProperty('--fy', y0 - y);
    el.classList.add('hexfalling');
  }
  await wait(ms);
  for (const el of cells) {
    el.classList.remove('hexfalling');
    el.style.removeProperty('--fx');
    el.style.removeProperty('--fy');
  }
}

// Pop for a chain step, in the middle of the lines it cleared.
function showChainPop(lines, result) {
  if (hex()) {
    const spots = hexClearedCells(lines);
    return showPop({ cells: spots }, HR, HR, result);
  }
  const mid = list => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : (SIZE - 1) / 2);
  const fake = { cells: [[0, 0]] };
  showPop(fake, mid(lines.rows), mid(lines.cols), result);
}

function afterTurn() {
  if (quest()) { afterQuestTurn(); return; }
  if (trayEmpty(tray)) {
    if (trickSet) {
      score = { ...score, score: score.score + TRICK_BONUS };
      saveBest();
      showSolved();
      sfx.fanfare();
    }
    tray = dealNext();
  }
  draw();
  if (!G.over(board, tray)) {
    saveGame();
  } else {
    forgetGame(); // a finished game isn't resumed; next time starts fresh
    if (daily()) saveDailyScore();
    showOver();
    sfx.gameOver();
    haptic.gameOver();
  }
}

// ---------- Game over / Daily Duel results ----------

const againBtn = document.getElementById('again');
const overAltBtn = document.getElementById('over-alt');

function showOver() {
  document.getElementById('final').textContent = score.score.toLocaleString();
  document.getElementById('newbest').hidden = !newBest;
  questStarsEl.hidden = true;
  questTowerEl.hidden = true;
  document.getElementById('over-map').hidden = true;
  if (quest() && questEnd) { showQuestOver(); return; }
  const title = overEl.querySelector('h2');
  const hint = overEl.querySelector('.hint');
  if (daily()) {
    title.textContent = `${duelName(variant())} ${shortDay(day)}`;
    const scores = dailyScores();
    hint.textContent = Object.keys(scores).length > 1
      ? Object.entries(scores).sort((a, b) => b[1] - a[1]).map(([n, v]) => `${n} ${v.toLocaleString()}`).join(' · ')
      : 'New pieces tomorrow. Send your score to compare!';
    againBtn.textContent = 'Share score';
    overAltBtn.textContent = `Play ${MODES.find(m => m.id === mode).name}`;
    overAltBtn.hidden = false;
  } else {
    title.textContent = 'No moves left';
    hint.textContent = 'None of your pieces fit on the board.';
    againBtn.textContent = 'Play again';
    overAltBtn.hidden = true;
  }
  overEl.hidden = false;
}

// Today's scores in a Daily Duel on this phone, by player. Older days are dropped.
// Classic's duel keeps the original 'blockit.daily'.
const dailyKey = id => (id === 'daily' ? 'blockit.daily' : `blockit.${id}`);
function dailyScores(id = duelId(variant())) {
  const d = store.get(dailyKey(id), null);
  return d && d.day === dayKey() && d.scores ? d.scores : {};
}

function saveDailyScore() {
  const id = duelId(variant());
  const scores = { ...dailyScores(id), [player]: score.score };
  store.set(dailyKey(id), { day, scores });
  queueScore({ player, mode: id, score: score.score, day });
}

async function shareScore() {
  const text = shareText(day, score.score, player, variant());
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch { return; /* closed the share sheet */ }
  try {
    await navigator.clipboard.writeText(text);
    againBtn.textContent = 'Copied!';
    setTimeout(() => { againBtn.textContent = 'Share score'; }, 1500);
  } catch {
    againBtn.textContent = text;
  }
}

// ---------- Saved games ----------
// Each mode keeps its own game in progress on this device, so switching modes
// (or closing the page) and coming back picks up where you left off.

// Daily Duel keeps one game per player, since each gets one try a day.
const gameKey = () => (daily() ? `blockit.game.${duelId(variant())}.${player}`
  : quest() ? `blockit.game.quest.${player}` : `blockit.game.${variant()}`);

function saveGame() {
  store.set(gameKey(), { board, tray, score, trickSet, day, setNo, quest: quest() ? qs : null, bank });
}

function forgetGame() {
  if (TEST_BANK) return;
  try { localStorage.removeItem(gameKey()); } catch { /* nothing saved */ }
}

// Load this mode's saved game. False if there isn't a usable one.
function loadGame() {
  if (TEST_BANK) return false;
  const g = store.get(gameKey(), null);
  const ok = g && Array.isArray(g.board) && g.board.length === side()
    && g.board.every(line => Array.isArray(line) && line.length === side())
    && Array.isArray(g.tray) && g.tray.length === 3 && g.score && typeof g.score.score === 'number';
  if (!ok || G.over(g.board, g.tray)) return false;
  if (quest() && !(g.quest && levelById(g.quest.id))) return false;
  if (quest() && g.quest.id !== questProgress().at) return false; // another level was picked
  qs = quest() ? g.quest : null;
  questEnd = null;
  if (daily() && g.day !== dayKey()) return false; // yesterday's duel is over
  day = g.day || '';
  setNo = g.setNo || 0;
  board = g.board;
  tray = g.tray;
  score = g.score;
  bank = Number.isInteger(g.bank) ? g.bank : 0;
  pickFx(true);
  trickSet = !!g.trickSet;
  // Closed during a storm that followed the last piece: deal the next set.
  if (jackpot() && trayEmpty(tray)) tray = dealNext();
  newBest = false;
  overEl.hidden = true;
  return true;
}

function newGame() {
  board = G.empty();
  questEnd = null;
  bank = 0;
  if (quest()) {
    const level = levelById(questProgress().at) || levelById(firstLevelId());
    board = levelBoard(level);
    qs = { id: level.id, setsLeft: level.sets - 1, progress: newProgress() };
  }
  trickSet = false;
  score = newScore();
  pickFx(true);
  newBest = false;
  overEl.hidden = true;
  if (daily()) {
    day = dayKey();
    setNo = 0;
    tray = hex() ? dailyHexTray(day, 0, null, specials, mode) : dailyTray(day, 0, null, variant());
    // One try a day: if this player already played today, show their result.
    const done = dailyScores()[player];
    if (done !== undefined) {
      score = { ...score, score: done };
      tray = [null, null, null];
      draw();
      showOver();
      return;
    }
  } else if (quest()) {
    tray = G.deal(board); // the level's board: every set can still be placed whole
  } else if (jackpot()) {
    tray = addCoins(G.deal(null));
    if (TEST_BANK) {
      // Two rows with coins, short of one 2x2 block, which is in the tray.
      bank = TEST_BANK;
      // Above them, rows with gaps, so the storm has lines to finish.
      for (const r of [2, 3, 4]) for (let c = 0; c < SIZE; c++) if ((c + r * 3) % 8 > 1) board[r][c] = r;
      for (const r of [SIZE - 2, SIZE - 1]) for (let c = 0; c < SIZE - 2; c++) board[r][c] = (c + r) % 3 ? 2 : { c: 1, s: 'coin' };
      tray[1] = { id: 'sq2', cells: [[0, 0], [0, 1], [1, 0], [1, 1]], color: 4 };
    }
  } else {
    tray = specials ? withSpecials(G.deal(null)) : G.deal(null);
  }
  saveGame();
  draw();
  // Counted on heavygames.win/admin by play.js (see index.html).
  if (!TEST_BANK) window.hgPlays = (window.hgPlays || 0) + 1;
  // For the Popular tab: which style and mode each new game is played in.
  if (!TEST_BANK) queuePlay({ player, style: currentStyle(), mode: daily() ? duelId(variant()) : variant() });
}

againBtn.addEventListener('click', () => {
  if (daily()) shareScore();
  else if (quest() && questEnd && !questEnd.won) retryLevel();
  else newGame(); // Quest: questProgress().at is already the next level after a win
});
// Leave the duel for the normal game of the same mode.
overAltBtn.addEventListener('click', () => {
  if (quest()) { retryLevel(); return; }
  duel = false;
  store.set('blockit.duel', duel);
  switchGame();
});

// ---------- Quest ----------
// Each player's Quest: stars per level (best kept) and the level to play next.

const questStarsEl = document.getElementById('qstars');
const questTowerEl = document.getElementById('qtower');
const mapEl = document.getElementById('qmap');

// A chapter's machine: one part per won level, trimmed by its stars. When
// every level is won, it runs. fresh: a level id whose part installs with
// an animation.
let machineNo = 0;
function machineEl(ch, fresh = null, preview = false) {
  const m = MACHINES[ch.machine];
  // A preview shows the machine finished, every part gold.
  const stars = preview ? Object.fromEntries(ch.levels.map(l => [l.id, 3])) : questProgress().stars;
  const wrap = document.createElement('div');
  wrap.className = 'machine-wrap';
  wrap.innerHTML = `<svg class="machine" viewBox="${m.viewBox}" role="img">${m.svg.replaceAll('ID', `m${++machineNo}`)}</svg>`;
  const svg = wrap.firstChild;
  let built = 0;
  ch.levels.forEach((l, i) => {
    const part = svg.querySelector(`.part[data-p="${i + 1}"]`);
    if (!part || !stars[l.id]) return;
    built++;
    part.classList.add('built', tierFor(stars[l.id]));
    if (l.id === fresh) part.classList.add('fresh');
  });
  const done = built === ch.levels.length;
  svg.classList.toggle('on', done);
  svg.setAttribute('aria-label', `${m.name}: ${built} of ${ch.levels.length} parts`);
  const label = document.createElement('p');
  label.className = 'machine-label';
  label.classList.toggle('live', done);
  label.textContent = done ? `${m.name} is running! ${m.running}` : `${m.name}: ${built} of ${ch.levels.length} parts`;
  wrap.append(label);
  return wrap;
}

// The Quest map: the machine, then every level with its goals and stars.
// Tap an open level to play it.
let mapChapter = 1;
function openMap(chId = null) {
  if (chId === 'advent') { openCalendar(); return; }
  mapChapter = chId || chapterOf(quest() && qs ? qs.id : questProgress().at)?.id || 1;
  const ch = chapterById(mapChapter);
  const p = questProgress();
  const list = document.createElement('div');
  list.className = 'maplist';
  for (const l of ch.levels) {
    const open = levelOpen(l.id);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'maprow';
    if (quest() && qs && qs.id === l.id && !questEnd) b.classList.add('current');
    if (l === ch.levels[ch.levels.length - 1]) b.classList.add('boss');
    b.disabled = !open;
    const st = p.stars[l.id] || 0;
    b.innerHTML = `<b>${l.id.split('-')[1]}</b><span class="mapname">${l.name}<small>${l.goals.map(goalLabel).join(' + ')} · ${l.sets} sets</small></span>`
      + `<span class="mapstars">${open ? starText(st) : '🔒'}</span>`;
    b.addEventListener('click', () => playLevel(l.id));
    list.append(b);
  }
  const head = [chapterChips(ch.id, id => openMap(id))];
  if (ch.door) {
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'text-btn back-cal';
    back.textContent = '◀ Back to the calendar';
    back.addEventListener('click', () => openCalendar());
    head.push(back);
  }
  head.push(`${ch.door ? `Door ${ch.door}: ${MACHINES[ch.machine].name}` : ch.name} · ★ ${chapterStars(ch)} of ${ch.levels.length * 3}`);
  document.getElementById('qmap-head').replaceChildren(...head);
  const big = machineEl(ch);
  // A finished machine: tap it to watch the finale again.
  if (ch.levels.every(l => questProgress().stars[l.id] > 0)) {
    big.classList.add('replay');
    big.querySelector('.machine-label').textContent += ' Tap to watch again.';
    big.addEventListener('click', () => { mapEl.hidden = true; showFinale(ch, null, () => openMap(ch.id)); });
  }
  document.getElementById('qmap-tower').replaceChildren(big);
  document.getElementById('qmap-list').replaceChildren(list);
  mapEl.hidden = false;
}

// The Advent calendar: 24 doors, one opening each day of December. Behind a
// door is a Christmas machine (its own chapter); doors whose machine isn't
// built yet say "Soon". A started door shows its machine as it's built.
function openCalendar() {
  const grid = document.createElement('div');
  grid.className = 'advent';
  const today = todaysDoor();
  let done = 0;
  for (let n = 1; n <= DOORS; n++) {
    const ch = doorChapter(n);
    const open = doorOpen(n) || (ch && chapterStarted(ch));
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'door';
    b.style.setProperty('--k', `var(--c${(n * 5) % 6})`);
    if (n === today) b.classList.add('today');
    const num = document.createElement('b');
    num.textContent = n;
    if (!open) {
      b.classList.add('shut');
      b.disabled = true;
      b.setAttribute('aria-label', `Door ${n}, opens December ${n}`);
      b.append(num);
    } else if (!ch) {
      b.classList.add('soon');
      b.setAttribute('aria-label', `Door ${n}, coming soon`);
      const s = document.createElement('small');
      s.textContent = '🎁 Soon';
      b.append(num, s);
    } else if (!chapterStarted(ch)) {
      b.classList.add('ready');
      b.setAttribute('aria-label', `Door ${n}, open it`);
      const s = document.createElement('small');
      s.textContent = 'Open!';
      b.append(num, s);
      b.addEventListener('click', () => openMap(ch.id));
    } else {
      const finished = chapterDone(ch);
      if (finished) done++;
      b.classList.add('inside', finished ? 'done' : 'building');
      b.setAttribute('aria-label', `Door ${n}, ${MACHINES[ch.machine].name}${finished ? ', finished' : ''}`);
      const w = machineEl(ch);
      w.querySelector('.machine-label').remove();
      b.append(w.firstChild, num);
      b.addEventListener('click', () => openMap(ch.id));
    }
    grid.append(b);
  }
  // The machine gallery is hidden: tap the title 5 times quickly to open it.
  const title = document.createElement('span');
  title.textContent = `Advent calendar · ${done} of ${DOORS} machines running`;
  let taps = 0, tapTimer = 0;
  title.addEventListener('click', () => {
    clearTimeout(tapTimer);
    tapTimer = setTimeout(() => { taps = 0; }, 2000);
    if (++taps >= 5) { taps = 0; mapEl.hidden = true; openGallery(); }
  });
  document.getElementById('qmap-head').replaceChildren(
    chapterChips('advent', id => openMap(id)),
    title,
  );
  const note = document.createElement('p');
  note.className = 'hint small advent-note';
  note.textContent = today
    ? `Door ${today} opens today. Missed a day? Earlier doors stay open.`
    : new Date().getMonth() === 10 ? 'The first door opens on December 1.' : 'Every door is open. Missed one? Catch up any time.';
  document.getElementById('qmap-tower').replaceChildren(grid);
  document.getElementById('qmap-list').replaceChildren(note);
  mapEl.hidden = false;
}

// Every machine, finished and running, to look at before its door opens.
// Tap one to watch its finale.
const galleryEl = document.getElementById('gallery');
function openGallery() {
  const list = [...CHAPTERS].sort((a, b) => (a.door || 0) - (b.door || 0));
  galleryEl.querySelector('.gallery').replaceChildren(...list.map(ch => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'gal';
    const w = machineEl(ch, null, true);
    w.querySelector('.machine-label').remove();
    const name = document.createElement('small');
    name.textContent = `${ch.door ? `${ch.door}. ` : ''}${MACHINES[ch.machine].name}`;
    b.append(w.firstChild, name);
    b.addEventListener('click', () => { galleryEl.hidden = true; showFinale(ch, null, () => openGallery(), true); });
    return b;
  }));
  galleryEl.hidden = false;
}
document.getElementById('gallery-close').addEventListener('click', () => { galleryEl.hidden = true; openCalendar(); });

// Switch to Quest (if needed) and start this level fresh.
function playLevel(id) {
  mapEl.hidden = true;
  modesEl.hidden = true;
  overEl.hidden = true;
  saveQuestProgress({ ...questProgress(), at: id });
  if (!quest()) {
    mode = 'quest';
    store.set('blockit.mode', mode);
    bests = store.get(bestKey(), {});
  }
  newGame();
}
document.getElementById('qmap-close').addEventListener('click', () => { mapEl.hidden = true; });
mapEl.addEventListener('click', e => { if (e.target === mapEl) mapEl.hidden = true; });
const mapOpenBtn = document.getElementById('qmap-open');
mapOpenBtn.addEventListener('click', () => { modesEl.hidden = true; openMap(); });
document.getElementById('over-map').addEventListener('click', () => { overEl.hidden = true; openMap(); });
const levelsEl = document.getElementById('levels');
const questKey = () => `blockit.quest.${player}`;
function questProgress() {
  const p = store.get(questKey(), null);
  return {
    stars: p && typeof p.stars === 'object' && p.stars ? p.stars : {},
    at: p && levelById(p.at) ? p.at : firstLevelId(),
  };
}
const saveQuestProgress = p => store.set(questKey(), p);
const totalStars = () => Object.values(questProgress().stars).reduce((a, b) => a + b, 0);
const stonesOn = b => countSpecial(b, 'stone') + countSpecial(b, 'crack');
const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);

// A level is open once the one before it has been won (the very first is
// always open). An Advent door's first level opens on its day (or once
// you've started it); its others follow in order inside that door.
function levelOpen(id) {
  const ch = chapterOf(id);
  if (ch && ch.door) {
    const i = ch.levels.findIndex(l => l.id === id);
    if (i <= 0) return doorOpen(ch.door) || chapterStarted(ch);
    return questProgress().stars[ch.levels[i - 1].id] > 0;
  }
  const prev = prevLevel(id);
  return !prev || questProgress().stars[prev.id] > 0;
}
const chapterStarted = ch => { const st = questProgress().stars; return ch.levels.some(l => st[l.id]); };
const chapterDone = ch => { const st = questProgress().stars; return ch.levels.every(l => st[l.id]); };
const chapterStars = ch => { const st = questProgress().stars; return ch.levels.reduce((a, l) => a + (st[l.id] || 0), 0); };
const chapterOpen = ch => levelOpen(ch.levels[0].id);

// A row of chapter chips (machine names). Locked chapters show a lock.
function chapterChips(current, onPick) {
  const row = document.createElement('div');
  row.className = 'chips chapterchips';
  const inAdvent = current === 'advent' || !!chapterById(current)?.door;
  for (const ch of CHAPTERS.filter(c => !c.door)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.setAttribute('aria-pressed', String(ch.id === current));
    const open = chapterOpen(ch);
    b.disabled = !open;
    b.textContent = `${open ? '' : '🔒 '}${MACHINES[ch.machine].name}`;
    b.addEventListener('click', () => onPick(ch.id));
    row.append(b);
  }
  // Every Advent door lives behind one chip: the calendar.
  const cal = document.createElement('button');
  cal.type = 'button';
  cal.className = 'chip advent-chip';
  cal.setAttribute('aria-pressed', String(inAdvent));
  cal.textContent = '🎄 Advent calendar';
  cal.addEventListener('click', () => onPick('advent'));
  row.append(cal);
  return row;
}

const GOAL_ICON = { score: '★', lines: '≡', gems: '', stones: '', combo: '×', wipe: '○' };
const GOAL_NAME = { score: 'Score', lines: 'Lines', gems: 'Gems', stones: 'Stones', combo: 'At once', wipe: 'Wipe' };

// The goal bar above the board: each goal's progress, then the sets.
function drawGoals() {
  document.body.classList.toggle('questing', quest());
  goalsEl.hidden = !quest() || !qs;
  if (goalsEl.hidden) return;
  const level = levelById(qs.id);
  const chips = level.goals.map(g => {
    const el = document.createElement('div');
    el.className = 'goal';
    if (goalDone(g, qs.progress)) el.classList.add('done');
    const have = goalHave(g, qs.progress), need = goalNeed(g);
    const icon = g.type === 'gems' || g.type === 'stones' ? `<i class="gi ${g.type}"></i>` : `<i class="gi">${GOAL_ICON[g.type]}</i>`;
    const nums = g.type === 'score' ? `${have.toLocaleString()}<small>/${need.toLocaleString()}</small>` : `${have}<small>/${need}</small>`;
    el.innerHTML = `<span class="gname">${GOAL_NAME[g.type]}</span><span class="gnum">${icon}${nums}</span>`
      + `<span class="gbar"><i style="width:${Math.round((have / need) * 100)}%"></i></span>`;
    return el;
  });
  // Sets: which one is in play, out of how many, and when the stars drop.
  const setNow = level.sets - qs.setsLeft;
  const [three, two] = level.stars || [Math.ceil(level.sets * 0.3), Math.ceil(level.sets * 0.1)];
  const starsNow = starsFor(level, qs.setsLeft);
  const sets = document.createElement('div');
  sets.className = 'goal sets';
  sets.innerHTML = `<span class="gname">Set</span><span class="gnum">${setNow}<small>/${level.sets}</small></span>`
    + `<span class="gstars" title="Finish by set ${level.sets - three} for 3 stars, set ${level.sets - two} for 2">${starText(starsNow)}</span>`;
  goalsEl.replaceChildren(...chips, sets);
}

// After each placement in Quest: count what the turn did, then win, lose,
// deal the next set, or keep going.
function afterQuestTurn() {
  const level = levelById(qs.id);
  const wiped = (score.bonus || 0) > 0;
  const progress = addTurn(qs.progress, {
    lines: score.lines || 0,
    gems: turnStart ? turnStart.gems - countSpecial(board, 'gem') : 0,
    stones: turnStart ? turnStart.stones - stonesOn(board) : 0,
    wiped,
  });
  qs = { ...qs, progress: { ...progress, score: score.score } };
  turnStart = null;
  if (trayEmpty(tray) && !allGoalsDone(level, qs.progress) && qs.setsLeft > 0) {
    qs = { ...qs, setsLeft: qs.setsLeft - 1 };
    tray = G.deal(board);
  }
  draw();
  const status = questStatus(level, { board, setsLeft: qs.setsLeft, progress: qs.progress }, tray, G.fits);
  if (status === 'playing') { saveGame(); return; }
  forgetGame();
  finishLevel(level, status === 'won');
}

function finishLevel(level, won) {
  const p = questProgress();
  const stars = won ? starsFor(level, qs.setsLeft) : 0;
  const ch = chapterOf(level.id);
  const wasDone = ch.levels.every(l => p.stars[l.id] > 0);
  if (won) {
    p.stars[level.id] = Math.max(p.stars[level.id] || 0, stars);
    const next = nextLevel(level.id);
    if (next) p.at = next.id;
    saveQuestProgress(p);
  }
  questEnd = { id: level.id, won, stars, next: won ? nextLevel(level.id) : null };
  drawScore();
  // Let the last clear finish before the result shows.
  // The level that finishes a machine gets the big finale first.
  const finale = won && !wasDone && ch.levels.every(l => p.stars[l.id] > 0);
  setTimeout(() => {
    if (finale) { showFinale(ch, level.id, showOver); return; }
    showOver();
    if (won) { sfx.fanfare(); haptic.fanfare(); } else { sfx.gameOver(); haptic.gameOver(); }
  }, won ? 500 : 0);
}

// ---------- Machine finale ----------
// When the last part goes in: the machine fills the screen, the last part
// drops in, then a flash and the machine powers on. js/finale.js puts on the
// show: fireworks, shooting stars, stardust, and the machine's own flourish
// (the sleigh loops the whole screen dropping presents, the factory
// fountains blocks). It keeps going gently until Continue.
const finaleEl = document.getElementById('finale');
let stopMagic = null;
function showFinale(ch, freshId, then, preview = false) {
  const m = MACHINES[ch.machine];
  const wrap = machineEl(ch, freshId, preview);
  wrap.querySelector('.machine-label').remove();
  const svg = wrap.querySelector('svg');
  svg.classList.remove('on');
  svg.classList.add('fin', `fin-${ch.machine}`);
  const rays = document.createElement('div');
  rays.className = 'rays';
  wrap.prepend(rays);
  document.getElementById('finale-stage').replaceChildren(wrap);
  // The title drops in letter by letter.
  const title = document.getElementById('finale-title');
  title.replaceChildren(...[...`${m.name} complete!`].map((letter, i) => {
    const s = document.createElement('span');
    s.textContent = letter;
    s.style.setProperty('--i', i);
    return s;
  }));
  title.style.setProperty('--len', title.textContent.length);
  document.getElementById('finale-sub').textContent = m.running;
  finaleEl.dataset.m = ch.machine;
  finaleEl.classList.remove('lit');
  finaleEl.hidden = false;
  if (stopMagic) stopMagic();
  stopMagic = null;
  const timer = setTimeout(() => {
    svg.classList.add('on');
    finaleEl.classList.add('lit');
    sfx.fanfare();
    haptic.fanfare();
    stopMagic = startMagic(finaleEl, svg, ch.machine, m.finale || null);
    setTimeout(() => sfx.fanfare(), 900);
  }, 1300);
  document.getElementById('finale-go').onclick = () => {
    clearTimeout(timer);
    if (stopMagic) stopMagic();
    stopMagic = null;
    finaleEl.hidden = true;
    then();
  };
}

function showQuestOver() {
  const level = levelById(questEnd.id);
  const title = overEl.querySelector('h2');
  const hint = overEl.querySelector('.hint');
  document.getElementById('newbest').hidden = true;
  questStarsEl.hidden = !questEnd.won;
  questStarsEl.textContent = starText(questEnd.stars);
  questTowerEl.hidden = !questEnd.won;
  if (questEnd.won) questTowerEl.replaceChildren(machineEl(chapterOf(level.id), level.id));
  if (questEnd.won) {
    title.textContent = `Level ${level.id} clear!`;
    const left = qs.setsLeft;
    hint.textContent = questEnd.next
      ? `${left} ${left === 1 ? 'set' : 'sets'} to spare. Next: ${questEnd.next.name}.`
      : 'You finished every chapter! More are coming.';
    againBtn.textContent = questEnd.next ? 'Next level' : 'Play again';
    againBtn.hidden = false;
    overAltBtn.textContent = 'Replay this level';
    overAltBtn.hidden = !questEnd.next;
  } else {
    const ranOut = trayEmpty(tray) && qs.setsLeft === 0;
    title.textContent = ranOut ? 'Out of sets' : 'No moves left';
    hint.textContent = level.goals.filter(g => !goalDone(g, qs.progress))
      .map(g => `${goalLabel(g)}: ${goalHave(g, qs.progress).toLocaleString()} of ${goalNeed(g).toLocaleString()}`).join(' · ');
    againBtn.textContent = 'Try again';
    overAltBtn.hidden = true;
  }
  document.getElementById('over-map').hidden = false;
  overEl.hidden = false;
}

// Play the level that just ended again.
function retryLevel() {
  if (questEnd) saveQuestProgress({ ...questProgress(), at: questEnd.id });
  newGame();
}

// Game sheet, when Quest is picked: one chip per level, with its stars.
function drawLevels() {
  levelsEl.hidden = pick.mode !== 'quest';
  if (levelsEl.hidden) return;
  const p = questProgress();
  const ch = chapterOf(pick.level) || CHAPTERS[0];
  const head = document.createElement('p');
  head.className = 'levels-head';
  head.textContent = `${ch.name} · ★ ${chapterStars(ch)} of ${ch.levels.length * 3}`;
  const chips = chapterChips(ch.id, id => {
    if (id === 'advent') { modesEl.hidden = true; openCalendar(); return; }
    const c = chapterById(id);
    // The first level of that chapter you haven't won yet, else its first.
    pick.level = (c.levels.find(l => levelOpen(l.id) && !p.stars[l.id]) || c.levels[0]).id;
    drawLevels();
  });
  const grid = document.createElement('div');
  grid.className = 'levelgrid';
  for (const l of ch.levels) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lvl';
    const open = levelOpen(l.id);
    b.disabled = !open;
    b.setAttribute('aria-pressed', String(l.id === pick.level));
    if (l === ch.levels[ch.levels.length - 1]) b.classList.add('boss');
    const st = p.stars[l.id] || 0;
    b.innerHTML = `<b>${l.id.split('-')[1]}</b><span>${open ? starText(st) : '🔒'}</span>`;
    b.setAttribute('aria-label', `Level ${l.id}, ${l.name}`);
    b.addEventListener('click', () => { pick.level = l.id; drawLevels(); });
    grid.append(b);
  }
  const lv = levelById(pick.level);
  const about = document.createElement('p');
  about.className = 'levels-about';
  about.textContent = lv ? `${lv.name}: ${lv.goals.map(goalLabel).join(' + ')} in ${lv.sets} sets` : '';
  grid.style.setProperty('--n', Math.min(ch.levels.length, 5));
  levelsEl.replaceChildren(chips, head, grid, about);
  levelsEl.append(mapOpenBtn);
}

// ---------- Mode menu ----------
// Tapping a mode, Special blocks or Daily Duel only picks it. Start then goes
// to that game (picking up its saved game if there is one); New game starts it
// over. Close leaves things as they were.

const modesEl = document.getElementById('modes');
const modeListEl = document.getElementById('modelist');
let pick = { mode, specials, duel };

// A little picture of each mode, drawn in the current style's colors.
// Digits are piece colors, '.' is an open cell, 'f' marks the falling block.
const MODE_PICS = {
  classic:    ['00.3', '0..3', '2222', '..13'],
  gravity:    ['.f..', '....', '1.55', '1225'],
  hex:        ['03..', '.33.', '2..1', '221.'],
  hexgravity: ['.f..', '....', '1.5.', '1255'],
  jackpot:    ['.o..', '55.3', 'o533', '22o2'],
  quest:      ['.g.s', '222.', '.g.3', '1.s4'],
};
function modePic(id) {
  const pic = document.createElement('div');
  pic.className = `mode-pic ${id.startsWith('hex') ? 'hx' : 'sq'}`;
  pic.setAttribute('aria-hidden', 'true');
  for (const line of MODE_PICS[id]) {
    const row = document.createElement('div');
    for (const ch of line) {
      const i = document.createElement('i');
      if (ch === 'f') { i.dataset.c = '4'; i.className = 'fall'; }
      else if (ch === 'g' || ch === 's') i.className = ch === 'g' ? 'gem' : 'stone';
      else if (ch === 'o') i.className = 'coin';
      else if (ch !== '.') i.dataset.c = ch;
      row.append(i);
    }
    pic.append(row);
  }
  return pic;
}

function drawModes() {
  modeListEl.replaceChildren(...MODES.map(m => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mode-btn';
    b.setAttribute('aria-pressed', String(m.id === pick.mode));
    const name = document.createElement('b');
    name.textContent = m.name;
    const about = document.createElement('span');
    about.textContent = m.about;
    if (MODE_PICS[m.id]) b.append(modePic(m.id));
    b.append(name, about);
    b.addEventListener('click', () => {
      pick.mode = m.id;
      drawModes();
      drawSpecials();
    });
    return b;
  }));
}

// After the mode or the specials switch changes: resume that game, or start one.
function switchGame() {
  bests = store.get(bestKey(), {});
  if (loadGame()) draw(); else newGame();
}

const specialsBtn = document.getElementById('specials');
const duelBtn = document.getElementById('duel');
function drawSpecials() {
  specialsBtn.setAttribute('aria-pressed', String(pick.specials));
  specialsBtn.querySelector('b').textContent = pick.specials ? 'On' : 'Off';
  duelBtn.setAttribute('aria-pressed', String(pick.duel));
  duelBtn.querySelector('b').textContent = pick.duel ? 'On' : 'Off';
  const q = pick.mode === 'quest';
  const plain = noExtras(pick.mode); // no specials or duels here
  const newBtn = document.getElementById('newgame');
  newBtn.hidden = pick.duel && !plain; // one try a day
  newBtn.textContent = q ? 'Restart level' : 'New game';
  specialsBtn.hidden = plain;
  document.getElementById('modes-hint').hidden = plain || !pick.duel;
  duelBtn.hidden = plain;
  drawLevels();
}
duelBtn.addEventListener('click', () => { pick.duel = !pick.duel; drawSpecials(); });
specialsBtn.addEventListener('click', () => { pick.specials = !pick.specials; drawSpecials(); });

// Use what's picked in the sheet. True if it's a different game than before.
function applyPick() {
  const changed = pick.mode !== mode || pick.specials !== specials || pick.duel !== duel;
  ({ mode, specials, duel } = pick);
  store.set('blockit.mode', mode);
  store.set('blockit.specials', specials);
  store.set('blockit.duel', duel);
  return changed;
}

const soundBtn = document.getElementById('sound');
function drawSound() {
  soundBtn.setAttribute('aria-pressed', String(soundOn));
  soundBtn.querySelector('b').textContent = soundOn ? 'On' : 'Off';
}
soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  store.set('blockit.sound', soundOn);
  setSoundOn(soundOn);
  drawSound();
  sfx.place(); // a little knock so you hear it's back on
});

const hapticsBtn = document.getElementById('haptics');
function drawHaptics() {
  hapticsBtn.setAttribute('aria-pressed', String(hapticsOn));
  hapticsBtn.querySelector('b').textContent = hapticsOn ? 'On' : 'Off';
}
hapticsBtn.addEventListener('click', () => {
  hapticsOn = !hapticsOn;
  store.set('blockit.haptics', hapticsOn);
  setHapticsOn(hapticsOn);
  drawHaptics();
  haptic.place(); // a tap so you feel it's back on
});

modeTagEl.addEventListener('click', () => {
  if (busy || drag) return;
  pick = { mode, specials, duel, level: quest() && qs ? qs.id : questProgress().at };
  drawModes();
  drawSpecials();
  drawSound();
  drawHaptics();
  modesEl.hidden = false;
});
document.getElementById('start').addEventListener('click', () => {
  modesEl.hidden = true;
  const changed = applyPick();
  // Quest: a different level than the one in play starts fresh (switchGame
  // only resumes a saved game of the picked level).
  if (changed || pickLevel()) switchGame();
});

// Quest: make the level picked in the sheet the one to play. True if it changed.
function pickLevel() {
  if (!quest() || !pick.level) return false;
  const p = questProgress();
  saveQuestProgress({ ...p, at: pick.level });
  return pick.level !== p.at || !!questEnd;
}
document.getElementById('newgame').addEventListener('click', () => {
  modesEl.hidden = true;
  applyPick();
  pickLevel();
  bests = store.get(bestKey(), {});
  newGame();
});
// ---------- Scoreboard ----------
// Every player on this phone: best in each mode, and today's Daily Duel.
// A crown marks the top score in each row.

const scoresEl = document.getElementById('scores');
// Two rows of tabs: which game, then its all-time best, today's duel or best duel.
const BOARD_GAMES = [
  { id: 'classic', name: 'Classic' },
  { id: 'gravity', name: 'Gravity' },
  { id: 'classic-special', name: 'Classic ✦' },
  { id: 'gravity-special', name: 'Gravity ✦' },
  { id: 'hex', name: 'Hex' },
  { id: 'hex-special', name: 'Hex ✦' },
  { id: 'hexgravity', name: 'Hex Gravity' },
  { id: 'hexgravity-special', name: 'Hex Gravity ✦' },
  { id: 'jackpot', name: 'Jackpot' },
];
const BOARD_KINDS = [
  { id: 'best', name: 'Best' },
  { id: 'today', name: 'Duel today' },
  { id: 'duel', name: 'Duel best' },
];
const POPULAR = { id: 'popular', name: '📊 Popular' };
const POP_KINDS = [
  { id: 'style', name: 'Styles' },
  { id: 'mode', name: 'Modes' },
];
let popKind = 'style';
let popular = null; // play counts from the server
let boardGame = 'classic';
let boardKind = 'best';
let onlineBoard = null; // last scores fetched from the server
let boardNote = '';

// Scores for a tab: the server's when we have them, merged with this phone's
// (so a score that hasn't been sent yet still shows).
function tabScores(game, kind) {
  const id = duelId(game);
  const local = kind === 'today' ? dailyScores(id)
    : store.get(kind === 'duel' ? `blockit.best.${id}` : plainBestKey(game), {});
  const remote = !onlineBoard ? {}
    : kind === 'today' ? onlineBoard.today[id] || {}
    : onlineBoard.bests[kind === 'duel' ? id : game] || {};
  const all = { ...remote };
  for (const [p, v] of Object.entries(local)) all[p] = Math.max(all[p] || 0, v);
  return Object.entries(all).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
}

function chipRow(el, list, current, pick) {
  el.replaceChildren(...list.map(t => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = t.name;
    b.setAttribute('aria-pressed', String(t.id === current));
    b.addEventListener('click', () => { pick(t.id); drawScoreboard(); });
    return b;
  }));
}

// 'Classic ✦', 'Gravity Duel', 'Quest' for a mode id from the play log.
function modeLabel(id) {
  if (id.startsWith('daily')) return duelName(id.replace(/^daily-?/, '') || 'classic');
  const g = BOARD_GAMES.find(b => b.id === id);
  return g ? g.name : id === 'quest' ? 'Quest' : id;
}

function drawPopular() {
  chipRow(document.getElementById('scorekinds'), POP_KINDS, popKind, id => { popKind = id; });
  const rows = (popular || []).filter(r => r.kind === popKind);
  const list = document.getElementById('scorelist');
  if (!rows.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = popular ? 'No games counted yet' : 'Needs the online scoreboard';
    list.replaceChildren(li);
  } else {
    list.replaceChildren(...rows.map((r, i) => {
      const li = document.createElement('li');
      const rank = document.createElement('span');
      rank.className = 'rank';
      rank.textContent = String(i + 1);
      const who = document.createElement('span');
      who.className = 'who-name';
      who.textContent = popKind === 'style' ? (STYLES.find(st => st.id === r.name)?.name || r.name) : modeLabel(r.name);
      const pts = document.createElement('b');
      pts.textContent = r.plays.toLocaleString();
      const wk = document.createElement('small');
      wk.className = 'week';
      wk.textContent = r.week ? `+${r.week} this week` : '';
      li.append(rank, who, wk, pts);
      return li;
    }));
  }
  document.getElementById('scorenote').textContent = boardNote || 'Games started, everyone on every phone. Counting since Dec 15.';
}

function drawScoreboard() {
  chipRow(document.getElementById('scoretabs'), [...BOARD_GAMES, POPULAR], boardGame, id => { boardGame = id; });
  if (boardGame === POPULAR.id) { drawPopular(); return; }
  const kinds = noExtras(boardGame) ? BOARD_KINDS.slice(0, 1) : BOARD_KINDS; // no duels in Jackpot
  if (!kinds.some(k => k.id === boardKind)) boardKind = 'best';
  chipRow(document.getElementById('scorekinds'), kinds, boardKind, id => { boardKind = id; });
  const rows = tabScores(boardGame, boardKind);
  const medals = ['👑', '🥈', '🥉'];
  const list = document.getElementById('scorelist');
  if (!rows.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = 'No scores yet';
    list.replaceChildren(li);
  } else {
    list.replaceChildren(...rows.map(([name, v], i) => {
      const li = document.createElement('li');
      if (name === player) li.className = 'me';
      const rank = document.createElement('span');
      rank.className = 'rank';
      rank.textContent = medals[i] || String(i + 1);
      const who = document.createElement('span');
      who.className = 'who-name';
      who.textContent = name;
      const pts = document.createElement('b');
      pts.textContent = v.toLocaleString();
      li.append(rank, who, pts);
      return li;
    }));
  }
  document.getElementById('scorenote').textContent = boardNote
    || (online() ? 'Everyone, on every phone.' : 'Everyone who plays on this phone.');
}

async function refreshOnline() {
  if (!online()) return;
  boardNote = 'Loading scores from everyone…';
  drawScoreboard();
  try {
    onlineBoard = await fetchBoard(dayKey());
    boardNote = '';
    popular = await fetchPopular().catch(() => popular); // fine if the plays table isn't there yet
  } catch {
    boardNote = "Couldn't reach the online scores. Showing this phone.";
  }
  if (!scoresEl.hidden) drawScoreboard();
}

// The first time the online board is on, send this phone's existing bests.
if (online() && !TEST_BANK && !store.get('blockit.synced', false)) {
  for (const g of BOARD_GAMES) {
    for (const [p, v] of Object.entries(store.get(plainBestKey(g.id), {}))) queueScore({ player: p, mode: g.id, score: v });
    for (const [p, v] of Object.entries(dailyScores(duelId(g.id)))) queueScore({ player: p, mode: duelId(g.id), score: v, day: dayKey() });
  }
  store.set('blockit.synced', true);
}

document.getElementById('scores-open').addEventListener('click', () => {
  modesEl.hidden = true;
  boardGame = variant();
  boardKind = daily() ? 'today' : 'best';
  drawScoreboard();
  scoresEl.hidden = false;
  refreshOnline();
});
document.getElementById('scores-close').addEventListener('click', () => { scoresEl.hidden = true; });
scoresEl.addEventListener('click', e => { if (e.target === scoresEl) scoresEl.hidden = true; });

document.getElementById('modes-close').addEventListener('click', () => { modesEl.hidden = true; });
modesEl.addEventListener('click', e => { if (e.target === modesEl) modesEl.hidden = true; });

applyStyle();
if (loadGame()) draw(); else newGame();
if (firstVisit) openPlayers(true);
