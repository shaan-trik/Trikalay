import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stepsOf } from '../breath.js';
import { storyOf } from '../figure.js';
import { leftOf, onlyParts, partIds, satTo } from '../some.js';

const part = (id, sec = 60) => ({ id, name: id, kind: 'dhyan', sec });
const seq = { id: 's', name: 'S', blocks: [{ id: 'b1', kind: 'dhyan', steps: [part('a')] }, { id: 'b2', kind: 'group', name: 'G', gap: 5, ready: 20, steps: [part('b'), part('c')] }, { id: 'b3', kind: 'dhyan', steps: [part('d')] }] };

test('only the chosen parts are sat, in their own order, and empty groups fall away', () => {
  const q = onlyParts(seq, ['d', 'c']);
  assert.deepEqual(partIds(q), ['c', 'd']);
  assert.deepEqual(q.blocks.map((b) => b.id), ['b2', 'b3']);
  assert.deepEqual(stepsOf(q, 10).map((x) => [x.name, x.k, x.sec]), [['c', 'settle', 20], ['c', 'sit', 60], ['d', 'settle', 10], ['d', 'sit', 60]]);
  assert.deepEqual(partIds(seq), ['a', 'b', 'c', 'd']);
});

test('what is left counts every sitting of this place in the day, and no other', () => {
  assert.deepEqual(leftOf(seq, 'e', {}), []);
  assert.deepEqual(leftOf(seq, 'e', { sat: [{ id: 'e', parts: ['a'] }, { id: 'other', parts: ['b'] }, { id: 'e', parts: ['c'] }] }), ['b', 'd']);
  assert.deepEqual(leftOf(seq, 'e', { sat: [{ id: 'e', parts: ['a', 'b', 'c', 'd'] }] }), []);
  assert.deepEqual(leftOf(seq, 'e', { sat: [{ seq: 's', sec: 30 }] }), []); // from before parts were kept
});

test('a part counts when it was sat to its end', () => {
  const { parts, total } = storyOf(stepsOf(seq, 10));
  const ids = partIds(seq);
  assert.deepEqual(satTo(parts, ids, 100), ['a']);
  assert.deepEqual(satTo(parts, ids, total, ['b']), ['a', 'c', 'd']);
});
