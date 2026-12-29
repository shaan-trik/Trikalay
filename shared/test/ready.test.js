import test from 'node:test';
import assert from 'node:assert/strict';
import { stepsOf } from '../breath.js';
import { momentAt, storyOf } from '../figure.js';
import { isBefore, renewed, calmWays, fastWays, leadOf, letGo, PATH, oneNaam, pictureOf, take, takenOf } from '../ready.js';

const items = [
  { id: 'n', kind: 'pranayam', title: 'Nadi Shodhan', breath: { ratio: [4, 16, 8], rounds: 12, alternate: true } },
  { id: 'k', kind: 'pranayam', title: 'Kapalbhati', fast: { way: 'kapalbhati' } },
  { id: 's', kind: 'dhyan', title: 'Naam Sumiran', fig: 'sumiran' },
];
const plan = (steps, taken) => ({ sequences: [{ id: 'q', blocks: [{ id: 'b', steps }] }], ...(taken && { taken }) });
const ids = (p) => takenOf(p, items).all.map((x) => x.id).join('');

test('nothing is there until it is taken, and it can be let go', () => {
  assert.equal(ids(plan([])), '');
  const p = take(take(plan([]), 's'), 's');
  assert.deepEqual([ids(p), p.taken.length, ids(letGo(p, 's'))], ['s', 1, '']);
});
test('what a sequence already uses is there by itself', () => {
  assert.equal(ids(plan([{ kind: 'pranayam', name: 'Nadi Shodhan' }, { kind: 'pranayam', name: 'Skull shining', fast: { way: 'kapalbhati' } }])), 'nk');
  assert.equal(ids(plan([{ kind: 'dhyan', name: 'Mine', from: 's' }])), 's');
  assert.equal(ids(plan([{ kind: 'dhyan', name: 'Meditation' }])), '');
});
test('a part offers only the ways the person has, and the one it already is', () => {
  const { all } = takenOf(plan([], ['k']), items);
  assert.deepEqual([calmWays(all, 'Matra-baddha'), fastWays(all, 'own').map((f) => f.way)], [['Matra-baddha'], ['kapalbhati']]);
});
test('Matra-baddha, saved under the wrong name, gets the right one', () => {
  const old = { id: 'x', kind: 'pranayam', name: 'Matrika-baddha', breath: { ratio: [4, 16, 8], alternate: false } };
  assert.deepEqual([isBefore(old), renewed(old, [])], [true, { ...old, name: 'Matra-baddha' }]);
  const own = { ...old, name: 'Mine' };
  assert.deepEqual([isBefore(own), renewed(own, []) === own], [false, true]);
});
test('a naam is one single name', () => {
  assert.deepEqual([oneNaam('  राम '), oneNaam('Om Namah Shivaya'), oneNaam('a'.repeat(40)).length, oneNaam(null)], ['राम', 'Om', 14, '']);
});
test('its figure and its naam reach the picture of the sitting', () => {
  const s = storyOf(stepsOf({ blocks: [{ id: 'b', steps: [{ id: 'x', name: 'N', kind: 'dhyan', sec: 60, fig: 'sumiran', naam: 'शिव' }] }] }, 10));
  const { part } = momentAt(s, 30);
  assert.deepEqual([part.fig, part.naam, pictureOf(items[0]), pictureOf(items[1])], ['sumiran', 'शिव', 'turn', 'kapalbhati']);
});
test('Browse brings forward the first practice on the path that the person does not have yet', () => {
  const lib = [{ id: 'k', kind: 'pranayam', title: 'Kapalbhati', at: 0 }, ...PATH.toReversed().map((title, i) => ({ id: title, kind: 'dhyan', title, at: i + 1 }))];
  let p = plan([]);
  const seen = lib.map(() => {
    const x = leadOf(p, lib);
    p = take(p, x.id);
    return x.id;
  });
  assert.deepEqual(seen, [...PATH, 'k']);
  assert.equal(leadOf(p, lib).id, 'Naam Sumiran');
  assert.equal(leadOf(letGo(p, 'Udaya Dhyan'), lib).id, 'Udaya Dhyan');
  // Those still locked for the person are not in the list, so the first open one leads.
  assert.equal(leadOf(plan([]), lib.filter((x) => ['Nadi Shodhan', 'Matra-baddha', 'k'].includes(x.id))).id, 'Matra-baddha');
  assert.equal(leadOf(plan([]), []), undefined);
});
