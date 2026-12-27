// The day and how it moves when life runs late. Pure logic, used by the site and by the tests.
//
// A day has three prahars. The person sets when each begins, and the day itself begins with Pratah,
// so the hours after midnight still belong to Ratri of the same day.
export const DAY = 1440;
export const PRAHARS = [
  { id: 'pratah', name: 'Pratah', sa: 'प्रातः', about: 'Your first part of the day', at: '05:00' },
  { id: 'madhyan', name: 'Madhyan', sa: 'मध्याह्न', about: 'Your middle part of the day', at: '12:00' },
  { id: 'ratri', name: 'Ratri', sa: 'रात्रि', about: 'Your last part of the day', at: '18:00' },
];

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isTime = (t) => typeof t === 'string' && TIME.test(t);
export const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const wrap = (m) => ((Math.round(m) % DAY) + DAY) % DAY;
export const hhmm = (m) => `${String(Math.floor(wrap(m) / 60)).padStart(2, '0')}:${String(wrap(m) % 60).padStart(2, '0')}`;
export function clock(m) {
  const x = wrap(m);
  return `${Math.floor(x / 60) % 12 || 12}:${String(x % 60).padStart(2, '0')} ${x < 720 ? 'AM' : 'PM'}`;
}
export function lasting(min) {
  const m = Math.max(0, Math.round(min));
  const h = Math.floor(m / 60);
  return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
}

export const startsOf = (prahars) => PRAHARS.map((p, i) => (isTime(prahars?.[i]) ? prahars[i] : p.at));

// Minutes from midnight of the day's own date. Anything before Pratah is after midnight, so it is later.
export const onDay = (t, starts) => {
  const m = toMin(t);
  return m < toMin(starts[0]) ? m + DAY : m;
};
// Pratah, Madhyan and Ratri have to follow one another within one day.
export function praharsFit(starts) {
  if (starts.length !== 3 || !starts.every(isTime)) return false;
  const [a, b, c] = starts.map((t) => onDay(t, starts));
  return a < b && b < c;
}
// Begin one prahar at any time. If that runs into another prahar, the other gives way instead of stopping it,
// in whichever direction moves the rest of the day least.
const LEAST = 15;
export function beginAt(starts, i, t) {
  const next = starts.with(i, t);
  if (praharsFit(next)) return next;
  const at = toMin(t);
  const others = [(i + 1) % 3, (i + 2) % 3];
  const [a, b] = others.map((k) => wrap(toMin(starts[k]) - at));
  const later = [LEAST, Math.max(b, 2 * LEAST)];
  const earlier = [Math.min(a || DAY, DAY - 2 * LEAST), DAY - LEAST];
  const moved = (to) => [a, b].reduce((sum, x, n) => sum + Math.min(wrap(to[n] - x), wrap(x - to[n])), 0);
  const to = moved(later) <= moved(earlier) ? later : earlier;
  return others.reduce((s, k, n) => s.with(k, hhmm(at + to[n])), next);
}
export function praharAt(min, starts) {
  const [, b, c] = starts.map((t) => onDay(t, starts));
  return min >= c ? 2 : min >= b ? 1 : 0;
}

export const dateKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + n, 12));
}
// Which day it is for this person, and how far into it they are.
export function today(now, starts) {
  const m = now.getHours() * 60 + now.getMinutes();
  const late = m < toMin(starts[0]);
  const key = dateKey(now);
  return { key: late ? addDays(key, -1) : key, min: late ? m + DAY : m };
}

// The plan as the person made it. Items hold { id, name, prahar, at?, dur, pin?, seq? }.
// An item without a time follows the one before it; the first in a prahar opens with the prahar.
export function basePlan(items, starts) {
  const out = [];
  for (let p = 0; p < 3; p++) {
    let end = onDay(starts[p], starts);
    for (const it of items.filter((x) => x.prahar === p)) {
      const start = isTime(it.at) ? onDay(it.at, starts) : end;
      out.push({ ...it, start, end: start + it.dur });
      end = start + it.dur;
    }
  }
  return out.map((x, i) => [x, i]).sort(([a, i], [b, j]) => a.start - b.start || i - j).map(([x]) => x);
}
export const clashes = (plan) => plan.slice(1).flatMap((b, i) => (plan[i].end > b.start ? [{ a: plan[i], b, over: plan[i].end - b.start }] : []));

// Something begun and not yet finished keeps running past its planned end for this long. After that it was simply not marked.
export const OVER = 90;

// Today's changes never touch the plan itself. `changes[id]` may hold:
//   s, f   when it really started and finished
//   more   extra minutes asked for, or fewer when it gives time away
//   at     a start chosen for today only
//   flex   may give up its time today if something before it runs late
//   skip   left out today; with `rest`, to make room
//   laid   its time was given when the day was laid again; `want` is the time chosen by hand before that
// Rules: order holds; free time takes a delay first; then the nearest flexible task gets shorter;
// a practice never gets shorter, it only moves; a pinned item never moves; what is already past is left alone.
// `now` lets something that is still going on take the time it is really taking.
export function livePlan(plan, changes = {}, dayEnd = Infinity, now = null) {
  let line = plan
    .filter((x) => !changes[x.id]?.skip)
    .map((x) => {
      const c = changes[x.id] || {};
      const dur = x.end - x.start;
      const start = c.s ?? c.at ?? x.start;
      let end = c.f != null ? Math.max(start, c.f) : start + dur + (c.more || 0);
      if (c.s != null && c.f == null && now > end && now <= end + OVER) end = now;
      return { ...x, start, end, was: x.start, real: c.s != null || c.f != null, flex: !!c.flex && !x.seq && !x.pin, done: c.f != null };
    });
  // Moved or begun earlier: it goes ahead of what it now comes before. Later: it keeps its place.
  const early = (x) => changes[x.id]?.at != null || changes[x.id]?.s != null;
  // What the day was laid again with (shared/refit.js) already has its place.
  // On such a day the usual hours say nothing about the order any more, so a thing moved by hand stands where it was put.
  const again = Object.values(changes).some((c) => c.laid);
  const key = (x) => (changes[x.id]?.laid || (again && changes[x.id]?.at != null) ? x.start : early(x) ? Math.min(x.start, x.was) : x.was);
  line = line.map((x, i) => [x, i]).sort(([a, i], [b, j]) => key(a) - key(b) || b.real - a.real || (b.start < b.was) - (a.start < a.was) || i - j).map(([x]) => x);

  const out = [];
  let end = -Infinity;
  let begun = -Infinity; // when the thing that now holds the time really began
  for (const x of line) {
    if (end > x.start && !x.real) {
      if (x.end <= begun) {
        out.push(x); // its time was over before that began
        continue;
      }
      if (x.pin) x.clash = end - x.start;
      else if (x.flex) {
        x.start = end;
        if (x.end <= end) {
          x.gone = true;
          continue;
        }
      } else {
        x.end += end - x.start;
        x.start = end;
      }
    }
    out.push(x);
    if (x.end > end) {
      end = x.end;
      if (x.real) begun = x.start;
    }
  }
  const last = out.reduce((m, x) => (!m || x.end > m.end ? x : m), null);
  if (last && last.end > dayEnd) last.clash = last.end - dayEnd;
  return out.sort((a, b) => a.start - b.start);
}

// How many minutes an item can still run over before something pinned, or the end of the day, is touched.
export function roomAfter(live, id, dayEnd) {
  const i = live.findIndex((x) => x.id === id);
  if (i < 0) return { room: 0, wall: null };
  let room = 0;
  let end = live[i].end;
  for (const x of live.slice(i + 1)) {
    room += Math.max(0, x.start - end);
    if (x.pin) return { room, wall: x };
    if (x.flex) room += x.end - x.start;
    end = Math.max(end, x.end);
  }
  return { room: room + Math.max(0, dayEnd - end), wall: null };
}
// Does this change keep every pinned item on time?
export function fits(plan, changes, dayEnd) {
  return !livePlan(plan, changes, dayEnd).some((x) => x.clash);
}
