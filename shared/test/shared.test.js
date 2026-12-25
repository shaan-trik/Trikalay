import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basePlan, clashes, fits, livePlan, praharAt, praharsFit, roomAfter, today, toMin } from '../day.js';
import { minutesOf, ratioText, seconds, stepsOf } from '../breath.js';
import { bestStreak, dayScore, growth, streak, wholeScore } from '../track.js';

const S = ['08:00', '12:00', '18:00'];
const END = toMin('08:00') + 1440;
const items = [
  { id: 'dawn', name: 'Dawn', prahar: 0, at: '09:00', dur: 75, seq: 'q' },
  { id: 'feed', name: 'Feed', prahar: 0, dur: 15 },
  { id: 'study', name: 'Study', prahar: 0, at: '11:00', dur: 120 },
  { id: 'lunch', name: 'Lunch', prahar: 1, at: '13:00', dur: 50 },
  { id: 'nap', name: 'Nap', prahar: 1, at: '14:00', dur: 60, pin: true },
];
const plan = basePlan(items, S);
const at = (p, id) => p.find((x) => x.id === id);

test('three prahars: midnight still belongs to Ratri of the same day', () => {
  const d = today(new Date(2026, 11, 26, 0, 30), S);
  assert.deepEqual([d.key, praharAt(d.min, S)], ['2026-12-25', 2]);
  assert.equal(today(new Date(2026, 11, 26, 8, 0), S).key, '2026-12-26');
  assert.equal(praharsFit(S), true);
  assert.equal(praharsFit(['20:00', '02:00', '10:00']), true, 'a night person can begin in the evening');
  assert.equal(praharsFit(['08:00', '18:00', '12:00']), false);
});
test('an item without a time follows the one before it', () => {
  assert.equal(at(plan, 'feed').start, toMin('10:15'));
  assert.deepEqual(clashes(plan), []);
});
test('a delay uses free time first, then moves what follows in order', () => {
  const p = livePlan(plan, { dawn: { more: 30 } }, END);
  assert.deepEqual([at(p, 'feed').start, at(p, 'study').start], [toMin('10:45'), toMin('11:00')]);
});
test('a flexible task gives its time so a pinned one stays', () => {
  const c = { dawn: { at: toMin('09:30') }, lunch: { flex: true }, study: { more: 20 } };
  const p = livePlan(plan, c, END);
  assert.deepEqual([at(p, 'lunch').start, at(p, 'lunch').end, at(p, 'nap').start], [toMin('13:20'), toMin('13:50'), toMin('14:00')]);
  assert.equal(fits(plan, c, END), true);
});
test('running into a pinned item is noticed, and a practice keeps its length', () => {
  const c = { dawn: { at: toMin('11:00') }, lunch: { flex: true } };
  assert.equal(fits(plan, c, END), false);
  assert.equal(at(livePlan(plan, c, END), 'dawn').end - at(livePlan(plan, c, END), 'dawn').start, 75);
});
test('room counts free time and flexible tasks up to the pinned one', () => {
  const p = livePlan(plan, { lunch: { flex: true } }, END);
  assert.equal(roomAfter(p, 'study', END).room, 60);
  assert.equal(roomAfter(p, 'study', END).wall.id, 'nap');
  assert.equal(roomAfter(livePlan(plan, {}, END), 'study', END).room, 10);
});
test('moved earlier, a task goes ahead of what it now comes before', () => {
  const p = livePlan(plan, { study: { at: toMin('09:00') } }, END);
  assert.deepEqual(p.slice(0, 2).map((x) => x.id), ['study', 'dawn']);
  assert.equal(at(p, 'dawn').start, toMin('11:00'));
});
test('skipping leaves a task out, and real times win', () => {
  const p = livePlan(plan, { feed: { skip: true }, dawn: { s: toMin('09:10'), f: toMin('10:00') } }, END);
  assert.equal(at(p, 'feed'), undefined);
  assert.deepEqual([at(p, 'dawn').start, at(p, 'dawn').end], [toMin('09:10'), toMin('10:00')]);
});

test('breath steps last exactly as counted', () => {
  const q = { steps: [{ name: 'Nadi Shodhan', kind: 'pranayam', breath: { ratio: [4, 16, 8], rounds: 10 } }] };
  assert.equal(seconds(stepsOf(q, 10)), 10 + 10 * 30);
  assert.deepEqual(stepsOf(q, 0).slice(0, 4).map((s) => [s.k, s.sec, s.side]), [['in', 4, 'left'], ['hold', 16, undefined], ['out', 8, 'right'], ['pause', 2, undefined]]);
  assert.equal(stepsOf(q, 0)[4].side, 'right');
  assert.equal(minutesOf(q, 10), 5);
  assert.equal(ratioText([4, 8, 6]), '1 : 2 : 1.5');
});
test('sets have a rest between them, not after the last', () => {
  const q = { steps: [{ name: 'x', kind: 'pranayam', breath: { ratio: [4, 0, 4], rounds: 2, sets: 2, rest: 30 } }] };
  assert.deepEqual(stepsOf(q, 0).map((s) => s.k).join(), 'in,out,pause,in,out,pause,rest,in,out,pause,in,out,pause');
});

test('scores, streaks and growth', () => {
  const days = {
    '2026-12-23': { yog: { a: 1 }, gyan: { g: 3 }, charya: { r: 2 } },
    '2026-12-24': { yog: { a: 2, b: 1 }, gyan: { g: 3 }, charya: { r: 0 }, chosen: { yog: ['a', 'b'] } },
    '2026-12-25': { yog: { a: 3 }, chosen: { yog: ['a', 'b'] } },
  };
  assert.equal(dayScore(days['2026-12-25'], 'yog'), 50);
  assert.equal(dayScore({}, 'yog'), null);
  assert.equal(wholeScore(days['2026-12-24']), 50);
  assert.equal(streak(days, '2026-12-25', ['yog']), 3);
  assert.equal(streak(days, '2026-12-26', ['yog']), 3, 'an unmarked today does not break it');
  assert.equal(streak(days, '2026-12-25', ['yog', 'gyan', 'charya']), 0);
  assert.equal(bestStreak(days, ['gyan']), 2);
  assert.deepEqual(growth(days, '2026-12-25', (d) => dayScore(d, 'yog')), { now: 50, before: 50, change: 0 });
});
