import test from 'node:test';
import assert from 'node:assert/strict';
import { basePlan, clock, livePlan, toMin as t } from '../day.js';
import { start } from '../follow.js';
import { gapFor, onlyToday, refit, roseLate, tierOf, wallOf } from '../refit.js';

const starts = ['05:00', '12:00', '18:00'];
const S = (id, prahar, at, dur, x) => ({ id, name: id, seq: 'q', prahar, at, dur, ...x });
const T = (id, prahar, at, dur, x) => ({ id, name: id, prahar, at, dur, ...x });
const plan = {
  starts, sleep: { dur: 420 },
  yog: [
    S('dawn', 0, '05:30', 60), T('bath', 0, '06:30', 30, { t: 'A' }), T('read', 0, '07:00', 60, { type: 'leisure' }), S('sumiran', 0, '08:00', 30, { t: 'B' }), T('study', 0, '08:30', 150, { type: 'work' }),
    T('class', 1, '12:00', 60, { type: 'work', pin: true, t: 'A' }), T('lunch', 1, '13:00', 45, { type: 'meal' }), T('walk', 1, '17:00', 40, { type: 'leisure' }),
    S('sandhya', 2, '18:30', 60), T('dinner', 2, '20:00', 45, { type: 'meal' }),
  ],
};
const base = basePlan(plan.yog, starts);
const run = (min, how, day = {}) => refit({ plan, base, day, min, how });
const at = (r, id) => r.live.find((x) => x.id === id)?.start;
const apart = (live) => live.slice(1).every((x, i) => live[i].end <= x.start);

test('sadhana and meals are crucial until the person says otherwise', () => {
  assert.equal(tierOf({ seq: 'x' }), 'A');
  assert.equal(tierOf({ type: 'leisure' }), 'C');
  assert.equal(tierOf({ type: 'meal', t: 'C' }), 'C');
  assert.equal(tierOf({}), 'B');
});

test('with time enough nothing rests, and what is far away stays where it was', () => {
  const r = run(t('05:40'), { all: true });
  assert.equal(r.resting.length + r.gone.length, 0);
  assert.equal(at(r, 'dawn'), t('05:40'));
  assert.equal(at(r, 'sandhya'), t('18:30'));
  assert.equal(at(r, 'class'), t('12:00'));
});

test('C rests before B, only as much as is needed, and A keeps its hours', () => {
  const r = run(t('08:00'), { all: true });
  assert.deepEqual(r.resting.map((x) => x.id), ['read']);
  assert.ok(apart(r.live));
  const later = run(t('10:20'), { all: true });
  assert.deepEqual(later.resting.map((x) => x.id), ['read']);
  // What is important takes an empty hour later in the day before it would rest.
  assert.equal(at(later, 'study'), t('14:15'));
  for (const id of ['dawn', 'bath', 'class', 'lunch', 'sandhya', 'dinner']) assert.ok(at(later, id) != null, id);
  assert.equal(at(later, 'class'), t('12:00'));
});

test('a practice keeps its whole length, and a task gives only down to its least', () => {
  const p = { ...plan, yog: plan.yog.map((x) => (x.id === 'study' ? { ...x, least: 60 } : x)) };
  const b = basePlan(p.yog, starts);
  const r = refit({ plan: p, base: b, day: {}, min: t('07:30'), how: { all: true } });
  const len = (id) => { const x = r.live.find((y) => y.id === id); return x.end - x.start; };
  assert.equal(len('dawn'), 60);
  assert.ok(len('study') >= 60);
});

test('the person chooses how much of the day to hold, and one thing can be kept', () => {
  assert.deepEqual(run(t('07:10'), { level: 1 }).live.filter((x) => x.start > t('07:10')).map(tierOf).filter((x) => x !== 'A'), []);
  assert.ok(run(t('07:10'), { level: 2 }).resting.every((x) => tierOf(x) === 'C'));
  assert.ok(!run(t('07:10'), { level: 2, keep: ['walk'] }).resting.some((x) => x.id === 'walk'));
  assert.equal(run(t('08:00'), { all: true, level: 3 }).resting.length, 0);
});

test('the whole day can move, but not what stays at its time', () => {
  const r = run(t('06:30'), { all: true, shift: 60 });
  assert.equal(at(r, 'sandhya'), t('19:30'));
  assert.equal(at(r, 'class'), t('12:00'));
  assert.equal(r.wall, wallOf(plan, base) + 60);
});

test('what is laid stays laid: done, moved by hand, and laid again later', () => {
  const day = { live: { dawn: { s: t('06:00'), f: t('07:00') }, sandhya: { at: t('19:00') } } };
  const one = run(t('07:30'), {}, day);
  assert.equal(at(one, 'sandhya'), t('19:00'));
  assert.deepEqual(one.changes.dawn, day.live.dawn);
  const two = refit({ plan, base, day: { live: one.changes }, min: t('07:30'), how: {} });
  assert.deepEqual(two.live.map((x) => [x.id, x.start, x.end]), one.live.map((x) => [x.id, x.start, x.end]));
  // Begun, it holds its time, and nothing overlaps.
  const c = start(one.changes, one.live, day, 'read', t('07:45'));
  assert.ok(apart(livePlan(base, c, Infinity, t('07:45'))));
});

test('something whose time went by finds a place, and what rested comes back', () => {
  const r = run(t('14:00'), { put: ['sumiran'] });
  assert.ok(at(r, 'sumiran') >= t('14:00'));
  assert.ok(apart(r.live.filter((x) => x.start >= t('14:00'))));
  const tight = run(t('08:00'), { all: true });
  const back = refit({ plan, base, day: { live: tight.changes }, min: t('08:00'), how: { keep: ['read'] } });
  assert.ok(back.live.some((x) => x.id === 'read'));
});

test('left out by hand stays out', () => {
  assert.equal(at(run(t('07:00'), {}, { live: { walk: { skip: true } } }), 'walk'), undefined);
});

test('a free place, and something only for today', () => {
  assert.equal(gapFor(base, 60, t('13:10'), 1440), t('13:45'));
  assert.equal(gapFor(base, 700, t('13:10'), 1440), null);
  const x = onlyToday(plan, { id: 'n', name: 'Call', dur: 20, t: 'A', at: t('14:00') }, true);
  assert.equal(basePlan([...plan.yog, x], starts).find((y) => y.id === 'n').start, t('14:00'));
});

test('rising late is noticed once, before anything has begun', () => {
  assert.equal(roseLate(base, {}, t('05:33')), 0);
  assert.equal(roseLate(base, {}, t('07:00')), 90);
  assert.equal(roseLate(base, { up: 1 }, t('07:00')), 0);
  assert.equal(roseLate(base, { live: { bath: { s: 1, f: 2 } } }, t('07:00')), 0);
  assert.equal(roseLate(base, {}, t('12:30')), 0);
});

test('a thousand days: no overlap, order kept, A never gives way to B or C', () => {
  let seed = 7;
  const rnd = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  for (let k = 0; k < 1000; k++) {
    const yog = [];
    let c = 300 + rnd(60);
    for (let i = 0; c < 1300; i++) {
      const dur = 10 + 5 * rnd(20);
      const sit = !rnd(3);
      yog.push({ id: `i${i}`, name: `i${i}`, prahar: c < 720 ? 0 : c < 1080 ? 1 : 2, at: `${String(Math.floor(c / 60)).padStart(2, '0')}:${String(c % 60).padStart(2, '0')}`, dur, t: 'ABC'[rnd(3)], ...(sit ? { seq: 'q' } : !rnd(6) ? { pin: true } : !rnd(2) && { least: 5 + rnd(dur - 5) }) });
      c += dur + 5 * rnd(12);
    }
    const p = { starts, sleep: { dur: 360 }, yog };
    const b = basePlan(yog, starts);
    const min = 320 + rnd(700);
    const how = [{ all: true }, {}, { cut: true, from: min + 60 }][rnd(3)];
    const r = refit({ plan: p, base: b, day: {}, min, how });
    const from = how.from ?? min;
    const mine = r.live.filter((x) => r.changes[x.id]?.laid);
    const ahead = r.live.filter((x) => x.start >= from);
    assert.ok(apart(ahead), `overlap on day ${k}: ${ahead.map((x) => `${x.id} ${clock(x.start)}-${clock(x.end)}`)}`);
    for (const x of r.live.filter((y) => y.seq)) assert.equal(x.end - x.start, x.dur);
    for (const x of mine) assert.equal(x.start, r.changes[x.id].at);
    if (r.resting.some((x) => tierOf(x) === 'B')) assert.ok(!r.live.some((x) => tierOf(x) === 'C' && x.start >= from && r.changes[x.id]?.laid && !x.pin && x.start !== x.was), `C before B on day ${k}`);
    assert.ok(!r.resting.some((x) => tierOf(x) === 'A'));
  }
});
