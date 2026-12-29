// Keeps moving figures smooth. A device that cannot keep up draws the same figure with less detail, never with less motion.
// Sharpness is the last thing given up, and only a little: a soft picture looks broken, a few grains less nobody sees.
const LEVELS = [{ sharp: 1, share: 1 }, { sharp: 1, share: 0.7 }, { sharp: 1, share: 0.45 }, { sharp: 0.9, share: 0.3 }, { sharp: 0.8, share: 0.2 }];
const KEY = 'trikalay.detail.2'; // a new name, so a phone that was once marked slow starts sharp again
let level = 0; // known from the last time too, so the next figure starts right
try {
  level = Math.min(LEVELS.length - 1, Math.max(0, Number(localStorage.getItem(KEY)) - 1 || 0)); // one better is tried anew
} catch {
  /* it is found out again */
}

export const detail = () => LEVELS[level];

// Give it the length of every frame of the screen. It calls `change` when the detail changes.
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
      // Less detail did not help: the screen itself is slow, as in battery saving. Then one step less is enough.
      settled = true;
      go(Math.min(level, was + 1));
      return;
    }
    before = 0;
    slow = now > slowAt() ? slow + 1 : 0;
    if (slow < 2) return;
    if (pace > 30) { // a phone that cannot draw sixty a second first draws thirty, and keeps every grain
      pace = 30;
      slow = 0;
      wait = 5;
      return;
    }
    if (level === LEVELS.length - 1) return;
    slow = 1;
    before = now;
    was = level;
    go(Math.min(LEVELS.length - 1, level + (now > slowAt() * 4 ? 3 : now > slowAt() * 2 ? 2 : 1))); // far behind, so more steps at once
  };
}

// Drawing never takes the phone for itself. A picture is drawn sixty times a second, as long as the device keeps up with
// that; one that does not draws thirty, and thirty even pictures look calmer than sixty uneven ones. A device that needs
// long for each picture waits as long as it has drawn, so a tap is always answered at once. Every visit tries sixty again.
let pace = 60;
export const sharpest = 2; // as sharp as the eye can tell on a phone too; more points than this are only work
// Milliseconds a frame may take before it is felt. A screen that shows only thirty, as in battery saving, is slow for
// sixty pictures a second, and not for thirty.
const slowAt = () => (1000 / pace) * 1.4;
export function paced(draw) {
  let due = 0;
  let cost = 0;
  let took = 0; // by the picture that was drawn in the frame before this one
  let last = 0;
  let screen = 17; // how often this screen shows a picture, so a screen of thirty a second does not look slow
  return (now) => {
    const gap = now - last;
    if (last && gap < 100) screen += (gap - screen) * (gap < screen ? 0.5 : 0.02);
    if (took) { // the browser may need far longer to show a picture than it took to ask for it
      const all = gap > 1000 ? took : Math.max(took, gap - screen - 1);
      cost += (Math.min(all, 160) - cost) * 0.2;
      took = 0;
      if (cost > 9) due = Math.max(due, now + cost);
    }
    last = now;
    if (now < due - 4) return false;
    const from = performance.now();
    draw(now);
    took = Math.max(0.01, performance.now() - from);
    due = Math.max(due + 1000 / pace, now); // even steps, and what was missed is not made up for
    return true;
  };
}
