// Levels, streaks and "better than yesterday". Pure logic.
import { addDays } from './day.js';

export const LEVELS = [
  { v: 0, name: 'Slipped' },
  { v: 1, name: 'Partly' },
  { v: 2, name: 'Mostly' },
  { v: 3, name: 'Fully' },
];
export const PATHS = ['gyan', 'yog', 'charya'];

// How fully one path was lived on a day: 0 to 100, or null when nothing was marked or chosen.
export function scoreOf(marks, ids) {
  if (!ids.length || !marks) return null;
  const given = ids.filter((id) => marks[id] != null);
  if (!given.length) return null;
  return Math.round((ids.reduce((a, id) => a + (marks[id] ?? 0), 0) / (ids.length * 3)) * 100);
}
// The day keeps the ids that were chosen then, so changing the plan later does not rewrite the past.
export const dayScore = (day, path) => scoreOf(day?.[path], day?.chosen?.[path] || Object.keys(day?.[path] || {}));
export function wholeScore(day) {
  const s = PATHS.map((p) => dayScore(day, p)).filter((x) => x != null);
  return s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : null;
}

// A day counts when the person showed up: anything above Slipped. It asks for presence, not perfection.
export const showedUp = (day, path) => Object.values(day?.[path] || {}).some((v) => v > 0);
export function streak(days, key, paths, from) {
  const met = (k) => (!from || k >= from) && paths.every((p) => showedUp(days[k], p));
  let n = 0;
  for (let k = met(key) ? key : addDays(key, -1); met(k); k = addDays(k, -1)) n++;
  return n;
}
export function bestStreak(days, paths, from) {
  let best = 0;
  let run = 0;
  let prev = null;
  for (const k of Object.keys(days).sort()) {
    if ((from && k < from) || !paths.every((p) => showedUp(days[k], p))) continue;
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}
// Today beside the last day that was marked.
export function growth(days, key, score) {
  const now = score(days[key]);
  let before = null;
  for (let i = 1; i <= 14 && before == null; i++) before = score(days[addDays(key, -i)]);
  return { now, before, change: now != null && before != null ? now - before : null };
}
