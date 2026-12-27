// Which picture a sitting shows at every moment. Pure logic, used by the player and the tests.
//
// Practices of one kind that follow one another are a row. While a practice runs its own figure is seen ('run'). When it
// ends we step back and see it take its place among the others of its row ('place'), and when the last one ends the row
// becomes one ('whole'). This happens in the quiet before the next practice, so it never adds a second to the day.
// After the very last practice there is time for all of it, and then the rows become one sitting ('sitting').
import { BLOCKS, blockOf } from './breath.js';

const PLACE = 5.5; // seconds to step back, look, and go to the next one
const LAST = 4; // the last of its row only takes its place
const WHOLE = 8;
const SITTING = 9;
const LINGER = 4; // a finished picture stays this long, if the quiet is long enough
const FADE = 0.9;
const PULSE = 2.4;
const MANY = 26; // fast breaths are many, and past this they no longer make a practice larger
const HURRY = 3; // under this no ending can be felt

const clamp = (x) => Math.min(1, Math.max(0, x));
const kindOf = (s) => (s.kind === 'visual' ? 'visual' : blockOf(s.kind).id);
export const figureName = (kind) => (kind === 'visual' ? 'Visualisation' : BLOCKS.find((b) => b.id === kind).name);

export function storyOf(steps) {
  const parts = [];
  const rows = [];
  let at = 0;
  for (const s of steps) {
    let p = parts[s.step];
    if (!p) {
      p = parts[s.step] = { name: s.name, kind: kindOf(s), begins: at, from: at, to: at, rounds: 1, steps: [] };
      if (steps.some((x) => x.step === s.step && x.k === 'fast')) p.fast = true;
      if (rows.at(-1)?.kind !== p.kind) rows.push({ kind: p.kind, parts: [] });
      p.row = rows.at(-1);
      p.k = p.row.parts.push(p) - 1;
      if (s.flower) Object.assign(p, { flower: s.flower, colour: s.colour });
    }
    if (s.k === 'settle') p.from = at + s.sec;
    else p.steps.push({ ...s, at });
    if (s.of) p.rounds = s.of;
    if (s.reps) p.breaths = s.reps * s.of;
    at += s.sec;
    p.to = at;
  }
  for (const r of rows) {
    // Counted in rounds when all of them are, and in minutes when not.
    const counted = r.parts.every((p) => p.rounds > 1);
    r.all = r.parts.map((p) => ({ rounds: p.rounds, amount: p.breaths ? Math.min(MANY, p.breaths) : counted || r.kind === 'pranayam' ? p.rounds : Math.max(0.5, (p.to - p.from) / 60), flower: p.flower, colour: p.colour, ...(p.fast && { fast: true }) }));
  }
  return { parts, rows, total: at, closing: LAST + WHOLE + (rows.length > 1 ? SITTING : 0) };
}

const base = (p) => ({ kind: p.kind, k: p.k, n: p.row.parts.length, rounds: p.rounds, all: p.row.all, part: p, alpha: 1 });
const ended = (p, phase, x) => ({ ...base(p), phase, p: clamp(x), u: 1, r: p.rounds - 1, ru: 1, flash: 0 });
function running(p, t) {
  const m = { ...base(p), phase: 'run', p: 0, u: clamp((t - p.from) / (p.to - p.from)), r: 0, ru: 0, flash: 0 };
  if (p.rounds < 2 || t <= p.from) return m;
  let last = null; // when the last round ended
  for (const s of p.steps) {
    if (s.at > t) break;
    if (!s.n) continue;
    if (s.n - 1 > m.r) last = m.end;
    m.r = s.n - 1;
    m.ru = clamp((t - s.at) / s.sec);
    m.end = s.at + s.sec;
  }
  if (t >= m.end) last = m.end; // in the rest after it
  if (last != null) m.flash = Math.sin(Math.PI * clamp((t - last) / PULSE));
  return m;
}
const closed = (p, x, len) => {
  const cut = Math.min(LAST, len / 3);
  return x < cut ? ended(p, 'place', x / cut) : ended(p, 'whole', (x - cut) / Math.min(WHOLE, len - cut));
};

// On the card, before it begins: the first practice as it will look on its way. The ball of breath only waits.
export const openingOf = ({ parts: [p] }) => running(p, p.kind === 'pranayam' ? 0 : p.from + (p.to - p.from) * 0.55);

// `t` in seconds from the beginning of the sitting. It goes on past the end, as long as `closing`.
export function momentAt({ parts, rows, total }, t) {
  if (t >= total) {
    const x = t - total;
    const whole = LAST + WHOLE;
    const p = parts.at(-1);
    if (rows.length < 2) return closed(p, x, whole);
    if (x < whole) return { ...closed(p, x, whole), alpha: clamp((whole - x) / FADE) };
    return { phase: 'sitting', kinds: rows.map((r) => r.kind), p: clamp((x - whole) / (SITTING - 1)), alpha: clamp((x - whole) / FADE) };
  }
  const i = Math.max(0, parts.findLastIndex((p) => p.begins <= t));
  const p = parts[i];
  const before = parts[i - 1];
  if (!before) return running(p, t);
  const quiet = p.from - p.begins;
  const x = t - p.begins;
  // The ending may run into the first seconds of what comes next, but never over the live breath.
  const room = quiet < HURRY && p.kind !== 'pranayam' ? Math.min(HURRY, (p.to - p.begins) / 2) : quiet;
  if (before.row === p.row) {
    const len = Math.min(PLACE, room);
    return x < len ? ended(before, 'place', x / len) : running(p, t);
  }
  const len = Math.min(LAST + WHOLE, room * 0.85);
  const turn = Math.min(len + LINGER, room * 0.85); // from here the next figure is seen
  const fade = Math.min(FADE, room * 0.1);
  if (x >= turn) return { ...running(p, t), alpha: clamp((x - turn) / fade) };
  const m = len < 6 ? ended(before, 'place', x / len) : closed(before, x, len);
  return { ...m, alpha: clamp((turn - x) / fade) };
}
