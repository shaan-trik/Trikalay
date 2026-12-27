import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basePlan, beginAt, clashes, fits, livePlan, praharAt, praharsFit, roomAfter, today, toMin } from '../day.js';
import { bedOf, designOf, guideOf, long, minutesOf, partsOf, practiceSec, ratioText, seconds, setWords, setsIn, soundId, splitsOf, stepsOf, withBlocks } from '../breath.js';
import { dayScore, growth, wholeScore } from '../track.js';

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
test('each prahar can be any length, and the others give way', () => {
  const D = ['05:00', '12:00', '18:00'];
  assert.deepEqual(beginAt(['08:00', '12:00', '18:00'], 1, '10:00'), ['08:00', '10:00', '18:00']);
  assert.deepEqual(beginAt(['08:00', '12:00', '18:00'], 1, '16:00'), ['08:00', '16:00', '18:00']);
  assert.deepEqual(beginAt(D, 1, '19:00'), ['05:00', '19:00', '19:15'], 'Ratri moves on');
  assert.deepEqual(beginAt(D, 0, '13:00'), ['13:00', '13:15', '18:00'], 'Madhyan moves on');
  assert.deepEqual(beginAt(D, 2, '11:00'), ['05:00', '10:45', '11:00'], 'Madhyan moves back');
  for (const s of [D, ['20:00', '02:00', '10:00'], ['23:50', '00:05', '00:10']]) {
    for (let i = 0; i < 3; i++) {
      for (let m = 0; m < 1440; m += 5) {
        const t = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
        const n = beginAt(s, i, t);
        assert.ok(praharsFit(n) && n[i] === t, `${s} ${i} ${t} gave ${n}`);
      }
    }
  }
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
  assert.deepEqual(stepsOf(q, 0).slice(0, 4).map((s) => [s.k, s.sec, s.side]), [['in', 4, 'left'], ['hold', 16, undefined], ['out', 8, 'right'], ['empty', 2, undefined]]);
  assert.equal(stepsOf(q, 0)[4].side, 'right');
  assert.equal(minutesOf(q, 10), 5);
  assert.equal(ratioText([4, 8, 6]), '1 : 2 : 1.5');
});
test('sets have a rest between them, not after the last', () => {
  const q = { steps: [{ name: 'x', kind: 'pranayam', breath: { ratio: [4, 0, 4], rounds: 2, sets: 2, rest: 30 } }] };
  assert.deepEqual(stepsOf(q, 0).map((s) => s.k).join(), 'in,out,empty,in,out,empty,rest,in,out,empty,in,out,empty');
});
test('a block sets its own quiet time before it and between its practices', () => {
  const st = (name) => ({ name, kind: 'dhyan', sec: 60 });
  const q = { blocks: [{ kind: 'dhyan', steps: [st('a'), st('b')], ready: 0, gap: 5 }, { kind: 'dhyan', steps: [st('c')] }] };
  assert.deepEqual(stepsOf(q, 10).map((s) => `${s.k}${s.sec}${s.name}`), ['sit60a', 'settle5b', 'sit60b', 'settle10c', 'sit60c']);
  assert.deepEqual(stepsOf(q, 10).map((s) => s.step), [0, 1, 1, 2, 2]);
});
test('a meditation split into sets keeps its length and adds the rests', () => {
  const st = { name: 'm', kind: 'dhyan', sec: 1800, sets: 3, rest: 60 };
  assert.deepEqual(stepsOf({ blocks: [{ steps: [st] }] }, 0).map((s) => [s.k, s.sec, s.n]), [['sit', 600, 1], ['rest', 60, undefined], ['sit', 600, 2], ['rest', 60, undefined], ['sit', 600, 3]]);
  assert.equal(practiceSec({ ...st, voice: { id: 'x', sec: 95 }, sec: 95 }), 95, 'a recording is never cut into sets');
  assert.deepEqual(partsOf(20), [1, 2, 4, 5, 10, 20]);
  assert.deepEqual(partsOf(30, 12), [1, 2, 3, 5, 6, 10]);
});
test('fast breath and yoga run in rounds', () => {
  assert.equal(practiceSec({ fast: { in: 0, out: 0.5, reps: 30, rounds: 3, rest: 30 } }), 105);
  assert.equal(practiceSec({ rounds: { n: 12, sec: 50, rest: 0 } }), 600);
});
test('own audio leads the breath, and bells bring the count back', () => {
  const st = { kind: 'pranayam', breath: { ratio: [4, 0, 4], rounds: 2 }, voice: { id: 'x', sec: 95 }, sec: 95 };
  assert.deepEqual([practiceSec(st), guideOf(st), bedOf(st)], [95, 'voice', 'silence']);
  assert.deepEqual([practiceSec({ ...st, guide: 'bells' }), bedOf({ ...st, guide: 'bells' })], [20, 'made']);
});
test('an older sequence opens as blocks', () => {
  const q = withBlocks({ id: 'q', name: 'Old', steps: [{ name: 'a', kind: 'visual', sec: 60 }, { name: 'b', kind: 'pranayam' }] });
  assert.deepEqual(q.blocks.map((b) => [b.kind, b.steps.length]), [['dhyan', 1], ['pranayam', 1]]);
  assert.equal(withBlocks(q), q);
  assert.deepEqual([long(95), long(1740), long(45), long(6960)], ['1 min 35 s', '29 min', '45 s', '1 h 56 min']);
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
  assert.deepEqual(growth(days, '2026-12-25', (d) => dayScore(d, 'yog')), { now: 50, before: 50, change: 0 });
});

test('a fast breath knows its way, its count and its time', async () => {
  const { strokeAt } = await import('../breath.js');
  const both = { in: 0.6, out: 0.6, reps: 30 };
  assert.deepEqual([strokeAt(both, 0).k, strokeAt(both, 0).n], ['in', 0]);
  assert.deepEqual([strokeAt(both, 0.7).k, strokeAt(both, 1.2).k, strokeAt(both, 1.2).n], ['out', 'in', 1]);
  assert.ok(Math.abs(strokeAt(both, 0.7).left - 0.5) < 1e-9);
  assert.deepEqual([strokeAt(both, 36).n, strokeAt(both, 36).k], [29, 'out']);
  const own = { in: 0, out: 0.5, reps: 30 }; // the breath in comes by itself, after the push
  assert.deepEqual([strokeAt(own, 0).k, strokeAt(own, 0.4).k, strokeAt(own, 0.5).n], ['out', 'in', 1]);
  assert.ok(Math.abs(strokeAt(own, 0.4).left - 0.1) < 1e-9);
  const stand = { way: 'pranoday', in: 2, out: 3, reps: 4 }; // it begins with the breath out
  assert.deepEqual([0, 2.9, 3.1, 5].map((t) => `${strokeAt(stand, t).k}${strokeAt(stand, t).n}`), ['out0', 'out0', 'in0', 'out1']);
});

test('a breath of their own runs in any ratio, and a fast one keeps its way under any name', async () => {
  const { stepsOf, wayOf } = await import('../breath.js');
  const run = (breath) => stepsOf({ blocks: [{ id: 'b', kind: 'pranayam', steps: [{ id: 's', name: 'Mine', kind: 'pranayam', breath }] }] }, 0).map((s) => `${s.k}${s.sec}${s.side || ''}`);
  assert.deepEqual(run({ own: true, ratio: [5, 0, 7], rounds: 1, alternate: false, empty: 0 }), ['in5both', 'out7both']);
  assert.deepEqual(run({ own: true, ratio: [4, 7, 8], rounds: 1, alternate: true, empty: 3 }), ['in4left', 'hold7', 'out8right', 'empty3', 'in4right', 'hold7', 'out8left', 'empty3'], 'one breath to each side');
  assert.deepEqual(run({ own: true, ratio: [4, 0, 8], rounds: 2, by: ['right', 'left'], empty: 0 }), ['in4right', 'out8left', 'in4right', 'out8left']); // Surya Bhedi
  assert.deepEqual(run({ ratio: [4, 16, 8], rounds: 1 }).at(-1), 'empty2');
  assert.equal(wayOf({ name: 'Naag Swas', fast: { in: 1, out: 1 } }), 'naag');
  assert.equal(wayOf({ name: 'Fire', fast: { way: 'bhastrika', in: 2, out: 2 } }), 'bhastrika');
  assert.equal(wayOf({ name: 'Fire', fast: { in: 2, out: 2 } }), 'own');
});
test('each practice has its own background until the person chooses another', () => {
  const nadi = { kind: 'pranayam', name: 'Nadi Shodhan', breath: { ratio: [4, 16, 8], rounds: 2, alternate: true } };
  assert.deepEqual([soundId(nadi), designOf(nadi), bedOf(nadi)], ['nadi', 0, 'made']);
  assert.equal(designOf({ ...nadi, sound: 'nadi.2' }), 2);
  const even = { ...nadi, name: 'Even breath', sound: 'nadi.2', breath: { ratio: [4, 0, 4], rounds: 2, alternate: false } };
  assert.deepEqual([soundId(even), designOf(even)], ['even', 0], 'a design stays with the practice it was chosen for');
  assert.equal(designOf({ kind: 'pranayam', name: 'Kapalbhati', fast: { in: 0, out: 0.5 } }), 1);
  assert.equal(bedOf({ kind: 'dhyan', sec: 60, fig: 'tide' }), 'tide.0');
  assert.equal(bedOf({ kind: 'visual', sec: 60 }), 'within.0');
  assert.equal(bedOf({ kind: 'bhajan', sec: 60 }), 'bhajan.1');
  assert.equal(bedOf({ kind: 'dhyan', sec: 60, fig: 'sumiran', bed: 'unstruck' }), 'bhajan.1', 'an old default is not a choice');
  assert.equal(bedOf({ kind: 'dhyan', sec: 60, bed: 'unstruck' }), 'sumiran.0');
  assert.equal(bedOf({ kind: 'dhyan', sec: 60, bed: 'drone' }), 'drone');
  const [own] = stepsOf({ steps: [{ kind: 'dhyan', sec: 60 }] }, 0);
  assert.equal(own.auto, true);
  assert.equal(stepsOf({ steps: [{ kind: 'dhyan', sec: 60, bed: 'rain' }] }, 0)[0].auto, undefined);
});

test('when the nostrils take turns, every set begins and ends on the left', () => {
  const b = { ratio: [4, 16, 8], alternate: true };
  assert.deepEqual(setsIn({ ...b, rounds: 5, sets: 2 }), [6, 4], 'never five and five');
  assert.deepEqual(setsIn({ ...b, rounds: 5, sets: 1 }), [6], 'an odd one gets the breath that brings it home');
  assert.deepEqual(setsIn({ ...b, rounds: 5, sets: 2, alternate: false }), [5, 5]);
  assert.deepEqual(setsIn({ ...b, rounds: 5, sets: 2, by: ['right', 'left'] }), [5, 5]);
  assert.deepEqual([splitsOf({ ...b, rounds: 12 }), splitsOf({ ...b, rounds: 10 }), splitsOf({ ...b, rounds: 2 })], [[1, 2, 3, 6], [1, 2, 3, 5], [1]]);
  assert.deepEqual([setWords({ ...b, rounds: 6, sets: 2 }), setWords({ ...b, rounds: 10 / 3, sets: 3 })], ['2 sets of 6', '3 sets, 4, 4 and 2']);
  for (let total = 1; total <= 60; total++) for (let sets = 1; sets <= 12; sets++) {
    const steps = stepsOf({ steps: [{ kind: 'pranayam', name: 'Nadi Shodhan', breath: { ...b, rounds: total / sets, sets, rest: 5 } }] }, 0);
    const breaths = steps.filter((x) => ['in', 'out', 'rest'].includes(x.k));
    breaths.forEach((x, i) => {
      if (!i || breaths[i - 1].k === 'rest') assert.deepEqual([x.k, x.side], ['in', 'left']);
      if (i === breaths.length - 1 || breaths[i + 1].k === 'rest') assert.deepEqual([x.k, x.side], ['out', 'left']);
    });
  }
});
