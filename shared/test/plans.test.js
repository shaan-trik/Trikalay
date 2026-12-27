import assert from 'node:assert/strict';
import test from 'node:test';
import { changedSince, dropPlan, dropPractices, goBack, hoursOf, lockPlan, mayDrop, newPlan, plansIn, renamePlan, saveVersion, usePlan, usingOf } from '../plans.js';

const starts = ['05:00', '12:00', '18:00'];
const seq = { id: 's', name: 'Dhyan', blocks: [{ id: 'b', kind: 'dhyan', steps: [{ id: 'p', name: 'Dhyan', kind: 'dhyan', sec: 1200 }] }] };
const plan = {
  starts, settle: 0, sleep: { dur: 420 }, charya: [{ id: 'c' }], sequences: [seq],
  yog: [{ id: '1', name: 'Dhyan', seq: 's', prahar: 0, dur: 20 }, { id: '2', name: 'Work', type: 'work', prahar: 1, dur: 240 }],
};

test('a person with one plan has a usual day', () => {
  assert.equal(usingOf(plan).name, 'Usual day');
  assert.equal(plansIn(plan).length, 1);
});
test('a copy is changed by itself, and both come back whole', () => {
  let p = newPlan(plan, 't', 'Travel day');
  assert.equal(usingOf(p).name, 'Travel day');
  assert.deepEqual(p.yog, plan.yog);
  p = { ...p, starts: ['07:00', '12:00', '18:00'], yog: p.yog.slice(0, 1), sleep: null };
  p = usePlan(p, 'usual');
  assert.deepEqual([p.starts, p.yog, p.sleep, p.charya], [plan.starts, plan.yog, plan.sleep, plan.charya]);
  p = usePlan(p, 't');
  assert.deepEqual([p.starts[0], p.yog.length, p.sleep], ['07:00', 1, null]);
});
test('a rested plan learns what changed in its practices', () => {
  let p = newPlan(plan, 't', 'Travel day', true);
  assert.equal(p.yog.length, 0);
  p = { ...p, sequences: [{ ...seq, name: 'Long dhyan', blocks: [{ ...seq.blocks[0], steps: [{ ...seq.blocks[0].steps[0], sec: 2400 }] }] }] };
  const back = usePlan(p, 'usual').yog[0];
  assert.deepEqual([back.name, back.dur], ['Long dhyan', 40]);
  assert.deepEqual(usePlan({ ...p, sequences: [] }, 'usual').yog.map((x) => x.id), ['2']);
});
test('deleting a plan leaves another in use, and the last one stays', () => {
  const p = dropPlan(newPlan(plan, 't', 'Travel day', true), 't');
  assert.equal(usingOf(p).id, 'usual');
  assert.equal(p.yog.length, 2);
  assert.equal(dropPlan(p, 'usual'), p);
});
test('a saved version is there to go back to', () => {
  let p = saveVersion(plan, '2026-12-25');
  assert.equal(changedSince(p), false);
  p = { ...p, yog: [], sleep: null };
  assert.equal(changedSince(p), true);
  p = goBack(p);
  assert.deepEqual([p.yog, p.sleep], [plan.yog, plan.sleep]);
  assert.equal(changedSince(goBack(plan)), false);
});
test('name and lock belong to one plan', () => {
  const p = lockPlan(renamePlan(newPlan(plan, 't', 'Travel day'), 'Road day'), true);
  assert.deepEqual(plansIn(p).map((x) => [x.name, !!x.lock]), [['Usual day', false], ['Road day', true]]);
  assert.equal(usingOf(lockPlan(p, false)).lock, undefined);
});
test('the hours always add up to 24, even when things overlap or run late', () => {
  const sum = (p) => hoursOf(p).reduce((a, x) => a + x.min, 0);
  const at = (p) => Object.fromEntries(hoursOf(p).map((x) => [x.id, x.min]));
  assert.deepEqual(at(plan), { sadhana: 20, work: 240, sleep: 420, open: 760 });
  const messy = { ...plan, yog: [...plan.yog, { id: '3', name: 'x', type: 'meal', at: '13:00', prahar: 1, dur: 600 }, { id: '4', name: 'y', at: '23:00', prahar: 2, dur: 900 }] };
  assert.equal(sum(messy), 1440);
  assert.equal(sum({ ...plan, yog: [], sleep: null }), 1440);
});

test('several practices are deleted at once, and what is locked stays', () => {
  const p = { ...plan, sequences: [seq, { ...seq, id: 'k', lock: true }, { ...seq, id: 'x' }] };
  assert.deepEqual(mayDrop(p, ['s', 'k', 'x']), { go: ['s', 'x'], stays: [{ id: 'k', by: 'itself' }] });
  const gone = dropPractices(p, ['s', 'x']);
  assert.deepEqual([gone.sequences.map((q) => q.id), gone.yog.map((x) => x.id)], [['k'], ['2']]);
  assert.deepEqual(mayDrop(lockPlan(p, true), ['s', 'x']), { go: ['x'], stays: [{ id: 's', by: 'Usual day' }] }, 'a locked plan keeps what it holds');
});
