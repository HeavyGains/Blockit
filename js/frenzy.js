// Block Frenzy on screen: the feature where you play against the clock. The
// rules are in jackpot.js; app.js owns the board, the tray and the dragging.

import { makeFx, make, showWin, wait } from './show.js?v=92';
import { sfx, music } from './sound.js?v=92';
import { haptic } from './haptics.js?v=92';
import { SIZE } from './logic.js?v=92';
import {
  FRENZY_SECS, FRENZY_BONUS_SECS, FRENZY_MAX_SECS, FRENZY_MULT_MAX,
  frenzyBlast, frenzyFill, frenzyMove, frenzyTray, newFrenzy, winName,
} from './jackpot.js?v=92';

const WORDS = ['', '', 'DOUBLE!', 'TRIPLE!', 'MEGA!', 'INSANE!'];

// game: how the frenzy reaches the board: { cells, boardEl, bankEl, board() ,
//   show(board, tray), open(isOpen), stopDrag(), onTotal(points) }.
// Returns { place(index, piece, row, col), done }: app.js calls place for
// every block dropped; done resolves with the points when it's all over.
export function startFrenzy(game) {
  const { cells, boardEl, bankEl } = game;
  const stage = make('div', 'storm frenzy', document.body);
  make('div', 'storm-rays', stage);
  const fx = makeFx(document.body);
  const hud = make('div', 'storm-hud frenzy-hud', document.body);
  const box = bankEl.getBoundingClientRect();
  Object.assign(hud.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  hud.innerHTML = '<b class="frenzy-mult">x1</b><span class="storm-total">0</span><b class="frenzy-secs"></b><span class="frenzy-clock"><i></i></span>';
  const [multEl, totalEl, secsEl, clockEl] = hud.children;
  document.body.classList.add('frenzying');

  let board = game.board(), tray = [null, null, null];
  let state = newFrenzy();
  let left = FRENZY_SECS, given = FRENZY_SECS; // seconds left, and handed out in all
  let open = false, clock = 0;

  const middle = (r, c) => {
    const b = cells[r * SIZE + c].getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2];
  };
  const shout = (text, cls = '') => {
    boardEl.querySelectorAll('.storm-shout').forEach(el => el.remove()); // a fast player outruns the last one
    const el = make('div', `storm-shout ${cls}`, boardEl);
    el.textContent = text;
    el.addEventListener('animationend', () => el.remove());
  };
  const shake = px => boardEl.animate(
    [0, -px, px, -px * 0.6, px * 0.6, 0].map(x => ({ transform: `translate(${x}px, ${x / 3}px)` })), 240);
  const drawClock = () => {
    secsEl.textContent = Math.ceil(left);
    clockEl.firstChild.style.width = `${Math.min(left / FRENZY_SECS, 1) * 100}%`;
    document.body.classList.toggle('frenzy-last', open && left <= 5);
  };
  // More rows drop in when the board runs low.
  function refill() {
    const fill = frenzyFill(board);
    board = fill.board;
    tray = frenzyTray(board, tray);
    game.show(board, tray);
    for (const [r, c] of fill.added) {
      cells[r * SIZE + c].animate(
        [{ transform: `translateY(-${(r + 2) * 100}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 240 + r * 18, delay: c * 12, easing: 'cubic-bezier(0.3, 0, 0.6, 1)', fill: 'backwards' });
    }
    if (fill.added.length) setTimeout(() => sfx.thud(), 260);
  }

  function place(index, piece, row, col) {
    if (!open) return;
    const move = frenzyMove(state, board, piece, row, col);
    ({ board, state } = move);
    tray[index] = null;
    sfx.place();
    haptic.place();
    totalEl.textContent = state.points.toLocaleString();
    if (move.n) {
      const { rows, cols } = move.lines;
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (!rows.includes(r) && !cols.includes(c)) continue;
          fx.sparks(...middle(r, c), 5, 340);
          const flash = make('i', 'frenzy-flash', boardEl); // the board is already cleared under it
          const cell = cells[r * SIZE + c];
          Object.assign(flash.style, { left: `${cell.offsetLeft}px`, top: `${cell.offsetTop}px`, width: `${cell.offsetWidth}px`, height: `${cell.offsetHeight}px` });
          flash.addEventListener('animationend', () => flash.remove());
        }
      }
      shout(`${move.n > 1 ? `${WORDS[Math.min(move.n, 5)]} ` : ''}+${move.gained.toLocaleString()}`, 'line');
      shake(4 + move.n * 3);
      sfx.clear(move.n);
      sfx.payNote(state.lines);
      if (move.n > 1) { sfx.boom(); haptic.boom(); } else haptic.clear(1);
      multEl.textContent = `x${state.mult}`;
      multEl.classList.toggle('max', state.mult >= FRENZY_MULT_MAX);
      multEl.animate([{ scale: 2 }, { scale: 1 }], 260);
      totalEl.animate([{ scale: 1.3 }, { scale: 1 }], 180);
      const more = Math.min(move.n * FRENZY_BONUS_SECS, FRENZY_MAX_SECS - given);
      left += more;
      given += more;
      music.level(state.mult / FRENZY_MULT_MAX);
      drawClock();
    }
    refill();
  }

  // The clock only counts time the game is on screen.
  const run = () => new Promise(res => {
    let last = performance.now(), beep = 5;
    clock = setInterval(() => {
      const now = performance.now();
      if (!document.hidden) left -= Math.min(now - last, 250) / 1000;
      last = now;
      if (left > 5) beep = 5;
      else if (left > 0 && left <= beep) { beep = Math.ceil(left) - 1; sfx.tick(beep); }
      left = Math.max(left, 0);
      drawClock();
      if (left <= 0) { clearInterval(clock); res(); }
    }, 50);
  });

  async function play() {
    let points = 0;
    try {
      drawClock();
      shout('BLOCK FRENZY!', 'title');
      fx.rain(40, 900);
      sfx.fanfare();
      haptic.fanfare();
      refill();
      await wait(1300);
      for (const n of ['3', '2', '1']) { shout(n, 'count'); sfx.tick(1); await wait(480); }
      shout('GO!', 'count');
      sfx.combo(3);
      music.start(152);
      open = true;
      game.open(true);
      await run();

      open = false;
      game.open(false);
      game.stopDrag();
      document.body.classList.remove('frenzy-last');
      music.stop();
      shout("TIME'S UP!", 'title');
      sfx.fanfare();
      await wait(1000);
      // Everything left blows up, from the top row down.
      const blast = frenzyBlast(state, board);
      points = state.points + blast;
      if (blast) shout(`BLAST! +${blast.toLocaleString()}`, 'line');
      sfx.boom();
      haptic.boom();
      shake(12);
      for (let r = 0; r < SIZE; r++) {
        if (board[r].some(v => v !== null)) {
          for (let c = 0; c < SIZE; c++) if (board[r][c] !== null) { fx.sparks(...middle(r, c), 7, 380); fx.coins(...middle(r, c), 1, 360); }
          board = board.map((line, y) => (y === r ? line.map(() => null) : line));
          game.show(board, [null, null, null]);
          sfx.payNote(r * 2);
        }
        await wait(75);
      }
      totalEl.textContent = points.toLocaleString();
      await wait(650);
      await showWin(fx, points, winName(points), () => game.onTotal(points));
    } finally {
      clearInterval(clock);
      music.stop();
      fx.stop();
      document.body.classList.remove('frenzying', 'frenzy-last');
      document.querySelectorAll('.storm, .storm-fx, .storm-hud, .storm-win, .storm-shout, .frenzy-flash').forEach(el => el.remove());
    }
  }

  return { place, done: play() };
}
