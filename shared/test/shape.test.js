import assert from 'node:assert/strict';
import test from 'node:test';
import { basePlan, hhmm } from '../day.js';
import { begin, moveTo, placeAt, pushFrom, sleepFrom, sleepOf, takeOut, troubles } from '../shape.js';

const starts = ['05:00', '12:00', '18:00'];
const it = (id, prahar, dur, more) => ({ id, name: id, prahar, dur, ...more });
const see = (items, s = starts) => basePlan(items, s).map((x) => `${x.id} ${hhmm(x.start)} ${x.prahar}`).join(', ');
const dawn = [it('a', 0, 20), it('b', 0, 30), it('c', 0, 10), it('w', 0, 60, { at: '09:00' }), it('x', 0, 15), it('l', 1, 30)];

test('reordering a chain closes it up and touches nothing after it', () => {
  assert.equal(see(moveTo(dawn, starts, 'a', 0, 2)), 'b 05:00 0, c 05:30 0, a 05:40 0, w 09:00 0, x 10:00 0, l 12:00 1');
  assert.equal(see(moveTo(dawn, starts, 'c', 0, 0)), 'c 05:00 0, a 05:10 0, b 05:30 0, w 09:00 0, x 10:00 0, l 12:00 1');
});
test('a chain with its own beginning keeps that beginning', () => {
  const own = [it('a', 0, 20, { at: '06:00' }), it('b', 0, 30)];
  assert.equal(see(moveTo(own, starts, 'a', 0, 1)), 'b 06:00 0, a 06:30 0');
  assert.equal(see(moveTo(own, starts, 'b', 0, 0)), 'b 06:00 0, a 06:30 0');
});
test('leaving the chain or the day: what followed keeps its time', () => {
  assert.equal(see(moveTo(dawn, starts, 'a', 1, 1)), 'b 05:20 0, c 05:50 0, w 09:00 0, x 10:00 0, l 12:00 1, a 12:30 1');
  assert.equal(see(moveTo(dawn, starts, 'a', 0, 4)), 'b 05:20 0, c 05:50 0, w 09:00 0, x 10:00 0, a 10:15 0, l 12:00 1');
  assert.equal(see(takeOut(dawn, starts, 'a')), 'b 05:20 0, c 05:50 0, w 09:00 0, x 10:00 0, l 12:00 1');
});
test('dropped into free time, the next one with a time stays', () => {
  assert.equal(see(moveTo(dawn, starts, 'l', 0, 3)), 'a 05:00 0, b 05:20 0, c 05:50 0, l 06:00 0, w 09:00 0, x 10:00 0');
});
test('a time of its own', () => {
  assert.equal(see(placeAt(dawn, starts, 'a', '05:10')), 'a 05:10 0, b 05:30 0, c 06:00 0, w 09:00 0, x 10:00 0, l 12:00 1');
  assert.equal(see(placeAt(dawn, starts, 'a', '19:00')), 'b 05:20 0, c 05:50 0, w 09:00 0, x 10:00 0, l 12:00 1, a 19:00 2');
  assert.equal(see(placeAt(dawn, starts, 'a', '01:00', true)), 'b 05:20 0, c 05:50 0, w 09:00 0, x 10:00 0, l 12:00 1, a 01:00 2');
});
test('another beginning for a prahar regroups what has its own time', () => {
  assert.equal(see(begin({ starts, yog: dawn }, 1, '08:30').yog, ['05:00', '08:30', '18:00']), 'a 05:00 0, b 05:20 0, c 05:50 0, l 08:30 1, w 09:00 1, x 10:00 1');
});
test('every clash has a way out that leaves no clash', () => {
  const plan = { starts, yog: [it('a', 0, 90), it('b', 0, 30, { at: '06:00' }), it('c', 0, 30, { at: '06:30' }), it('d', 0, 30, { at: '10:00' })] };
  const [t] = troubles(plan);
  assert.equal(t.fix.label, 'Start at 6:30 AM');
  const after = t.fix.change(plan);
  assert.equal(see(after.yog), 'a 05:00 0, b 06:30 0, c 07:00 0, d 10:00 0');
  assert.deepEqual(troubles(after), []);
});
test('a fixed time stays, and the one before it gives way', () => {
  const task = { starts, yog: [it('a', 0, 90), it('b', 0, 30, { at: '06:00', pin: true })] };
  assert.equal(troubles(task)[0].fix.label, 'Make a 1 h');
  assert.deepEqual(troubles(troubles(task)[0].fix.change(task)), []);
  const practice = { starts, yog: [it('a', 0, 30, { at: '05:45', seq: 's' }), it('b', 0, 30, { at: '06:00', pin: true })] };
  assert.equal(troubles(practice)[0].fix.label, 'Start a at 5:30 AM');
  assert.deepEqual(troubles(troubles(practice)[0].fix.change(practice)), []);
  assert.equal(troubles({ starts, yog: [it('a', 0, 90, { seq: 's' }), it('b', 0, 30, { at: '06:00', pin: true })] })[0].fix, undefined);
});
test('before a fixed time, free time is used before a task gets shorter', () => {
  const plan = { starts, yog: [it('l', 1, 30, { at: '13:45' }), it('w', 1, 60, { at: '14:00', pin: true })] };
  assert.equal(troubles(plan)[0].fix.label, 'Start l at 1:30 PM');
});
test('sleep ends as Pratah begins, and gives way to a late evening', () => {
  const plan = sleepFrom({ starts, yog: [it('a', 2, 60, { at: '21:30' })] }, '22:00');
  assert.equal(plan.sleep.dur, 420);
  assert.equal(hhmm(sleepOf(plan).start), '22:00');
  const [t] = troubles(plan);
  assert.equal(t.fix.label, 'Sleep at 10:30 PM');
  assert.deepEqual(troubles(t.fix.change(plan)), []);
  assert.equal(sleepFrom(plan, '00:30').sleep.dur, 270);
});
test('pushing stops at free time', () => {
  const items = [it('a', 0, 40), it('b', 0, 30, { at: '05:30' }), it('c', 0, 30, { at: '08:00' })];
  assert.equal(see(pushFrom(items, starts, 'b')), 'a 05:00 0, b 05:40 0, c 08:00 0');
});
