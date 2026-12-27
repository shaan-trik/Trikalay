// Laying the rest of today again, when one rises late, loses an hour or has a heavy day. Pure logic, used by Abhyas and the tests.
//
// Everything in the day has a weight the person gives it: A is crucial, B is important, C is good to do.
// Free time gives first. Then C rests, only as much as is needed. B rests only when no C is left. A stays.
// A practice is never cut short: it keeps its whole length or it rests. The plan itself is never touched, only `day.live`.
import { DAY, hhmm, livePlan, onDay, praharAt } from './day.js';
import { isDoing, isDone, moved } from './follow.js';
import { sleepOf, typeOf } from './shape.js';

export const TIERS = [
  { id: 'A', name: 'Crucial', about: 'It happens, whatever the day brings' },
  { id: 'B', name: 'Important', about: 'It rests only on a very tight day' },
  { id: 'C', name: 'Good to do', about: 'It rests first when time is short' },
];
// Until the person says otherwise, sadhana and meals are crucial, and free hours are good to do.
export const tierOf = (x) => x.t || { sadhana: 'A', meal: 'A', leisure: 'C' }[typeOf(x)] || 'B';
const rank = (x) => ({ A: 1, B: 2, C: 3 })[tierOf(x)];
export const LATE = 20; // minutes that something crucial may be late before other things give way
const SHORTEST = 5;

const round = (m) => Math.ceil(m / 5) * 5;
const after = (want, cur) => (cur <= want ? want : round(cur)); // its own time, or the next round one

// Put a run of things between `cur` and `end`. Those that may get shorter give time, the least important and latest first.
function place(run, cur, end) {
  const len = Object.fromEntries(run.map((x) => [x.id, x.len]));
  const lay = () => {
    let c = cur;
    const out = run.map((x) => {
      const s = after(x.want, c);
      c = s + len[x.id];
      return { ...x, s, f: c };
    });
    return { out, over: c - end };
  };
  let now = lay();
  const givers = run.map((x, i) => [x, i]).filter(([x]) => x.least < x.len).sort(([a, i], [b, j]) => rank(b) - rank(a) || j - i);
  for (const [x] of givers) {
    if (now.over <= 0) break;
    len[x.id] = x.len - Math.min(x.len - x.least, round(now.over));
    const next = lay();
    if (next.over < now.over) now = next;
    else len[x.id] = x.len;
  }
  return now.over > 0 && run.length ? null : now.out;
}

// The whole line, in its order, up to the wall. What stays at its time cuts it into runs.
function fit(items, from, wall) {
  const out = [];
  const gone = [];
  let cur = from;
  let run = [];
  const close = (end) => {
    const off = [];
    let done = place(run, cur, end);
    while (!done) {
      const left = run.filter((x) => !off.includes(x));
      const order = left.toSorted((a, b) => rank(b) - rank(a) || !!a.seq - !!b.seq || b.least - a.least);
      // The least important goes, and among those the one that makes enough room.
      const like = order.filter((x) => rank(x) === rank(order[0]) && !x.seq === !order[0].seq);
      off.push(like.find((x) => place(left.filter((y) => y !== x), cur, end)) || like[0]);
      done = place(run.filter((x) => !off.includes(x)), cur, end);
    }
    out.push(...done);
    return run.filter((x) => off.includes(x));
  };
  for (const x of items) {
    if (!x.pin) {
      run.push(x);
      continue;
    }
    run = close(x.want).map((y) => ({ ...y, want: 0 })); // what found no room before it comes after it
    out.push({ ...x, s: x.want, f: x.want + x.len });
    cur = Math.max(cur, x.want + x.len);
  }
  gone.push(...close(wall));
  return { out, gone };
}

// Where the day has to end: at sleep, or a little later when the person says so.
export function wallOf(plan, base, later = 0) {
  const end = onDay(plan.starts[0], plan.starts) + DAY;
  const last = Math.max(sleepOf(plan)?.start ?? end, ...base.map((x) => x.end));
  return Math.min(end, last + later);
}

// `how` may hold:
//   from    when the next thing can begin
//   all     nothing has passed yet, such as on waking
//   cut     what is going on by the plan, but was not begun, may move as well
//   shift   every usual time moves by this much, the end of the day too
//   later   minutes given by going to sleep later
//   level   0 just enough (usual) | 1 only A | 2 A and B | 3 keep all
//   keep    ids that must not rest
//   put     ids whose time went by, and that want a new place today
export function refit({ plan, base, day, min, how = {} }) {
  const changes = day.live || {};
  const end = onDay(plan.starts[0], plan.starts) + DAY;
  const live = livePlan(base, changes, end, min);
  const seen = new Map(live.map((x) => [x.id, x]));
  const keep = new Set(how.keep);
  const put = new Set(how.put);
  const shift = how.shift || 0;
  let from = Math.max(min, how.from ?? min);
  const free = [];
  const taken = [...live]; // to find an empty hour for what comes back
  for (const x of base) {
    const c = changes[x.id] || {};
    const l = seen.get(x.id) || { ...x, start: c.want ?? x.start, end: (c.want ?? x.start) + x.dur };
    const own = put.has(x.id) || keep.has(x.id);
    if (c.skip && !c.rest && !own) continue; // left out by hand
    if (isDone(x, day)) continue;
    if (isDoing(x, day, min)) {
      from = Math.max(from, l.end);
      continue;
    }
    if (x.pin && l.start < from) {
      from = Math.max(from, l.end);
      continue;
    }
    if (!how.all && !own && l.end <= min) continue; // its time went by
    if (!how.all && !how.cut && !own && !x.seq && l.start < min) {
      from = Math.max(from, l.end);
      continue;
    }
    const hand = c.laid ? c.want : c.at;
    const len = x.dur + (c.laid ? 0 : c.more || 0);
    let want = put.has(x.id) ? 0 : (hand ?? x.start) + (x.pin ? 0 : shift);
    let at = put.has(x.id) ? from : l.start + (seen.has(x.id) ? 0 : shift);
    if (put.has(x.id) || (keep.has(x.id) && !seen.has(x.id))) {
      const gap = gapFor(taken, len, Math.max(from, want), wallOf(plan, base)) ?? gapFor(taken, len, from, wallOf(plan, base));
      if (gap != null) {
        want = gap;
        at = gap;
        taken.push({ start: gap, end: gap + len });
      }
    }
    free.push({ ...x, hand, len, want, now: at, least: x.seq || x.pin ? len : Math.min(len, c.flex ? SHORTEST : x.least || len) });
  }
  free.sort((a, b) => a.now - b.now || a.start - b.start);
  const wall = Math.min(end, wallOf(plan, base, (how.later || 0) + shift));

  const lay = (off, whole) => {
    const r = fit(free.filter((x) => !off.has(x.id)).map((x) => (whole ? { ...x, least: x.len } : x)), from, wall);
    const late = r.out.filter((x) => tierOf(x) === 'A' && x.want >= from && x.s - x.want > LATE);
    return {
      ...r, off, ok: !r.gone.length && !late.length, tight: r.gone.find((x) => tierOf(x) === 'A') || late[0] || r.gone[0],
      cost: r.gone.reduce((n, x) => n + (tierOf(x) === 'A' ? 1e5 : 1e3), 0) + late.reduce((n, x) => n + x.s - x.want, 0),
    };
  };
  // Whole lengths first. Only if that does not fit may the tasks that can get shorter do so.
  const best = (off) => {
    const r = lay(off, true);
    return r.ok ? r : lay(off, false);
  };
  const ids = (n) => free.filter((x) => rank(x) === n && !keep.has(x.id)).sort((a, b) => !!a.seq - !!b.seq || b.start - a.start).map((x) => x.id);
  const all = best(new Set());
  const { level = 0 } = how;
  let r;
  if (level === 3) r = all;
  else if (level) r = best(new Set([...ids(3), ...(level < 2 ? ids(2) : [])]));
  else {
    // When even A alone can't keep its hours, nothing more rests than what really helps it.
    const floor = best(new Set([...ids(3), ...ids(2)]));
    const good = (q) => q.ok || (!floor.ok && q.cost <= floor.cost + LATE);
    const enough = (base_, list) => {
      const off = new Set(base_);
      let q = best(new Set(off));
      for (const id of list) {
        if (good(q)) break;
        off.add(id);
        q = best(new Set(off));
      }
      // Whatever turned out not to be needed comes back.
      if (good(q)) for (const id of list.filter((y) => off.has(y))) {
        const less = new Set([...off].filter((y) => y !== id));
        const w = best(less);
        if (good(w)) {
          off.delete(id);
          q = w;
        }
      }
      return q;
    };
    r = good(all) ? all : enough([], ids(3));
    if (!good(r)) {
      r = enough(ids(3), ids(2));
      // B rests, so no C may take its hours. A C that can stay at its own time, far from the trouble, still does.
      for (const id of ids(3)) {
        const w = best(new Set([...r.off].filter((y) => y !== id)));
        const x = w.out.find((y) => y.id === id);
        if (x && x.s === x.want && good(w) && w.gone.length <= r.gone.length) r = w;
      }
    }
  }

  // Before anything important rests, it may take an empty hour later in the day.
  if (level !== 1) {
    const held = live.filter((x) => x.end > from && !free.some((y) => y.id === x.id));
    const homeless = free.filter((x) => rank(x) < 3 && !r.out.some((y) => y.id === x.id)).sort((a, b) => rank(a) - rank(b) || !!b.seq - !!a.seq || a.start - b.start);
    for (const x of homeless) {
      const s = gapFor([...held, ...r.out.map((y) => ({ start: y.s, end: y.f }))], x.len, Math.max(from, x.start), wall);
      if (s != null) r = { ...r, out: [...r.out, { ...x, s, f: s + x.len }], gone: r.gone.filter((y) => y.id !== x.id) };
    }
  }

  const next = { ...changes };
  for (const x of free) {
    const { at: _at, more: _more, laid: _laid, want: _want, rest: _rest, skip: _skip, ...c } = changes[x.id] || {};
    const y = r.out.find((z) => z.id === x.id);
    if (!y) next[x.id] = { ...c, skip: true, rest: true, ...(x.hand != null && { want: x.hand }) };
    else {
      const less = y.f - y.s - x.dur;
      if (y.s !== x.start || x.hand != null || less) next[x.id] = { ...c, at: y.s, laid: true, ...(x.hand != null && { want: x.hand }), ...(less && { more: less }) };
      else if (Object.keys(c).length) next[x.id] = c;
      else delete next[x.id];
    }
  }
  const then = livePlan(base, next, end, min);
  const resting = free.filter((x) => !r.out.some((y) => y.id === x.id));
  return {
    changes: next, live: then, moves: moved(live, then).filter((m) => !resting.some((x) => x.id === m.id)),
    resting: resting.filter((x) => r.off.has(x.id)), gone: r.gone,
    // Why something has to give way: the first crucial thing that would come late, or not at all, if all stayed.
    why: all.ok ? null : { name: all.tight.name, at: all.tight.s ?? null },
    has: { B: ids(2).length > 0, C: ids(3).length > 0 }, wall,
  };
}

// The first free place for something that takes `len` minutes, or null.
export function gapFor(live, len, from, wall) {
  let c = round(from);
  for (const x of live.filter((y) => y.end > from).sort((a, b) => a.start - b.start)) {
    if (x.start - c >= len) return c;
    c = Math.max(c, round(x.end));
  }
  return wall - c >= len ? c : null;
}
// Something that is only in today. With a time of its own it stays there.
export const onlyToday = (plan, { id, name, dur, t, type, at }, min) => ({ id, name, dur, t, type, extra: true, at: hhmm(at), prahar: praharAt(at, plan.starts), ...(min && { pin: true }) });

// Nothing was begun or done yet, and the first thing of the day already waits: then the day may begin from now.
export const HOURS = 6;
export function roseLate(live, day, min) {
  if (day.up != null || !live.length) return 0;
  if (live.some((x) => isDone(x, day) || day.live?.[x.id]?.s != null || day.live?.[x.id]?.laid)) return 0;
  const late = min - live[0].start;
  return late > SHORTEST && late < HOURS * 60 ? late : 0;
}
