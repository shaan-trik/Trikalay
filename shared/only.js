// Two ways to live Abhyas: the whole day with its times, or only one's sadhana. Pure logic, used by the site and the tests.
//
// plan.follow   'day' or 'sadhana', a lasting choice. Without one, a plan follows the whole day.
// day.follow    the same, for this one day only.
// plan.only     the chosen practices, { id, seq, prahar, at?, note?, in? }. `at` is a wish and never makes anything late.
//               `in` says it has had its place in the whole day, so going back does not put it there a second time.
// The day in `plan.yog` is never touched by living only one's sadhana, and an id means the same practice in both.
import { minutesOf, practicesIn } from './breath.js';
import { DAY, isTime, onDay } from './day.js';
import { isDoing, isDone } from './follow.js';
import { usingOf } from './plans.js';

export const followOf = (plan, day) => day?.follow || plan.follow || 'day';
// Asked once, at the start: not of someone who has chosen, or who already lives a sankalp.
export const asks = (plan) => !plan.follow && !plan.sankalps?.length;

const fromDay = ({ id, seq, prahar, at, pin, note }) => ({ id, seq, prahar, in: true, ...(pin && { at }), ...(note && { note }) });
const kept = (plan) => plan.only || plan.yog.filter((x) => x.seq).map(fromDay);

// The chosen practices in the order of the day, each with its name and length as they are now.
export function onlyOf(plan) {
  return kept(plan).flatMap((x) => {
    const q = plan.sequences.find((y) => y.id === x.seq);
    const parts = q ? practicesIn(q).length : 0;
    return q ? [{ ...x, name: q.name, dur: parts ? minutesOf(q, plan.settle) : 1, ...(!parts && { empty: true }) }] : [];
  }).sort((a, b) => a.prahar - b.prahar);
}
// The whole day. Lived for one day only, it also takes in what was added to the sadhana and has no place in it yet.
export function wholeOf(plan) {
  if (plan.follow !== 'sadhana') return plan.yog;
  return [...plan.yog, ...onlyOf(plan).filter((x) => !x.in && !x.empty && !plan.yog.some((y) => y.id === x.id))];
}
// The practices that count on a day, whichever way it is lived.
export const sitsOf = (plan, day) => (followOf(plan, day) === 'sadhana' ? onlyOf(plan).filter((x) => !x.empty) : wholeOf(plan).filter((x) => x.seq));
// Every practice of both ways, once.
export const allSits = (plan) => {
  const day = plan.yog.filter((x) => x.seq);
  return [...day, ...onlyOf(plan).filter((x) => !day.some((y) => y.id === x.id))];
};
export const sitOf = (plan, day, id) => sitsOf(plan, day).find((x) => x.id === id) || allSits(plan).find((x) => x.id === id);

// Today with only the sadhana in it. Without a time a practice stands at the opening of its prahar, and nothing pushes it on.
export function onlyNow(plan, day) {
  const base = sitsOf(plan, { follow: 'sadhana' }).map((x) => {
    const start = onDay(isTime(x.at) ? x.at : plan.starts[x.prahar], plan.starts);
    return { ...x, start, end: start + x.dur, was: start, timed: isTime(x.at) };
  });
  return { base, end: onDay(plan.starts[0], plan.starts) + DAY, live: base.filter((x) => !day.live?.[x.id]?.skip) };
}

// The one practice to show: doing | now | waits (from an earlier part of the day) | next | rest.
export function nextSit(live, day, min, here) {
  const left = live.filter((x) => !isDone(x, day));
  const doing = left.filter((x) => isDoing(x, day, min)).sort((a, b) => day.live[b.id].s - day.live[a.id].s)[0];
  const early = (x) => x.prahar > here || (x.timed && x.start > min);
  const waits = left.filter((x) => x !== doing && x.prahar < here && !early(x));
  const pick = (x, how) => ({ x, how, open: waits.filter((y) => y !== x) });
  if (doing) return pick(doing, 'doing');
  const now = left.find((x) => x.prahar === here && !early(x));
  if (now) return pick(now, 'now');
  if (waits.length) return pick(waits[0], 'waits');
  const next = left.filter(early).sort((a, b) => a.start - b.start)[0];
  return next ? pick(next, 'next') : { x: null, how: 'rest', open: [] };
}

/* ---- choosing and shaping ---- */
const set = (plan, only) => ({ ...plan, only });
export const followOnly = (plan, only) => ({ ...plan, follow: 'sadhana', only: only || kept(plan) });
// Back to the whole day. What was added meanwhile gets its place in it, once. A locked day takes nothing in.
export function followDay(plan) {
  const next = { ...plan, follow: 'day' };
  if (!plan.only || usingOf(plan).lock) return next;
  const fresh = onlyOf(plan).filter((x) => !x.in && !plan.yog.some((y) => y.id === x.id)).map(({ in: _in, empty: _empty, ...x }) => x);
  const placed = new Set([...fresh, ...plan.yog].map((x) => x.id));
  return { ...next, yog: [...plan.yog, ...fresh], only: plan.only.map((x) => (placed.has(x.id) ? { ...x, in: true } : x)) };
}
// What may be chosen: the practices already followed, those of the day, then any other the person has made.
export function choices(plan, id) {
  const mine = onlyOf(plan).filter((x) => !x.empty);
  const day = plan.yog.filter((x) => x.seq && !mine.some((y) => y.id === x.id)).map(fromDay);
  const used = new Set([...mine, ...day].map((x) => x.seq));
  const rest = plan.sequences.filter((q) => !used.has(q.id) && practicesIn(q).length).map((q) => ({ id: id(), seq: q.id, prahar: 0 }));
  return [...mine.map((x) => ({ ...x, on: true })), ...[...day, ...rest].map((x) => ({ ...x, ...onlyOf({ ...plan, only: [x] })[0], on: false }))].filter((x) => x.name && !x.empty);
}
export const bare = ({ id, seq, prahar, at, note, in: placed }) => ({ id, seq, prahar, ...(at && { at }), ...(note && { note }), ...(placed && { in: true }) });

export const addOnly = (plan, x) => set(plan, [...kept(plan), bare(x)]);
export const dropOnly = (plan, id) => set(plan, kept(plan).filter((x) => x.id !== id));
export const timeOnly = (plan, id, at) => set(plan, kept(plan).map(({ at: was, ...x }) => (x.id === id ? { ...x, ...(isTime(at) && { at }) } : { ...x, ...(was && { at: was }) })));
// Into another part of the day it goes last, and a time that belonged to the old part is let go.
export const toPrahar = (plan, id, prahar) => {
  const { at: _at, ...x } = kept(plan).find((y) => y.id === id);
  return set(plan, [...kept(plan).filter((y) => y.id !== id), { ...x, prahar }]);
};
export function nudgeOnly(plan, id, by) {
  const list = kept(plan);
  const x = list.find((y) => y.id === id);
  const same = list.filter((y) => y.prahar === x.prahar);
  const other = same[same.indexOf(x) + by];
  return other ? set(plan, list.map((y) => (y === x ? other : y === other ? x : y))) : plan;
}
