// Jackpot mode rules, with no DOM (tested in tests/jackpot.test.js).
// Classic rules, but some blocks carry a gold coin. Clearing a coin drops it
// in the piggy bank. The fuller the bank, the likelier it bursts; a full bank
// always does. Coins are only ever earned by playing.

import { specialOf } from './logic.js?v=88';

export const COIN_CHANCE = 0.5;  // share of pieces that carry a coin
export const BANK_FULL = 12;     // a bank with this many coins always bursts
export const BANK_SAFE = 4;      // up to this many coins it never bursts
export const COIN_POINTS = 200;  // per coin in the bank when it bursts

// Put a coin on some pieces of a tray. Returns new piece objects.
export function addCoins(tray, rng = Math.random, chance = COIN_CHANCE) {
  return tray.map(p => (!p || rng() >= chance ? p
    : { ...p, special: { i: Math.floor(rng() * p.cells.length), s: 'coin' } }));
}

// The [row, col] of every coin among these cells ("r,c" keys, as in resolveClear's hit).
export function coinCells(board, hit) {
  return hit.map(k => k.split(',').map(Number)).filter(([r, c]) => specialOf(board[r][c]) === 'coin');
}

// How likely a bank holding this many coins is to burst after a deposit:
// 0 while nearly empty, climbing slowly and then fast, to 1 when full.
export function burstChance(coins) {
  if (coins >= BANK_FULL) return 1;
  if (coins <= BANK_SAFE) return 0;
  return ((coins - BANK_SAFE) / (BANK_FULL - BANK_SAFE)) ** 2 * 0.6;
}

// Drop n coins in the bank. Returns the coins now inside, and if it bursts,
// what it pays (the caller then empties the bank).
export function deposit(bank, n, rng = Math.random) {
  const coins = bank + n;
  const burst = n > 0 && rng() < burstChance(coins);
  return { coins, burst, points: burst ? coins * COIN_POINTS : 0 };
}
