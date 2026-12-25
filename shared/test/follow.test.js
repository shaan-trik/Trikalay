import test from 'node:test';
import assert from 'node:assert/strict';
import { basePlan, livePlan, toMin as t } from '../day.js';
import { arcs, finish, inFront, isDoing, moved, start, wayOut } from '../follow.js';

const S = ['05:00', '12:00', '18:00'];
const END = t('05:00') + 1440;
const items = [
  { id: 'sit', name: 'Meditation', prahar: 0, dur: 60, seq: 'q' },
  { id: 'bath', name: 'Bath', prahar: 0, dur: 20 },
  { id: 'food', name: 'Breakfast', prahar: 0, dur: 30 },
  { id: 'work', name: 'Work', prahar: 0, at: '07:00', dur: 240, pin: true },
  { id: 'noon', name: 'Nadi Shodhan', prahar: 1, dur: 20, seq: 'r' },
];
const base = basePlan(items, S);
const at = (p, id) => p.find((x) => x.id === id);
const live = (day, now) => livePlan(base, day.live, END, now);
const front = (day, now) => inFront(live(day, now), day, now);

test('one thing is in front: what goes on, then what is now, then what comes', () => {
  assert.deepEqual([front({}, t('05:10')).x.id, front({}, t('05:10')).how], ['sit', 'now']);
  assert.deepEqual([front({}, t('06:10')).x.id, front({}, t('06:10')).open.map((x) => x.id)], ['bath', ['sit']], 'a missed practice stays open, quietly');
  const day = { live: { sit: { s: t('06:10') } } };
  assert.deepEqual([front(day, t('06:30')).x.id, front(day, t('06:30')).how], ['sit', 'doing']);
  assert.deepEqual([front({ yog: { sit: 3 } }, t('11:30')).x.id, front({ yog: { sit: 3 } }, t('11:30')).how], ['noon', 'next']);
});
test('an open practice leads its own part of the day, but not a fixed time', () => {
  const see = (now, here) => inFront(live({}), {}, t(now), { here }).x.id;
  assert.deepEqual([see('06:10', 0), see('08:00', 0), see('11:30', 0), see('12:05', 1), see('12:40', 1)], ['sit', 'work', 'sit', 'noon', 'noon']);
});
test('when only a missed practice is left, it is offered, and after bedtime the day rests', () => {
  const day = { yog: { noon: 2 } };
  assert.equal(front(day, t('20:00')).how, 'open');
  assert.equal(inFront(live(day), day, t('23:00'), { bed: t('22:30') }).how, 'rest');
  assert.equal(front({ yog: { noon: 2, sit: 3 } }, t('20:00')).how, 'rest');
});
test('a late start moves only what is still to come', () => {
  const p = live({ live: { sit: { s: t('06:10') } } }, t('06:15'));
  assert.equal(at(p, 'bath').start, t('07:10'), 'bath was not over at 6:10, so it waits');
  const q = live({ live: { sit: { s: t('12:30') } } }, t('12:31'));
  assert.deepEqual([at(q, 'bath').start, at(q, 'food').start, at(q, 'work').clash], [t('06:00'), t('06:20'), undefined]);
  assert.equal(at(q, 'noon').start, t('12:00'), 'and neither is a practice whose time had gone by');
});
test('something still going on takes the time it really takes, but not for ever', () => {
  const day = { live: { bath: { s: t('06:00') } } };
  assert.equal(at(live(day, t('06:25')), 'food').start, t('06:25'));
  assert.equal(at(live(day, t('09:00')), 'food').start, t('06:20'));
  assert.equal(isDoing(at(base, 'bath'), day, t('09:00')), false);
});
test('beginning one thing ends the one before it, and begun early goes ahead', () => {
  const day = { live: { bath: { s: t('06:00') } } };
  const c = start(day.live, live(day), day, 'food', t('06:12'));
  assert.deepEqual([c.bath.f, c.food.s], [t('06:12'), t('06:12')]);
  const e = livePlan(base, start({}, base, {}, 'noon', t('05:00')), END);
  assert.deepEqual([e[0].id, at(e, 'sit').start], ['noon', t('05:20')]);
});
test('done without starting stays in its own time, done after starting is real', () => {
  assert.deepEqual(finish({}, at(base, 'bath'), t('15:00')).bath, { s: t('06:00'), f: t('06:20') });
  assert.deepEqual(finish({ bath: { s: t('06:05') } }, at(base, 'bath'), t('06:50')).bath, { s: t('06:05'), f: t('06:50') });
});
test('more time says what it moves, and who can give it when a fixed time is near', () => {
  const c = { sit: { s: t('05:00'), more: 10 } };
  assert.deepEqual(moved(live({}), livePlan(base, c, END), 'sit').map((m) => m.text), ['at 6:10 AM', 'at 6:30 AM']);
  assert.equal(wayOut(base, c, END, t('05:50')), null);
  const w = wayOut(base, { sit: { s: t('05:00'), more: 30 } }, END, t('05:50'));
  assert.deepEqual([w.wall.name, w.over, w.label, w.next.food.more], ['Work', 20, 'Make Breakfast 20 min shorter', -20]);
  const two = wayOut(base, { sit: { s: t('05:00'), more: 55 } }, END, t('05:50'));
  assert.deepEqual([two.gives.map((g) => g.text), two.label], [['15 min shorter', 'left out today'], 'Shorten 2 tasks']);
  assert.equal(livePlan(base, two.next, END).some((x) => x.clash), false);
  assert.equal(wayOut(base, { sit: { s: t('05:00'), more: 90 } }, END, t('05:50')).next, null, 'no room at all is said plainly');
});
test('an arc lights when every practice in it was lived at least partly', () => {
  const plan = { starts: S };
  assert.deepEqual(arcs(plan, base, { yog: { sit: 1, noon: 0 } }).map((a) => a.lit), [true, false, false]);
});
