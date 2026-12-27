import assert from 'node:assert/strict';
import { it } from 'node:test';
import { addOnly, allSits, asks, bare, choices, dropOnly, followDay, followOf, followOnly, nudgeOnly, onlyOf, sitOf, sitsOf, timeOnly, toPrahar, weighOnly } from '../only.js';
import { basePlan, livePlan } from '../day.js';
import { arcs, inFront } from '../follow.js';
import { refit } from '../refit.js';

const seq = (id, name, min = 10) => ({ id, name, blocks: [{ id: `${id}b`, kind: 'dhyan', steps: min ? [{ id: `${id}s`, kind: 'dhyan', name, sec: min * 60 }] : [] }] });
const plan = (more) => ({
  starts: ['05:00', '12:00', '18:00'], settle: 0, sankalps: [], sequences: [seq('q1', 'Dawn'), seq('q2', 'Dusk'), seq('q3', 'Spare')],
  yog: [{ id: 'a', seq: 'q1', name: 'Dawn', prahar: 0, at: '06:00', dur: 10 }, { id: 'bath', name: 'Bath', prahar: 0, dur: 20 }, { id: 'b', seq: 'q2', name: 'Dusk', prahar: 2, at: '19:00', pin: true, dur: 10 }],
  ...more,
});
let n = 0;
const id = () => `n${n++}`;
const ids = (l) => l.map((x) => x.id);

it('follows the whole day until something else is chosen, and one day can differ', () => {
  assert.equal(followOf(plan(), {}), 'day');
  assert.equal(followOf(plan({ follow: 'sadhana' }), {}), 'sadhana');
  assert.equal(followOf(plan({ follow: 'sadhana' }), { follow: 'day' }), 'day');
  assert.equal(asks(plan()), true);
  assert.equal(asks(plan({ follow: 'day' })), false);
  assert.equal(asks(plan({ sankalps: [{}] })), false);
});
it('holds only practices, and keeps a time only where it was fixed', () => {
  const o = onlyOf(plan());
  assert.deepEqual(ids(o), ['a', 'b']);
  assert.equal(o[0].at, undefined);
  assert.equal(o[1].at, '19:00');
});
it('going to only the sadhana and back changes nothing in the day', () => {
  const p = plan();
  assert.deepEqual(followDay(followOnly(p)).yog, p.yog);
  assert.deepEqual(followDay(followOnly(p, [bare(onlyOf(p)[0])])).yog, p.yog);
});
it('a practice added meanwhile joins the day once, and stays out when removed from it', () => {
  const p = addOnly(followOnly(plan()), { id: 'c', seq: 'q3', prahar: 1 });
  const back = followDay(p);
  assert.deepEqual(ids(back.yog), ['a', 'bath', 'b', 'c']);
  assert.equal(back.yog[3].name, 'Spare');
  const without = { ...back, yog: back.yog.filter((x) => x.id !== 'c') };
  assert.deepEqual(ids(followDay(followOnly(without)).yog), ['a', 'bath', 'b']);
});
it('a locked day takes nothing in, and takes it once it is open', () => {
  const lock = { using: 'usual', plans: [{ id: 'usual', name: 'Usual day', lock: true }] };
  const p = addOnly(followOnly(plan(lock)), { id: 'c', seq: 'q3', prahar: 1 });
  const back = followDay(p);
  assert.equal(back.yog.length, 3);
  assert.equal(followDay({ ...back, plans: [{ id: 'usual', name: 'Usual day' }] }).yog.length, 4);
});
it('one whole day takes in what the day does not hold yet, without changing it', () => {
  const p = addOnly(followOnly(plan()), { id: 'c', seq: 'q3', prahar: 1 });
  assert.deepEqual(ids(sitsOf(p, { follow: 'day' })), ['a', 'b', 'c']);
  assert.equal(p.yog.length, 3);
});
it('names and lengths follow the practice, and a deleted or empty one does not count', () => {
  const p = followOnly(plan());
  const q = { ...p, sequences: [seq('q1', 'Renamed', 25), seq('q2', 'Dusk', 0)] };
  assert.deepEqual(onlyOf(q).map((x) => [x.name, x.dur]), [['Renamed', 25], ['Dusk', 1]]);
  assert.deepEqual(ids(sitsOf(q)), ['a']);
  assert.deepEqual(ids(onlyOf({ ...p, sequences: [seq('q2', 'Dusk')] })), ['b']);
});
it('a practice is found in either way', () => {
  const p = addOnly(followOnly(plan()), { id: 'c', seq: 'q3', prahar: 1 });
  assert.deepEqual(ids(allSits(p)), ['a', 'b', 'c']);
  assert.equal(sitOf(p, { follow: 'day' }, 'c').name, 'Spare');
  assert.equal(sitOf(p, {}, 'zz'), undefined);
});
it('offers what is followed first, then the day, then the rest', () => {
  const p = followOnly(plan(), [{ id: 'b', seq: 'q2', prahar: 2 }]);
  assert.deepEqual(choices(p, id).map((x) => [x.name, x.on]), [['Dusk', true], ['Dawn', false], ['Spare', false]]);
});
it('has the hours of a day, and an earlier practice waits in front of the next one', () => {
  const p = addOnly(followOnly(plan()), { id: 'c', seq: 'q3', prahar: 1 });
  const base = basePlan(sitsOf(p, {}), p.starts);
  assert.ok(base.every((x) => x.end === x.start + x.dur));
  const at = (min, here, day = {}) => { const r = inFront(livePlan(base, day.live, Infinity, min), day, min, { here, waits: true }); return [r.x?.id, r.how, ids(r.open)]; };
  const [a, b, c] = ['a', 'b', 'c'].map((n) => base.find((x) => x.id === n));
  assert.deepEqual(at(a.start, 0), ['a', 'now', []]);
  assert.deepEqual(at(c.start, 1), ['c', 'now', ['a']]);
  assert.deepEqual(at(c.end, 1, { yog: { c: 3 } }), ['a', 'open', []]);
  assert.deepEqual(at(c.end, 1, { yog: { c: 3, a: 2 } }), ['b', 'next', []]);
  assert.deepEqual(at(b.end, 2, { yog: { a: 3, b: 3, c: 1 } }), [undefined, 'rest', []]);
  assert.deepEqual(at(c.start, 1, { live: { b: { s: c.start } } }).slice(0, 2), ['b', 'doing']);
  assert.deepEqual(at(a.start, 0, { live: { a: { skip: true } } }), ['c', 'next', []]);
});
it('keeps the weight of a practice, and lays the rest of a late day again', () => {
  const p = weighOnly(addOnly(followOnly(plan()), { id: 'c', seq: 'q3', prahar: 0 }), 'c', 'C');
  assert.equal(onlyOf(p).find((x) => x.id === 'c').t, 'C');
  assert.equal(bare(onlyOf(p).find((x) => x.id === 'c')).t, 'C');
  const base = basePlan(sitsOf(p, {}), p.starts);
  const min = base[0].start + 90;
  const r = refit({ plan: { ...p, sleep: null }, base, day: {}, min, how: { all: true } });
  assert.deepEqual(r.gone, []);
  assert.ok(r.live[0].start >= min && r.live.every((x, i) => !i || x.start >= r.live[i - 1].end));
});
it('the day is whole when every chosen practice is kept', () => {
  const p = followOnly(plan(), [{ id: 'a', seq: 'q1', prahar: 0 }]);
  const day = { yog: { a: 1 } };
  const parts = arcs(p, basePlan(sitsOf(p, day), p.starts), day);
  assert.deepEqual(parts.map((x) => [x.sits, x.kept]), [[1, 1], [0, 0], [0, 0]]);
});
it('is shaped without touching the day', () => {
  let p = followOnly(plan());
  const { yog } = p;
  p = timeOnly(p, 'a', '07:15');
  assert.equal(onlyOf(p)[0].at, '07:15');
  assert.equal(onlyOf(p)[1].at, '19:00');
  assert.equal(onlyOf(timeOnly(p, 'a', null))[0].at, undefined);
  p = toPrahar(p, 'a', 2);
  assert.deepEqual(onlyOf(p).map((x) => [x.id, x.prahar, x.at]), [['b', 2, '19:00'], ['a', 2, undefined]]);
  assert.deepEqual(ids(onlyOf(nudgeOnly(p, 'a', -1))), ['a', 'b']);
  assert.equal(nudgeOnly(p, 'a', 1), p);
  assert.deepEqual(ids(onlyOf(dropOnly(p, 'b'))), ['a']);
  assert.equal(p.yog, yog);
});
it('a practice moved later on a day laid again does not push the one before it', () => {
  const base = basePlan([{ id: 'a', prahar: 0, at: '06:00', dur: 50 }, { id: 'b', prahar: 0, dur: 15 }], ['05:00', '12:00', '18:00']);
  const live = livePlan(base, { a: { at: 505, laid: true }, b: { at: 615 } }, Infinity, 490);
  assert.deepEqual(live.map((x) => [x.id, x.start]), [['a', 505], ['b', 615]]);
});
