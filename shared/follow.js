// Following the day: what is in front of the person now, what a change would move, and the way out when time runs short.
// Pure logic, used by Abhyas and the tests. `changes` is what is kept for today, `day.live`.
import { DAY, OVER, clock, lasting, livePlan, onDay } from './day.js';

export const isDone = (x, day) => day.live?.[x.id]?.f != null || day.yog?.[x.id] != null;

// Begun and not finished. Something left unmarked for too long is not "going on" any more.
export const isDoing = (x, day, min) => {
  const c = day.live?.[x.id];
  return c?.s != null && !isDone(x, day) && min < c.s + x.dur + (c.more || 0) + OVER;
};

// The one thing to show, and how it stands:
//   doing | now | next | open (a practice whose time went by) | rest (the day is over)
// `waits`: a practice from an earlier part of the day is shown before the next one, for whoever follows only the sadhana.
// Sadhana comes first: a practice still open in this part of the day stays in front of its tasks, except a fixed one.
export function inFront(live, day, min, { bed = Infinity, here, waits } = {}) {
  const left = live.filter((x) => !isDone(x, day));
  const doing = left.filter((x) => isDoing(x, day, min)).sort((a, b) => day.live[b.id].s - day.live[a.id].s)[0];
  const open = left.filter((x) => x.seq && x.end <= min && x !== doing);
  const pick = (x, how) => ({ x, how, open: open.filter((y) => y !== x) });
  if (doing) return pick(doing, 'doing');
  const due = left.filter((x) => x.start <= min && x.end > min);
  const now = due.find((x) => x.seq) || due.at(-1);
  if (now?.seq || now?.pin) return pick(now, 'now');
  if (min >= bed) return { x: null, how: 'rest', open };
  const late = open.find((x) => x.prahar === here) || (waits && open[0]);
  if (late) return pick(late, 'open');
  if (now) return pick(now, 'now');
  const next = left.find((x) => x.start > min);
  if (next) return pick(next, 'next');
  return open.length ? pick(open[0], 'open') : { x: null, how: 'rest', open };
}

// Beginning one thing ends whatever was still going on.
export function start(changes, live, day, id, min) {
  const next = { ...changes };
  for (const x of live) if (x.id !== id && isDoing(x, day, min)) next[x.id] = { ...next[x.id], f: Math.max(next[x.id].s, min) };
  const { f: _f, at: _at, skip: _skip, rest: _rest, laid: _laid, want: _want, ...mine } = next[id] || {};
  return { ...next, [id]: { ...mine, s: min } };
}
// Finished. If it was begun here, the real time counts. If not, we only know that it happened in its own time.
export function finish(changes, x, min) {
  const c = changes[x.id] || {};
  return { ...changes, [x.id]: c.s != null ? { ...c, f: Math.max(c.s, min) } : { ...c, s: Math.min(x.start, min), f: Math.min(x.end, Math.max(min, x.start)) } };
}

// What a change moves, in words, before anything is changed. The item itself is left out.
export function moved(before, after, id) {
  return before.filter((x) => x.id !== id && !x.real).flatMap((a) => {
    const b = after.find((x) => x.id === a.id);
    if (!b) return [{ id: a.id, name: a.name, text: 'left out today' }];
    const less = a.end - a.start - (b.end - b.start);
    if (less > 0) return [{ id: a.id, name: a.name, text: `${lasting(less)} shorter` }];
    return a.start !== b.start ? [{ id: a.id, name: a.name, text: `at ${clock(b.start)}` }] : [];
  });
}

// Something now runs into a fixed time, or past the end of the day. Who could give the time?
// The nearest task before it gives only what is needed, then the next one too. A practice is never cut.
export const SHORTEST = 5;
export function wayOut(base, changes, end, min) {
  const live = livePlan(base, changes, end, min);
  const stuck = live.find((x) => x.clash > 0);
  if (!stuck) return null;
  const wall = stuck.pin ? { name: stuck.name, at: stuck.start } : { name: 'the end of your day', at: end };
  const could = live.filter((x) => (x === stuck || x.was < stuck.was) && !x.real && !x.seq && !x.pin && x.end > min).reverse();
  const overIn = (c) => livePlan(base, c, end, min).find((x) => x.id === stuck.id)?.clash || 0;
  let next = changes;
  let left = stuck.clash;
  for (const x of could) {
    const c = next[x.id] || {};
    const stays = x.end - x.start - left >= SHORTEST;
    const tried = { ...next, [x.id]: stays ? { ...c, more: (c.more || 0) - left } : { ...c, skip: true } };
    const now = overIn(tried);
    if (now >= left) continue; // free time after it already took the delay, so this would not help
    next = tried;
    left = now;
    if (!left) break;
  }
  if (left || livePlan(base, next, end, min).some((x) => x.clash > 0)) return { stuck, wall, over: stuck.clash, next: null, gives: [] };
  const gives = moved(live, livePlan(base, next, end, min)).filter((m) => next[m.id] !== changes[m.id]);
  const [one] = gives;
  return { stuck, wall, over: stuck.clash, next, gives, label: gives.length > 1 ? `Shorten ${gives.length} tasks` : one.text === 'left out today' ? `Leave out ${one.name}` : `Make ${one.name} ${one.text}` };
}

// The three arcs of the day circle, and whether each is lit: every practice in it lived, at least partly.
export function arcs(plan, live, day) {
  const mins = plan.starts.map((t) => onDay(t, plan.starts));
  return mins.map((from, i) => {
    const sits = live.filter((x) => x.prahar === i && x.seq);
    const kept = sits.filter((x) => day.yog?.[x.id] > 0).length;
    return { from, to: i < 2 ? mins[i + 1] : mins[0] + DAY, sits: sits.length, kept, lit: sits.length > 0 && kept === sits.length };
  });
}
