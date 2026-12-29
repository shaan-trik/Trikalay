// Keeps moving figures smooth. A device that cannot keep up draws the same figure with less detail, never with less motion.
const LEVELS = [{ sharp: 1, share: 1 }, { sharp: 0.75, share: 0.7 }, { sharp: 0.55, share: 0.45 }, { sharp: 0.45, share: 0.25 }, { sharp: 0.32, share: 0.18 }];
const SLOW = 24; // milliseconds a frame may take before it is felt
const KEY = 'trikalay.detail';
let level = 0; // known from the last time too, so the next figure starts right
try {
  level = Math.min(LEVELS.length - 1, Math.max(0, Number(localStorage.getItem(KEY)) - 1 || 0)); // one better is tried anew
} catch {
  /* it is found out again */
}

export const detail = () => LEVELS[level];

// Give it the length of every frame. It calls `change` when the detail changes.
export function steady(change) {
  let sum = 0;
  let count = 0;
  let wait = 40; // the page is still opening
  let slow = 0;
  let before = 0;
  let was = 0;
  let settled = false;
  const go = (to) => {
    level = to;
    try {
      localStorage.setItem(KEY, String(to));
    } catch {
      /* it lasts for this visit */
    }
    wait = 5;
    change();
  };
  return (ms) => {
    if (settled || ms > 400) return;
    wait -= Math.max(1, ms / 17);
    if (wait > 0) return;
    sum += ms;
    count += 1;
    if (count < 30 && sum < 700) return;
    const now = sum / count;
    sum = 0;
    count = 0;
    if (before && now > before * 0.9) {
      // Less detail did not help: the screen itself is slow, as in battery saving. Keep the full figure.
      settled = true;
      go(was);
      return;
    }
    before = 0;
    slow = now > SLOW ? slow + 1 : 0;
    if (slow < 2 || level === LEVELS.length - 1) return;
    slow = 1;
    before = now;
    was = level;
    go(Math.min(LEVELS.length - 1, level + (now > SLOW * 4 ? 3 : now > SLOW * 2 ? 2 : 1))); // far behind, so more steps at once
  };
}
