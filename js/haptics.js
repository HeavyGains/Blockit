// Haptic taps. Android: the Vibration API. iPhone: Safari has no vibration
// API. From iOS 18 to 26.4, clicking a hidden "switch" checkbox from code gave
// one light system tap (iosTick below). Apple closed that in iOS 26.5: now a
// switch only taps when the finger itself taps it. So on newer iPhones the
// game moves (drag, drop, clears) can't be felt at all; tapHaptics() puts an
// invisible switch over every button so at least button taps give a tick.

let on = true;
let label = null;

export function setHapticsOn(value) {
  on = value;
  document.documentElement.classList.toggle('no-haptics', !value);
}

const isIPhone = typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

function iosTick() {
  try {
    if (!label) {
      label = document.createElement('label');
      label.setAttribute('aria-hidden', 'true');
      label.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      label.append(input);
      document.body.append(label);
    }
    label.click();
  } catch { /* no haptics */ }
}

const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

// An invisible label over the button, tied to a hidden switch. The finger's
// real tap lands on the label, which flips the switch (iPhone ticks) and the
// click still bubbles up to the button as usual.
function addTapSwitch(btn) {
  // A label would swallow a submit button's submit, so form buttons are skipped.
  if (btn.form || btn.querySelector(':scope > .tap-haptic')) return;
  const tap = document.createElement('label');
  tap.className = 'tap-haptic';
  tap.setAttribute('aria-hidden', 'true');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  input.addEventListener('click', e => e.stopPropagation());
  tap.append(input);
  if (getComputedStyle(btn).position === 'static') btn.style.position = 'relative';
  btn.append(tap);
}

export function tapHaptics() {
  if (!isIPhone || canVibrate) return;
  const scan = root => root.querySelectorAll('button').forEach(addTapSwitch);
  scan(document);
  // Sheets and lists build new buttons, and some buttons rewrite their text.
  new MutationObserver(list => {
    for (const m of list) {
      const own = m.target.closest?.('button');
      if (own) addTapSwitch(own);
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches('button')) addTapSwitch(n);
        scan(n);
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
}

// pattern: Android vibrate pattern (ms on, off, on...). taps: iPhone tap count.
function buzz(pattern, taps = 1, gap = 70) {
  if (!on) return;
  if (canVibrate) { try { navigator.vibrate(pattern); } catch { /* ignore */ } return; }
  for (let i = 0; i < taps; i++) {
    if (i === 0) iosTick(); else setTimeout(iosTick, i * gap);
  }
}

// Android durations are long enough to feel as a firm thump on most phones;
// very short buzzes (under ~20ms) barely move some motors.
export const haptic = {
  pick: () => buzz(22),
  // A light thump each time a dragged piece moves onto a new spot it fits.
  snap: () => buzz(16),
  place: () => buzz(38),
  // A rolling run of taps: 5 for one line, 2 more per extra line (up to 9).
  clear: n => {
    const taps = Math.min(5 + (n - 1) * 2, 9);
    buzz(Array.from({ length: taps * 2 - 1 }, (_, i) => (i % 2 ? 35 : 30)), taps, 50);
  },
  coin: () => buzz(24),
  combo: () => buzz([35, 40, 35, 40, 55], 3, 60),
  boom: () => buzz([90, 50, 150], 4, 55),
  fanfare: () => buzz([40, 60, 40, 60, 80], 3, 90),
  gameOver: () => buzz([80, 90, 150], 2, 160),
};
