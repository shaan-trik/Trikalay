import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beforeBegan, beginNow, drop, earlier, end, isLit, join, lastDay, lastOfMonths, lengthOf, litDays, reach, redate, sankalpOf, take } from '../sankalp.js';

const yog = { yog: { a: 3 } };
const both = { yog: { a: 3 }, charya: { r: 1 } };
const slip = { yog: { a: 0 } };
const vow = { id: 'v', paths: ['yog'], from: '2026-12-20', to: '2026-12-26' };
const plan = { sankalps: [vow] };
const at = (p, path, key) => sankalpOf(p, path, key);

test('nothing is asked before a sankalp begins, or of a path outside it', () => {
  assert.equal(at({}, 'yog', '2026-12-20').state, 'none', 'a plan from before sankalps has not begun');
  assert.deepEqual(['19', '20', '26', '27'].map((d) => at(plan, 'yog', `2026-12-${d}`).state), ['soon', 'on', 'on', 'over']);
  assert.equal(at(plan, 'gyan', '2026-12-22').state, 'none');
});
test('lengths in days and months', () => {
  assert.equal(lengthOf(vow), 7);
  assert.equal(lastDay('2026-12-27', 21), '2027-01-16');
  assert.equal(lastOfMonths('2027-01-05', 1), '2027-02-04');
  assert.equal(lastOfMonths('2027-01-31', 1), '2027-02-28');
  assert.equal(lastOfMonths('2027-01-01', 3), '2027-03-31');
});
test('a missed day stays dark and the count goes on', () => {
  const days = { '2026-12-20': yog, '2026-12-21': slip, '2026-12-22': yog, '2026-12-19': yog };
  assert.equal(litDays(vow, days, '2026-12-23'), 2);
});
test('a path that joins later is asked for from that day only', () => {
  const p = join(plan, {}, 'v', 'charya', '2026-12-22');
  const { v } = at(p, 'charya', '2026-12-22');
  assert.deepEqual(v.paths, ['yog', 'charya']);
  assert.equal(isLit(v, { '2026-12-21': yog }, '2026-12-21'), true);
  assert.equal(isLit(v, { '2026-12-22': yog }, '2026-12-22'), false);
  assert.equal(isLit(v, { '2026-12-22': both }, '2026-12-22'), true);
  assert.equal(join(plan, {}, 'v', 'charya', '2026-12-18').sankalps[0].joined, undefined, 'before day one it is simply in');
});
test('joining closes the path’s own sankalp and keeps its days', () => {
  const own = { id: 'c', paths: ['charya'], from: '2026-12-18', to: '2027-01-10' };
  const p = join({ sankalps: [vow, own] }, { '2026-12-19': both }, 'v', 'charya', '2026-12-22');
  const old = p.sankalps.find((x) => x.id === 'c');
  assert.deepEqual([old.to, old.lit], ['2026-12-21', 1]);
  assert.equal(at(p, 'charya', '2026-12-22').v.id, 'v');
});
test('a new sankalp for all three takes over on its first day', () => {
  const p = take(plan, { '2026-12-20': yog }, { id: 'n', paths: ['gyan', 'yog', 'charya'], from: '2026-12-23', to: '2027-01-12' }, '2026-12-21');
  assert.equal(p.sankalps[0].lit, undefined, 'the days still to come are not counted early');
  assert.equal(at(p, 'yog', '2026-12-22').v.id, 'v');
  assert.equal(at(p, 'gyan', '2026-12-22').state, 'soon');
  assert.equal(at(p, 'yog', '2026-12-23').v.id, 'n');
  assert.equal(litDays(earlier(p, 'yog', '2026-12-23')[0], { '2026-12-20': yog }, '2026-12-23'), 1);
});
test('begin today, change the days, end, delete', () => {
  const p = beginNow(plan, 'v', '2026-12-18', 900);
  assert.deepEqual([p.sankalps[0].from, p.sankalps[0].to], ['2026-12-18', '2026-12-24']);
  assert.equal(beforeBegan(p.sankalps[0], '2026-12-18', { end: 400 }), true);
  assert.equal(beforeBegan(p.sankalps[0], '2026-12-18', { end: 901 }), false);
  assert.equal(beforeBegan(p.sankalps[0], '2026-12-19', { end: 400 }), false);
  assert.equal(redate(p, 'v', { to: '2027-01-01' }).sankalps[0].at, 900, 'a longer one still began when it began');
  const done = end(plan, { '2026-12-22': yog }, 'v', '2026-12-22');
  assert.deepEqual([done.sankalps[0].to, done.sankalps[0].lit], ['2026-12-22', 1]);
  assert.equal(at(done, 'yog', '2026-12-22').state, 'none');
  assert.equal(end(plan, {}, 'v', '2026-12-20').sankalps.length, 0, 'ended before any day was lived, it never was');
  assert.equal(drop(plan, 'v').sankalps.length, 0);
  assert.equal(reach(plan), '2026-12-20');
  assert.equal(reach(done), null);
});
