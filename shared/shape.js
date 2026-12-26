// Shaping the day plan: moving, timing, sleep, and clashes with a way out. Pure logic, used by Customise and the tests.
//
// One rule runs through all of it: a change moves only what the person moved. Items that simply follow one another
// close up around it, and anything else keeps the time it had.
import { DAY, PRAHARS, basePlan, beginAt, clashes, clock, hhmm, isTime, lasting, onDay, praharAt } from './day.js';

// What an item is for. Practices are sadhana by themselves; the rest is chosen by what the person adds.
export const TYPES = [
  { id: 'meal', name: 'Meal', about: 'Breakfast, lunch, dinner', first: 'Lunch', dur: 30 },
  { id: 'work', name: 'Work', about: 'A job, study, a class', first: 'Work', dur: 240 },
  { id: 'chore', name: 'Chores', about: 'Bath, travel, home', first: 'Bath', dur: 20 },
  { id: 'rest', name: 'Rest', about: 'A nap or a quiet hour', first: 'Rest', dur: 30 },
  { id: 'leisure', name: 'Leisure', about: 'Family, walks, reading', first: 'Free time', dur: 60 },
];
export const typeOf = (x) => (x.seq ? 'sadhana' : x.type || 'chore');

const timed = (x) => isTime(x.at);
const loose = ({ at: _at, pin: _pin, ...x }) => x; // follows the one before it
const strip = ({ start: _s, end: _e, ...x }) => x;
const startsAt = (x, min) => ({ ...x, at: hhmm(min) });
const count = (items, prahar) => items.filter((x) => x.prahar === prahar);
const byPrahar = (items) => PRAHARS.flatMap((_, p) => count(items, p));

// The item that follows straight after this one, if any.
function followerOf(items, id) {
  const same = count(items, items.find((x) => x.id === id).prahar);
  const next = same[same.findIndex((x) => x.id === id) + 1];
  return next && !timed(next) ? next : null;
}
const hold = (items, starts, follower) => {
  if (!follower) return items;
  const { start } = basePlan(items, starts).find((x) => x.id === follower.id);
  return items.map((x) => (x.id === follower.id ? startsAt(x, start) : x));
};

export const takeOut = (items, starts, id) => hold(items, starts, followerOf(items, id)).filter((x) => x.id !== id);

// Put an item into a prahar, at this place among the others there. It then follows the one before it.
export function moveTo(items, starts, id, prahar, index) {
  const x = items.find((y) => y.id === id);
  const from = count(items, x.prahar).findIndex((y) => y.id === id);
  if (x.prahar === prahar && from === index) return items;
  const others = count(items, prahar).filter((y) => y.id !== id);
  const passed = x.prahar === prahar ? others.slice(Math.min(from, index), Math.max(from, index)) : [];
  const follower = followerOf(items, id);
  let moved = loose({ ...x, prahar });
  let rest = items;
  const swapped = x.prahar === prahar && passed.every((y, i) => !timed(y) || (index < from && index === 0 && i === 0 && !y.pin));
  if (!swapped) rest = hold(items, starts, follower);
  else if (from === 0 && timed(x) && follower) rest = items.map((y) => (y.id === follower.id ? { ...y, at: x.at } : y)); // the chain still begins when it did
  else if (index === 0 && timed(others[0])) {
    moved = { ...moved, at: others[0].at };
    rest = items.map((y) => (y.id === others[0].id ? loose(y) : y));
  }
  const line = count(rest, prahar).filter((y) => y.id !== id).toSpliced(index, 0, moved);
  return PRAHARS.flatMap((_, p) => (p === prahar ? line : count(rest, p).filter((y) => y.id !== id)));
}

// Give an item its own time. Whatever was running at that time now follows it, unless it has a time of its own.
export function placeAt(items, starts, id, at, pin) {
  const min = onDay(at, starts);
  const x = { ...loose(items.find((y) => y.id === id)), at, ...(pin && { pin: true }), prahar: praharAt(min, starts) };
  const follower = followerOf(items, id);
  const held = hold(items, starts, follower);
  const line = basePlan(held, starts).filter((y) => y.id !== id);
  const i = line.findIndex((y) => y.end > min);
  const n = i < 0 ? line.length : i;
  const next = line[n];
  const rest = line.map((y) => (follower && next?.id === follower.id && y.id === next.id && y.prahar === x.prahar ? loose(y) : y));
  return byPrahar(rest.toSpliced(n, 0, x).map(strip));
}

// When a prahar begins at another time, what opens it moves with it. Items with a time of their own keep that time,
// go to the prahar they now fall in, and take along whatever follows them.
export const begin = (plan, prahar, at) => beginAll(plan, beginAt(plan.starts, prahar, at));
export function beginAll(plan, starts) {
  const runs = [];
  PRAHARS.forEach((_, p) => count(plan.yog, p).forEach((x, i) => {
    if (i && !timed(x)) return runs.at(-1).items.push(x);
    const start = onDay(timed(x) ? x.at : starts[p], starts);
    return runs.push({ start, prahar: timed(x) ? praharAt(start, starts) : p, items: [x] });
  }));
  runs.sort((a, b) => a.prahar - b.prahar || a.start - b.start);
  return { ...plan, starts, yog: runs.flatMap((r) => r.items.map((x) => ({ ...x, prahar: r.prahar }))) };
}

// Sleep closes the day. It ends when Pratah begins, so the day always adds up to 24 hours.
export function sleepOf(plan) {
  if (!plan.sleep) return null;
  const end = onDay(plan.starts[0], plan.starts) + DAY;
  return { id: 'sleep', name: 'Sleep', start: end - plan.sleep.dur, end, dur: plan.sleep.dur };
}
export const SHORTEST_SLEEP = 60;
export const sleepFrom = (plan, at) => {
  const wake = onDay(plan.starts[0], plan.starts) + DAY;
  return { ...plan, sleep: { dur: Math.min(960, Math.max(SHORTEST_SLEEP, wake - onDay(at, plan.starts))) } };
};

// Starting with this item, each one begins when the one before it ends. It stops at the first free time or fixed item.
export function pushFrom(items, starts, id) {
  const line = basePlan(items, starts);
  let end = -Infinity;
  let on = false;
  const next = line.map((x) => {
    const len = x.end - x.start;
    if (x.id === id) on = true;
    if (on && !x.pin && end > x.start) {
      const start = end;
      end = start + len;
      return { ...startsAt(x, start), prahar: praharAt(start, starts) };
    }
    if (on && x.id !== id && x.start >= end) on = false;
    end = Math.max(end, x.end);
    return x;
  });
  return byPrahar(next.map(strip));
}

// Every place where two things want the same time: which item it shows on, what is wrong, and one tap that puts it right.
export function troubles(plan) {
  const line = basePlan(plan.yog, plan.starts);
  const out = clashes(line).map(({ a, b, over }) => {
    const text = `${a.name} runs ${lasting(over)} into this`;
    const change = (yog) => (p) => ({ ...p, yog });
    if (!b.pin) return { id: b.id, text, fix: { label: `Start at ${clock(a.end)}`, change: change(pushFrom(plan.yog, plan.starts, b.id)) } };
    const before = line[line.indexOf(line.find((x) => x.id === a.id)) - 1];
    const from = b.start - (a.end - a.start);
    // Free time before it is used first; only then does a task get shorter.
    if (!a.pin && from >= (before?.end ?? onDay(plan.starts[0], plan.starts))) return { id: b.id, text, fix: { label: `Start ${a.name} at ${clock(from)}`, change: change(plan.yog.map((x) => (x.id === a.id ? { ...x, at: hhmm(from), prahar: praharAt(from, plan.starts) } : x))) } };
    if (!a.seq && a.dur - over >= 5) return { id: b.id, text, fix: { label: `Make ${a.name} ${lasting(a.dur - over)}`, change: change(plan.yog.map((x) => (x.id === a.id ? { ...x, dur: a.dur - over } : x))) } };
    return { id: b.id, text };
  });
  const sleep = sleepOf(plan);
  const last = line.reduce((m, x) => (!m || x.end > m.end ? x : m), null);
  if (sleep && last?.end > sleep.start) {
    const dur = sleep.end - last.end;
    out.push({
      id: 'sleep', text: `${last.name} runs ${lasting(last.end - sleep.start)} into your sleep`,
      ...(dur >= SHORTEST_SLEEP && { fix: { label: `Sleep at ${clock(last.end)}`, change: (p) => ({ ...p, sleep: { dur } }) } }),
    });
  }
  return out;
}
