import assert from 'node:assert/strict';
import test from 'node:test';
import { stepsOf } from '../breath.js';
import { framesOf, joined, readTrack, trackOf } from '../joined.js';

const nadi = (breath, more = {}) => stepsOf({ blocks: [{ id: 'b', steps: [{ id: 's', kind: 'pranayam', name: 'Nadi Shodhan', breath: { ratio: [4, 16, 8], rounds: 12, alternate: true, ...breath }, ...more }] }] }, 0);
test('a recording is as long as the practice and its ending, and no join drifts', () => {
  for (const [one, sets, rest] of [[30, [12], 30], [37, [40], 0], [44, [22, 6], 30], [86, [6, 4, 4], 45], [142, [100], 0]]) {
    const row = joined({ one, sets, rest });
    const all = sets.reduce((a, n) => a + n * one, 0) + rest * (sets.length - 1);
    assert.ok(Math.abs(framesOf(row) * 0.024 - all - 13) < 0.03);
    let done = 0;
    for (const x of row) {
      if (x.of === 'body' && x.from) assert.ok(Math.abs(((x.from * 0.024 + 0.12) % one + one) % one) < 0.03 || one - ((x.from * 0.024 + 0.12) % one) < 0.03, 'it goes on just before a breath in');
      assert.ok(x.frames > 0);
      if (x.of === 'body') assert.ok((x.from + x.frames) * 0.024 < 16 * one + 0.5, 'it never asks for more than there is');
      done += x.frames;
    }
    assert.equal(done, framesOf(row));
  }
});
test('the left and the right stay where they are, however often it goes round', () => {
  let t = 0;
  for (const x of joined({ one: 30, sets: [40], rest: 0 })) {
    if (x.of === 'body') assert.equal(Math.round((x.from * 0.024 + 0.12) / 30) % 2, Math.round((t * 0.024 + 0.12) / 30) % 2);
    t += x.frames;
  }
});
test('only what is recorded has a name', () => {
  assert.equal(trackOf(nadi({})), 'nadi-4-0-12');
  assert.equal(trackOf(nadi({ rounds: 5, sets: 2 })), 'nadi-4-30-6.4');
  assert.equal(trackOf(nadi({ ratio: [5, 20, 10], matra: 1 })), 'nadi-5-0-12');
  assert.equal(trackOf(nadi({ ratio: [4, 0, 4] })), null);
  assert.equal(trackOf(nadi({ ratio: [4, 16, 9] })), null);
  assert.equal(trackOf(nadi({ rounds: 5, sets: 2, rest: 33 })), null, 'a rest that is not recorded');
  assert.equal(trackOf(nadi({}, { sound: 'nadi.1' })), null, 'another sound');
  assert.equal(trackOf(nadi({}, { bed: 'silence' })), null);
  assert.equal(trackOf(nadi({ by: ['right', 'left'] })), null);
  assert.equal(trackOf(nadi({ empty: 0 })), null);
  for (const bad of ['', 'x', 'nadi-3-0-4', 'nadi-4-0-0', 'nadi-4-0-501', 'nadi-4-31-4.4', 'constructor-4-0-4', 'nadi-4-0-4.', '../nadi-4-0-4']) assert.equal(readTrack(bad), null, bad);
});
const one = (st) => stepsOf({ blocks: [{ id: 'b', steps: [{ id: 's', kind: 'pranayam', ...st }] }] }, 0);
const secs = (name) => readTrack(name).reduce((a, x) => a + x.frames, 0) * 0.024;
test('the other breaths have names too, and each lasts as long as its steps', () => {
  const fast = (way, more = {}) => ({ name: way, fast: { way, in: 0, out: 0.5, reps: 30, rounds: 3, rest: 30, ...more } });
  for (const [st, name] of [
    [{ name: 'Matra-baddha', breath: { ratio: [4, 16, 8], rounds: 2, alternate: false } }, 'matrika-4-0-2'],
    [{ name: 'Even breath', breath: { ratio: [4, 0, 4], rounds: 24, alternate: false } }, 'even-4x4-0-24'],
    [{ name: 'Even breath', breath: { ratio: [4, 0, 8], rounds: 5, sets: 2, rest: 60, alternate: false } }, 'even-4x8-60-5.5'],
    [{ name: 'Even breath', breath: { ratio: [4, 0, 4], rounds: 1, alternate: false } }, 'even-4x4-0-1'],
    [fast('kapalbhati'), 'kapalbhati-0x5x30-30-3'],
    [fast('kapalbhati', { rounds: 1 }), 'kapalbhati-0x5x30-0-1'],
    [fast('bhastrika', { in: 0.5, reps: 20, rest: 60 }), 'bhastrika-5x5x20-60-3'],
    [fast('pranoday', { in: 2, out: 3, reps: 10 }), 'pranoday-20x30x10-30-3'],
    [fast('kapalbhati', { out: 0.7 }), null],
    [fast('kapalbhati', { rest: 0 }), null],
    [fast('own'), null],
    [{ ...fast('kapalbhati'), sound: 'kapalbhati.0' }, null],
    [{ name: 'Even breath', breath: { ratio: [4, 0, 5], rounds: 5, alternate: false } }, null],
  ]) {
    const steps = one(st);
    assert.equal(trackOf(steps), name, JSON.stringify(st));
    if (name) assert.ok(Math.abs(secs(name) - steps.reduce((a, s) => a + s.sec, 0) - 13) < 0.03, name);
  }
});
