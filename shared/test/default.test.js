import { test } from 'node:test';
import assert from 'node:assert/strict';
import { practiceSec } from '../breath.js';
import { asItCame, isAsItCame, partOf } from '../ready.js';

const items = [
  { id: 'n', title: 'Nadi Shodhan', kind: 'pranayam', breath: { ratio: [4, 16, 8], rounds: 12, alternate: true } },
  { id: 'k', title: 'Kapalbhati', kind: 'pranayam', fast: { way: 'kapalbhati', in: 0, out: 0.5, reps: 30, rounds: 3, rest: 30 } },
  { id: 's', title: 'Sky', kind: 'dhyan', fig: 'sky', sec: 900 },
  { id: 'y', title: 'Surya Namaskar', kind: 'yoga', rounds: { n: 12, sec: 50, rest: 0 } },
  { id: 'u', title: 'Udaya Dhyan', kind: 'dhyan', journey: 'udaya', sec: 1200, voiced: true },
];
const change = { n: { breath: { ratio: [6, 24, 12], rounds: 20, matra: 1, sets: 2, rest: 60, alternate: true } }, k: { fast: { way: 'kapalbhati', in: 0, out: 1, reps: 90, rounds: 1, rest: 5 } }, s: { sec: 60, sets: 1 }, y: { rounds: { n: 3, sec: 10, rest: 9 } }, u: { sec: 3600 } };

test('whatever was done to its length, the default brings it back', () => {
  for (const x of items) {
    const st = { id: 'p', ...partOf(x) };
    assert.ok(isAsItCame(st, asItCame(st, items)), `${x.title} is at its default`);
    const other = { ...st, ...change[x.id] };
    const came = asItCame(other, items);
    assert.ok(!isAsItCame(other, came), x.title);
    const back = { ...other, ...came };
    assert.equal(practiceSec(back), practiceSec(st), x.title);
    assert.ok(isAsItCame(back, asItCame(back, items)), x.title);
  }
});
test('the voice stays as chosen, and the default always has room for its words', () => {
  assert.deepEqual(asItCame({ journey: 'poojan', from: 'gone', sec: 2400, told: true }, []), { sec: 780 });
  assert.deepEqual(asItCame({ journey: 'poojan', from: 'gone', sec: 2400, told: false }, []), { sec: 900 }, 'the sound alone goes in fives from ten');
});
test('what a person made themselves has no default', () => {
  assert.equal(asItCame({ name: 'My breath', kind: 'pranayam', breath: { own: true, ratio: [4, 4, 6], rounds: 12 } }, items), null);
  assert.equal(asItCame({ ...partOf(items[0]), name: 'My breath', breath: { own: true, ratio: [4, 4, 6], rounds: 12 } }, items), null);
  assert.equal(asItCame({ name: 'Dharana', kind: 'dhyan', sec: 1200 }, items), null);
});
