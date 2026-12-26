import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addInto, dropPart, groupParts, isGroup, kindOf, makeGroup, moveBlock, moveInto, removePart, rowsOf, takeOut, ungroup, unitsOf } from '../groups.js';
import { minutesOf, seconds, stepsOf } from '../breath.js';

const st = (id, kind = 'bhajan') => ({ id, name: id, kind, sec: 60 });
const one = (id, kind) => ({ id: `b-${id}`, kind: kind || 'bhajan', steps: [st(id, kind)] });
const four = [one('a'), one('b', 'pranayam'), one('c'), one('d')];
const look = (bs) => bs.map((b) => (isGroup(b) ? `${b.name}(${b.steps.map((s) => s.id)})` : b.steps[0].id)).join(' ');
let n = 0;
const id = () => `n${n++}`;

test('chosen parts become a group where the first of them stood', () => {
  assert.equal(look(groupParts(four, ['d', 'b'], 'g', 'G')), 'a G(b,d) c');
  assert.equal(look(groupParts(four, ['c'], 'g', 'G')), 'a b G(c) d', 'one part can be a group');
  const g = groupParts(four, ['b', 'c'], 'g', 'G');
  assert.equal(look(groupParts(g, ['c', 'd'], 'h', 'H')), 'a G(b) H(c,d)');
  assert.equal(look(groupParts(g, ['b', 'c'], 'h', 'H')), 'a H(b,c) d', 'a group that this emptied goes');
});
test('make a group first, then fill it', () => {
  let b = [...four, makeGroup('g', 'G')];
  assert.equal(look(b), 'a b c d G()');
  assert.equal(minutesOf({ blocks: b }, 10), minutesOf({ blocks: four }, 10), 'an empty group takes no time');
  b = addInto(b, 'g', st('x'));
  b = addInto(b, 'g', st('y'), 'x');
  b = addInto(b, 'g', st('z'), 'x');
  assert.equal(look(moveInto(b, ['a', 'c'], 'g')), 'b d G(x,z,y,a,c)');
});
test('take out, remove and ungroup keep every other part and its quiet', () => {
  const g = [{ ...makeGroup('g', 'G', [st('a'), st('b')]), ready: 5, gap: 3 }, one('c')];
  assert.equal(look(takeOut(g, 'a', 'n')), 'G(b) a c');
  assert.equal(look(takeOut(takeOut(g, 'a', 'n'), 'b', 'm')), 'G() b a c', 'a group taken empty by hand stays');
  assert.equal(look(removePart(g, 'b')), 'G(a) c');
  const u = ungroup(g, 'g', id);
  assert.equal(look(u), 'a b c');
  assert.equal(seconds(stepsOf({ blocks: u }, 10)), seconds(stepsOf({ blocks: g }, 10)));
});
test('drag into, within and out of a group', () => {
  const g = [one('a'), makeGroup('g', 'G', [st('b'), st('c')]), one('d')]; // rows: a, head, b, c, end, d
  assert.equal(rowsOf(g).length, 6);
  assert.equal(look(dropPart(g, 0, 1, 'n')), 'G(a,b,c) d');
  assert.equal(look(dropPart(g, 0, 3, 'n')), 'G(b,c,a) d');
  assert.equal(look(dropPart(g, 0, 4, 'n')), 'G(b,c) a d');
  assert.equal(look(dropPart(g, 2, 3, 'n')), 'a G(c,b) d');
  assert.equal(look(dropPart(g, 3, 1, 'n')), 'a c G(b) d');
  assert.equal(look(dropPart(g, 5, 4, 'n')), 'a G(b,c,d)');
  assert.deepEqual(unitsOf(g), [[0, 0], [1, 4], [5, 5]]);
  assert.equal(look(moveBlock(g, 1, 0)), 'G(b,c) a d');
  const old = [{ id: 'o', kind: 'bhajan', steps: [st('p'), st('q')] }];
  assert.equal(isGroup(dropPart(old, 1, 0, 'n')[1]), true, 'an older group with one part left is still a group');
});
test('a mixed group has a face of its own', () => {
  assert.equal(kindOf(makeGroup('g', 'G', [st('a'), st('b')])), 'bhajan');
  assert.equal(kindOf(makeGroup('g', 'G', [st('a'), st('b', 'pranayam')])), 'group');
  assert.equal(kindOf(makeGroup('g', 'G')), 'group');
});
