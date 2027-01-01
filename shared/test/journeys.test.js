import { test } from 'node:test';
import assert from 'node:assert/strict';
import { practiceSec, stepsOf } from '../breath.js';
import { JOURNEYS, fitJourney, guided, leastOf, limitsOf, lengthsOf, nearest } from '../journeys.js';
import { partOf, renewed } from '../ready.js';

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
    assert.ok(j.told <= j.usual && j.usual < j.most && j.least % j.step === 0 && j.most % j.step === 0, journey);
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

const naag = { id: 'n1', title: 'Naag Swas', kind: 'pranayam', world: 'naag', voiced: true, fast: { way: 'naag', in: 1, out: 1, reps: 30, rounds: 3, rest: 30 } };
test('a breath with a world of its own lasts as its numbers say, with the voice and without', () => {
  const st = partOf(naag);
  const steps = stepsOf({ steps: [st] }, 10);
  assert.deepEqual(steps.map((s) => s.k), ['settle', 'sit']);
  assert.deepEqual(steps[1].journey, { id: 'naag', item: 'n1', told: true, set: naag.fast });
  assert.ok(Math.abs(steps[1].sec - 475.85) < 1e-6);
  assert.equal(practiceSec({ ...st, told: false }), 346);
  assert.equal(practiceSec({ ...st, fast: { ...st.fast, rounds: 9, reps: 200, rest: 300 } }), practiceSec(st), 'the voice cannot be made longer');
  assert.ok(practiceSec({ ...st, told: false, fast: { ...st.fast, rounds: 9 } }) > 900);
  assert.deepEqual([limitsOf(st).reps, limitsOf(st).in, limitsOf({ ...st, fast: { ...st.fast, reps: 20 } }).in], [30, 1, 2]);
});
const naam = { id: 's1', title: 'Naam Sumiran', kind: 'dhyan', journey: 'sumiran', sec: 1200, voiced: true };
test('Naam Sumiran goes with the one naam of the person', () => {
  const st = { ...partOf(naam), naam: 'राम' };
  assert.deepEqual(stepsOf({ steps: [st] }, 0)[0].journey, { id: 'sumiran', item: 's1', told: true, naam: 'राम' });
  assert.equal(partOf(naam).naam, 'शिव');
  const old = { id: 'p', name: 'Mine', kind: 'dhyan', sec: 900, sets: 3, fig: 'sumiran', naam: 'उमा', bed: 'sumiran.0' };
  assert.deepEqual(renewed(old, [naam]), { id: 'p', name: 'Mine', kind: 'dhyan', sec: 900, from: 's1', journey: 'sumiran', naam: 'उमा', told: true });
  assert.equal(renewed(old, [{ ...naam, voiced: false }]).told, false, 'a voice that is not open is not promised');
  for (const p of [{ sec: 6000 }, { sec: 120 }, { voice: { id: 'v', sec: 900 } }, { fig: 'sky' }]) {
    const st2 = { ...old, ...p };
    assert.equal(renewed(st2, [naam]), st2);
  }
  assert.equal(renewed(old, []), old);
});
test('it replaces the one that was there before', () => {
  const old = { id: 'p', kind: 'pranayam', name: 'Naag Swas', sound: 'naag.2', fast: { way: 'naag', in: 3, out: 3, reps: 10, rounds: 3, rest: 30 } };
  const now = renewed(old, [naag]);
  assert.deepEqual([now.world, now.from, now.told, now.fast, now.id], ['naag', 'n1', true, naag.fast, 'p']);
  const mine = renewed({ ...old, fast: { ...old.fast, in: 2, out: 2 } }, [naag]);
  assert.deepEqual([mine.told, mine.fast.in, mine.fast.reps], [true, 2, 10], 'numbers of their own stay');
  const more = renewed({ ...old, fast: { ...old.fast, rounds: 7 } }, [naag]);
  assert.deepEqual([more.told, more.fast.rounds], [false, 7], 'more than the voice guides goes on with the sound alone');
  const led = { ...old, voice: { id: 'v', sec: 60 } };
  assert.equal(renewed(led, [naag]), led);
  assert.equal(renewed(old, []), old, 'locked for this person');
  assert.equal(renewed(now, [naag]), now);
});
test('a length is one there is a recording of', () => {
  assert.deepEqual([13, 14, 17, 18, 22, 23, 28, 40].map((m) => nearest('poojan', m, 13)), [13, 15, 15, 20, 20, 25, 30, 30], 'with the voice: its words, then every five');
  assert.deepEqual([6, 12, 13].map((m) => nearest('poojan', m, 10)), [10, 10, 15], 'the sound alone: every five');
  assert.deepEqual(lengthsOf('udaya', 19), [19, 20, 25, 30, 35, 40, 45, 50, 55, 60]);
  assert.deepEqual(lengthsOf('sumiran', 10).at(-1), 90);
  for (const [id, j] of Object.entries(JOURNEYS)) for (const least of [j.told, j.least]) for (let m = 1; m <= j.most + 9; m++) {
    const x = nearest(id, m, least);
    assert.ok(x >= least && x <= j.most && (x === least || x % 5 === 0), `${id} ${m}`);
  }
});
