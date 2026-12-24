// Online scoreboard: sends scores to a small Supabase table and reads the
// best per player and mode back. Scores wait in an outbox (saved on the phone)
// until they're sent, so playing offline loses nothing.
import { ONLINE } from './config.js?v=91';

export const online = () => Boolean(ONLINE.url && ONLINE.key);

const OUTBOX = 'blockit.outbox';
const read = () => { try { return JSON.parse(localStorage.getItem(OUTBOX)) || []; } catch { return []; } };
const write = list => { try { localStorage.setItem(OUTBOX, JSON.stringify(list)); } catch { /* full or private */ } };

function headers(extra = {}) {
  // New publishable keys (sb_publishable_...) go in the apikey header only;
  // an old anon key is a JWT and is also sent as the bearer token.
  const auth = ONLINE.key.startsWith('eyJ') ? { Authorization: `Bearer ${ONLINE.key}` } : {};
  return { apikey: ONLINE.key, ...auth, 'Content-Type': 'application/json', ...extra };
}

// Queue a score: { player, mode, score, day? }. Only the highest waiting
// score per player and mode (and day) is kept.
export function queueScore(entry) {
  if (!online() || !entry.score) return;
  const same = e => e.player === entry.player && e.mode === entry.mode && (e.day || null) === (entry.day || null);
  const list = read();
  const old = list.find(same);
  if (old && old.score >= entry.score) return;
  write([...list.filter(e => !same(e)), { ...entry, day: entry.day || null }]);
  scheduleFlush();
}

let timer = null;
function scheduleFlush(ms = 4000) {
  clearTimeout(timer);
  timer = setTimeout(flush, ms);
}

export async function flush() {
  if (online() && readPlays().length) {
    try { await flushPlays(); } catch { scheduleFlush(30000); }
  }
  const list = read();
  if (!online() || !list.length) return;
  try {
    const res = await fetch(`${ONLINE.url}/rest/v1/scores`, {
      method: 'POST',
      headers: headers({ Prefer: 'return=minimal' }),
      body: JSON.stringify(list),
    });
    let sent = list;
    if (res.status === 400 && list.length > 1) {
      // The server turned the batch down (e.g. a mode it doesn't know yet):
      // send one at a time so the rest still get through.
      sent = [];
      for (const e of list) {
        const one = await fetch(`${ONLINE.url}/rest/v1/scores`, {
          method: 'POST', headers: headers({ Prefer: 'return=minimal' }), body: JSON.stringify([e]),
        });
        if (one.ok) sent.push(e);
      }
      if (sent.length < list.length) scheduleFlush(30000);
    } else if (!res.ok) throw new Error(res.status);
    // Drop what was sent; keep anything queued meanwhile.
    write(read().filter(e => !sent.some(s => s.player === e.player && s.mode === e.mode && s.day === e.day && s.score === e.score)));
  } catch {
    scheduleFlush(30000); // offline or server trouble: try again later
  }
}

// { bests: { mode: { player: best } }, today: { duel mode: { player: score } } }
export async function fetchBoard(day) {
  if (!online()) return null;
  await flush();
  const get = async q => {
    const res = await fetch(`${ONLINE.url}/rest/v1/${q}`, { headers: headers() });
    if (!res.ok) throw new Error(res.status);
    return res.json();
  };
  const [best, today] = await Promise.all([
    get('best_scores?select=player,mode,best'),
    get(`scores?select=player,mode,score&mode=like.daily*&day=eq.${day}`),
  ]);
  const bests = {};
  for (const { player, mode, best: b } of best) (bests[mode] ||= {})[player] = b;
  const todayBest = {};
  for (const { player, mode, score } of today) {
    const m = (todayBest[mode] ||= {});
    m[player] = Math.max(m[player] || 0, score);
  }
  return { bests, today: todayBest };
}

// ---------- Popular styles and modes ----------
// One row per game started: { player, style, mode }. They wait in their own
// outbox, like scores. Until the plays table exists on the server they just
// wait (the newest 300 are kept).
const PLAYS = 'blockit.plays.outbox';
const readPlays = () => { try { return JSON.parse(localStorage.getItem(PLAYS)) || []; } catch { return []; } };
const writePlays = list => { try { localStorage.setItem(PLAYS, JSON.stringify(list.slice(-300))); } catch { /* full or private */ } };

export function queuePlay(entry) {
  if (!online()) return;
  writePlays([...readPlays(), entry]);
  scheduleFlush();
}

async function flushPlays() {
  const list = readPlays();
  if (!online() || !list.length) return;
  const res = await fetch(`${ONLINE.url}/rest/v1/plays`, {
    method: 'POST', headers: headers({ Prefer: 'return=minimal' }), body: JSON.stringify(list),
  });
  if (!res.ok) throw new Error(res.status);
  writePlays(readPlays().slice(list.length)); // keep anything queued meanwhile
}

// [{ kind: 'style' | 'mode', name, plays, week }], most played first.
export async function fetchPopular() {
  if (!online()) return null;
  await flush();
  const res = await fetch(`${ONLINE.url}/rest/v1/play_counts?select=kind,name,plays,week&order=plays.desc`, { headers: headers() });
  if (!res.ok) throw new Error(res.status);
  return res.json();
}

// Send whatever is waiting when the app goes to the background.
addEventListener('pagehide', () => { if (read().length || readPlays().length) flush(); });
if (online()) scheduleFlush(1500);
