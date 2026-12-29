import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { needsOf, needsOfPiece, isPiece } from '../../client/src/lib/sound/score.js';
import { BEDS, DESIGNS } from '../../client/src/yog/pieces.js';
import { bestBed, soundId, stepsOf } from '../breath.js';

const FILES = new Set(readdirSync(new URL('../../client/src/assets/voices/', import.meta.url)).map((f) => f.slice(0, -4)));
const calm = (name, more) => ({ kind: 'pranayam', name, breath: { ratio: [4, 7, 8], rounds: 5, ...more } });
const fast = (way) => ({ kind: 'pranayam', name: 'x', fast: { way, in: way === 'kapalbhati' ? 0 : 1, out: 1, reps: 20, rounds: 2, rest: 10 } });
const PARTS = {
  nadi: calm('Nadi Shodhan', { alternate: true }), matrika: calm('Matrika-baddha', { alternate: false }), even: calm('Even breath', { alternate: false, ratio: [4, 0, 4] }), custom: calm('My breath', { own: true, by: ['right', 'left'] }),
  ...Object.fromEntries(['bhastrika', 'kapalbhati', 'naag', 'pranoday', 'own'].map((w) => [w, fast(w)])),
  ...Object.fromEntries(['tide', 'jyoti', 'sky', 'sumiran', 'within', 'light'].map((fig) => [fig, { kind: 'dhyan', sec: 90, fig }])),
  ...Object.fromEntries(['yoga', 'ritual', 'bhajan', 'timer'].map((kind) => [kind, { kind, sec: 90 }])),
};
test('every practice has three designs, each plays to its end, and all its files are there', () => {
  assert.deepEqual(Object.keys(DESIGNS).sort(), Object.keys(PARTS).sort());
  for (const [id, st] of Object.entries(PARTS)) {
    assert.equal(soundId(st), id);
    for (const design of [0, 1, 2]) for (const plain of [false, true]) {
      const piece = !plain && !st.breath && !st.fast ? `${id}.${design}` : null;
      const names = needsOf(stepsOf({ blocks: [{ steps: [st] }] }, 6), { id, design, plain, piece });
      assert.ok(names.length > 1, `${id} ${design}`);
      assert.deepEqual(names.filter((n) => !FILES.has(n)), [], `${id} ${design}`);
    }
  }
});
test('every piece in the list can play behind another practice', () => {
  const pieces = BEDS.filter((b) => b.id.includes('.'));
  assert.equal(pieces.length, 30);
  for (const b of pieces) {
    assert.ok(isPiece(b.id));
    assert.deepEqual(needsOfPiece(b.id).filter((n) => !FILES.has(n)), [], b.id);
  }
  for (const st of Object.values(PARTS)) if (!st.breath && !st.fast) assert.ok(BEDS.some((b) => b.id === bestBed(st)));
});
