import { test } from 'node:test';
import assert from 'node:assert/strict';
import { practiceSec, stepsOf } from '../breath.js';
import { JOURNEYS, fitJourney, guided, leastOf } from '../journeys.js';
import { partOf } from '../ready.js';

const item = { id: 'i1', title: 'Udaya Dhyan', kind: 'dhyan', journey: 'udaya', sec: 1260 };
test('one from Browse becomes a part with its own length and no other sound', () => {
  const [settle, sit, ...more] = stepsOf({ steps: [{ id: 's', ...partOf(item), told: true }] }, 10);
  assert.equal(more.length, 0);
  assert.equal(settle.k, 'settle');
  assert.deepEqual([sit.k, sit.sec, sit.bed, sit.journey], ['sit', 1260, 'silence', { id: 'udaya', item: 'i1', told: true }]);
  assert.equal(practiceSec(partOf(item)), 1260);
});
test('its minutes stay whole and never go under what the words need', () => {
  for (const [journey, j] of Object.entries(JOURNEYS)) {
    assert.ok(j.least < j.told && j.told <= j.usual && j.usual < j.most, journey);
    assert.equal(fitJourney({ journey, sec: 1 }).sec, j.least * 60);
    assert.equal(fitJourney({ journey, told: true, sec: 1 }).sec, j.told * 60);
    assert.equal(fitJourney({ journey, sec: 99999 }).sec, j.most * 60);
    assert.equal(leastOf({ journey }), j.least);
  }
  assert.equal(fitJourney({ journey: 'poojan', sec: 625 }).sec, 600);
});
test('the voice guides unless someone chose the sound alone', () => {
  assert.equal(partOf({ ...item, voiced: true }).told, true);
  assert.equal(partOf(item).told, false, 'a voice that is not open is not promised');
  assert.equal(guided({ journey: 'nyas', sec: 900 }), true);
  assert.equal(guided({ journey: 'nyas', sec: 900, told: false }), false, 'their choice stays');
  assert.equal(guided({ journey: 'udaya', sec: 600 }), false, 'a part too short for the words keeps its length');
});
