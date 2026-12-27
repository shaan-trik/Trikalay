// A sankalp: the days a person gives themselves, and the paths they take into them. Pure logic.
// A routine is only a plan until its sankalp begins, so before that nothing is asked for, late or missed.
//
// plan.sankalps holds { id, paths, from, to, at?, joined?, ended?, lit? }, dates as day keys, both ends included.
//   at      the minute it began, when it began in the middle of its first day
//   joined  { path: date } for a path that came in later; its earlier days are not asked of it
//   ended   put down before its last day
//   trial   a short one, to see how it sits before a longer one
//   lit     how many days were lived, kept once it is closed so the old days need not be read again
import { addDays } from './day.js';
import { showedUp } from './track.js';

export const LENGTHS = [7, 21, 40, 90];
export const LONGEST = 366;

export const gapOf = (a, b) => Math.round((Date.parse(`${b}T00:00Z`) - Date.parse(`${a}T00:00Z`)) / 864e5);
export const lengthOf = (v) => gapOf(v.from, v.to) + 1;
export const lastDay = (from, n) => addDays(from, n - 1);
// Whole months from a date: from 5 January, one month ends on 4 February.
export function lastOfMonths(from, n) {
  const [y, m, d] = from.split('-').map(Number);
  const ends = new Date(y, m - 1 + n + 1, 0, 12).getDate();
  const next = new Date(y, m - 1 + n, Math.min(d, ends), 12);
  const key = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
  return d > ends ? key : addDays(key, -1);
}

export const stateOf = (v, key) => (!v || v.ended ? 'none' : key < v.from ? 'soon' : key > v.to ? 'over' : 'on');
const listOf = (plan) => plan.sankalps || [];

// The sankalp a path stands in today: the one going on, else the one about to begin, else the last one completed.
export function sankalpOf(plan, path, key) {
  const mine = listOf(plan).filter((v) => v.paths.includes(path) && !v.ended);
  const by = (s) => mine.findLast((v) => stateOf(v, key) === s);
  const v = by('on') || by('soon') || by('over') || null;
  return { v, state: stateOf(v, key) };
}

// A day is lit when every path that was in it by then was lived, at least partly.
export const askedOn = (v, key) => v.paths.filter((p) => !v.joined?.[p] || key >= v.joined[p]);
export const isLit = (v, days, key) => askedOn(v, key).every((p) => showedUp(days[key], p));
export function litDays(v, days, key) {
  if (v.lit != null) return v.lit;
  let n = 0;
  for (let k = v.from; k <= v.to && k <= key; k = addDays(k, 1)) if (isLit(v, days, k)) n++;
  return n;
}

// Close one the day before `on`. One that would have no day left never was. Its lit days are kept once they are all past.
const counted = (v, days, key) => (v.lit == null && v.to < key ? { ...v, lit: litDays(v, days, v.to) } : v);
const close = (v, days, on, key) => (v.from >= on ? [] : [counted({ ...v, to: addDays(on, -1) }, days, key)]);

// These paths move on to another sankalp from `on`. Until then nothing changes for them.
function leave(v, days, paths, on, key) {
  if (v.ended || v.to < on) return [counted(v, days, key)];
  const stay = v.paths.filter((p) => !paths.includes(p));
  return stay.length ? [{ ...v, paths: stay }] : close(v, days, on, key);
}
const shares = (v, paths) => v.paths.some((p) => paths.includes(p));

// Take a new one. Whatever its paths were in before goes on until the new one begins.
export function take(plan, days, next, key) {
  const kept = listOf(plan).flatMap((v) => (shares(v, next.paths) ? leave(v, days, next.paths, next.from, key) : [v]));
  return { ...plan, sankalps: [...kept, next] };
}
// One more path comes in, from today or from the first day if it has not begun.
export function join(plan, days, id, path, key) {
  const others = listOf(plan).flatMap((v) => (v.id !== id && v.paths.includes(path) ? leave(v, days, [path], key, key) : [v]));
  return { ...plan, sankalps: others.map((v) => (v.id !== id ? v : { ...v, paths: ORDER.filter((p) => p === path || v.paths.includes(p)), ...(key > v.from && { joined: { ...v.joined, [path]: key } }) })) };
}
const ORDER = ['gyan', 'yog', 'charya'];

const one = (plan, id, fn) => ({ ...plan, sankalps: listOf(plan).flatMap((v) => (v.id === id ? fn(v) : [v])) });
export const redate = (plan, id, dates) => one(plan, id, ({ at: _at, ...v }) => [{ ...v, ...(dates.from === undefined && _at != null && { at: _at }), ...dates }]);
export const beginNow = (plan, id, key, min) => one(plan, id, (v) => [{ ...v, from: key, to: lastDay(key, lengthOf(v)), at: min }]);
export const drop = (plan, id) => one(plan, id, () => []);
// Put down early. Today stays in it when it was already lived.
export const end = (plan, days, id, key) =>
  one(plan, id, (v) => close(v, days, isLit(v, days, key) ? addDays(key, 1) : key, key).map((x) => ({ ...x, ended: true, lit: litDays(x, days, x.to) })));

// On a first day begun in the middle, what the plan had before that moment was never asked for.
export const beforeBegan = (v, key, x) => v?.at != null && v.from === key && x.end <= v.at;

// Closed ones to look back on, newest first, and the first day still needed to count the open ones.
export const earlier = (plan, path, key) => listOf(plan).filter((v) => v.paths.includes(path) && (v.ended || v.to < key) && v !== sankalpOf(plan, path, key).v).reverse();
export const reach = (plan) => listOf(plan).filter((v) => v.lit == null).reduce((a, v) => (!a || v.from < a ? v.from : a), null);
