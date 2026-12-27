import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stepsOf } from '../breath.js';
import { momentAt, storyOf } from '../figure.js';

const sit = (parts, settle = 10) => {
  const steps = stepsOf({ blocks: parts.map((p, i) => ({ id: `b${i}`, kind: 'dhyan', steps: [{ id: `s${i}`, name: `P${i}`, ...p }] })) }, settle);
  return storyOf(steps);
};
const dhyan = { kind: 'dhyan', sec: 60 };
const yoga = (n, rest = 0) => ({ kind: 'yoga', rounds: { n, sec: 10, rest } });
const nadi = { kind: 'pranayam', breath: { ratio: [4, 16, 8], rounds: 3, alternate: true } };
const every = (s, look) => { for (let t = 0; t <= s.total + s.closing; t += 0.1) look(momentAt(s, t), t); };

test('the same kind in a row is one row, and another kind between begins a new one', () => {
  const s = sit([dhyan, dhyan, nadi, dhyan, { kind: 'visual', sec: 60 }]);
  assert.deepEqual(s.rows.map((r) => [r.kind, r.parts.length]), [['dhyan', 2], ['pranayam', 1], ['dhyan', 2]], 'what was a visualisation is a dharana too');
  assert.deepEqual([s.parts[3].fig, s.parts[4].fig], [undefined, 'within'], 'and keeps the figure it had');
});

test('an ending lives in the quiet before the next practice, and the next begins on time', () => {
  const s = sit([dhyan, dhyan]);
  assert.equal(momentAt(s, 69).phase, 'run');
  assert.deepEqual([momentAt(s, 71).phase, momentAt(s, 71).k], ['place', 0]);
  assert.deepEqual([momentAt(s, 79).phase, momentAt(s, 79).k, momentAt(s, 79).u], ['run', 1, 0]);
  assert.ok(momentAt(s, 90).u > 0);
});

test('a row that ends becomes whole before another kind comes', () => {
  const s = sit([dhyan, yoga(4)]);
  const seen = [];
  for (let t = 70; t < 80; t += 0.1) { const m = momentAt(s, t); const x = `${m.kind} ${m.phase}`; if (seen.at(-1) !== x) seen.push(x); }
  assert.deepEqual(seen, ['dhyan place', 'dhyan whole', 'yoga run']);
  assert.ok(momentAt(s, 78.45).alpha < 0.2);
});

test('the live breath is never covered, however short the quiet is', () => {
  for (const settle of [0, 1, 3, 10]) {
    const s = sit([dhyan, nadi, nadi, yoga(3)], settle);
    every(s, (m, t) => {
      const p = s.parts.find((x) => x.kind === 'pranayam' && t >= x.from + 0.01 && t < x.to - 0.01);
      if (p) assert.deepEqual([m.kind, m.phase, m.k], ['pranayam', 'run', p.k], `settle ${settle}, at ${t}`);
    });
  }
});

test('every moment is complete, for any uneven numbers', () => {
  for (const settle of [0, 2, 5, 10, 60]) every(sit([yoga(4), yoga(20, 3), yoga(1), nadi, dhyan, { kind: 'timer', sec: 30 }, { kind: 'bhajan', sec: 7 }], settle), (m, t) => {
    for (const v of [m.p, m.alpha]) assert.ok(v >= 0 && v <= 1, `${settle} ${t} ${JSON.stringify(m.phase)}`);
    if (m.phase === 'sitting') return;
    for (const v of [m.u, m.ru, m.flash]) assert.ok(v >= 0 && v <= 1);
    assert.ok(m.r >= 0 && m.r < m.rounds && m.k < m.n && m.all.length === m.n);
  });
});

test('a round that ends is felt, in the rest after it too', () => {
  const s = sit([yoga(3, 5)], 0);
  assert.equal(momentAt(s, 5).flash, 0);
  assert.ok(momentAt(s, 11).flash > 0.9);
  assert.deepEqual([momentAt(s, 12).r, momentAt(s, 12).ru], [0, 1]);
  assert.equal(momentAt(s, 16).r, 1);
});

test('the last one has time to end, and only different kinds make a sitting', () => {
  const one = sit([dhyan]);
  assert.equal(momentAt(one, one.total + 1).phase, 'place');
  assert.equal(momentAt(one, one.total + one.closing).phase, 'whole');
  const two = sit([dhyan, yoga(2)]);
  assert.deepEqual(momentAt(two, two.total + two.closing).kinds, ['dhyan', 'yoga']);
});

test('a chosen flower goes with its song', () => {
  const s = sit([{ kind: 'bhajan', sec: 60, flower: 'rose', colour: 'gold' }, { kind: 'bhajan', sec: 60 }]);
  assert.deepEqual(s.rows[0].all.map((x) => [x.flower, x.colour]), [['rose', 'gold'], [undefined, undefined]]);
});
