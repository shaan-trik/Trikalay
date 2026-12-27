// Several plans for the day, such as a usual day and a travel day. The one in use lies open in the plan itself
// (starts, yog, sleep); the others rest in `plans` until they are chosen.
import { minutesOf, practicesIn } from './breath.js';
import { DAY, basePlan, onDay } from './day.js';
import { TYPES, sleepOf, typeOf } from './shape.js';

export const FIRST = { id: 'usual', name: 'Usual day' };
const parts = ({ starts, yog, sleep }) => ({ starts, yog, sleep: sleep ?? null });

export const plansIn = (p) => (p.plans?.length ? p.plans : [FIRST]);
export const usingOf = (p) => plansIn(p).find((x) => x.id === p.using) || plansIn(p)[0];
const setUsing = (p, fn) => {
  const { id } = usingOf(p);
  return { ...p, using: id, plans: plansIn(p).map((x) => (x.id === id ? fn(x) : x)) };
};

// Which of these practices may be deleted. A locked plan keeps every practice it holds, and a locked practice stays too.
export function mayDrop(p, ids) {
  const locked = plansIn(p).filter((x) => x.lock).flatMap((x) => (x.id === usingOf(p).id ? p : x.day).yog.map((y) => ({ seq: y.seq, by: x.name })));
  const stays = ids.flatMap((id) => {
    const by = p.sequences.find((q) => q.id === id)?.lock ? 'itself' : locked.find((y) => y.seq === id)?.by;
    return by ? [{ id, by }] : [];
  });
  return { go: ids.filter((id) => !stays.some((x) => x.id === id)), stays };
}
export const dropPractices = (p, ids) => ({ ...p, sequences: p.sequences.filter((x) => !ids.includes(x.id)), yog: p.yog.filter((x) => !ids.includes(x.seq)) });

// A plan that has rested may name practices that were changed or deleted since. This brings it up to date.
export function freshen(p) {
  const yog = p.yog.flatMap((x) => {
    if (!x.seq) return [x];
    const q = p.sequences.find((y) => y.id === x.seq);
    return q ? [{ ...x, name: q.name, dur: practicesIn(q).length ? minutesOf(q, p.settle) : 1 }] : [];
  });
  return { ...p, yog };
}

export function usePlan(p, id) {
  const next = plansIn(p).find((x) => x.id === id);
  if (!next || id === usingOf(p).id) return p;
  const rested = setUsing(p, (x) => ({ ...x, day: parts(p) }));
  return freshen({ ...rested, ...parts(next.day), using: id, plans: rested.plans.map(({ day, ...x }) => (x.id === id ? x : { ...x, ...(day && { day }) })) });
}
// A copy keeps the ids of its items, so what is already done today stays done when the plan changes.
export function newPlan(p, id, name, empty) {
  const day = { starts: p.starts, yog: empty ? [] : p.yog, sleep: p.sleep };
  return usePlan({ ...p, using: usingOf(p).id, plans: [...plansIn(p), { id, name, day: parts(day) }] }, id);
}
export function dropPlan(p, id) {
  if (plansIn(p).length < 2) return p;
  const other = id === usingOf(p).id ? usePlan(p, plansIn(p).find((x) => x.id !== id).id) : p;
  return { ...other, plans: other.plans.filter((x) => x.id !== id) };
}
export const renamePlan = (p, name) => setUsing(p, (x) => ({ ...x, name }));
export const lockPlan = (p, lock) => setUsing(p, ({ lock: _l, ...x }) => ({ ...x, ...(lock && { lock }) }));

// One safe version for each plan, to come back to after trying things.
export const saveVersion = (p, on) => setUsing(p, (x) => ({ ...x, saved: { on, day: parts(p) } }));
export const goBack = (p) => {
  const { saved } = usingOf(p);
  return saved ? freshen({ ...p, ...parts(saved.day) }) : p;
};
export const changedSince = (p) => {
  const { saved } = usingOf(p);
  return !!saved && JSON.stringify(parts(freshen({ ...p, ...saved.day }))) !== JSON.stringify(parts(p));
};

// Where the 24 hours go. Minutes that two things share are counted once, and what is left is open time.
export function hoursOf(p) {
  const wake = onDay(p.starts[0], p.starts) + DAY;
  const line = basePlan(p.yog, p.starts).map((x) => ({ type: typeOf(x), start: x.start, end: x.end }));
  const sleep = sleepOf(p);
  if (sleep) line.push({ type: 'sleep', start: sleep.start, end: sleep.end });
  const sums = {};
  let end = -Infinity;
  for (const x of line.sort((a, b) => a.start - b.start)) {
    const to = Math.min(x.end, wake);
    sums[x.type] = (sums[x.type] || 0) + Math.max(0, to - Math.max(x.start, end));
    end = Math.max(end, to);
  }
  const used = Object.values(sums).reduce((a, n) => a + n, 0);
  return [
    { id: 'sadhana', name: 'Sadhana', min: sums.sadhana || 0 },
    ...TYPES.map((t) => ({ id: t.id, name: t.id === 'meal' ? 'Meals' : t.name, min: sums[t.id] || 0 })).filter((x) => x.min),
    ...(sleep ? [{ id: 'sleep', name: 'Sleep', min: sums.sleep }] : []),
    { id: 'open', name: 'Open time', min: DAY - used },
  ];
}
