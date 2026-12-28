// Runs only where a test database is given: TEST_MONGODB_URI=mongodb://localhost:27017 npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { connectDb } from '../db.js';
import { Item } from '../library.js';
import { LATER, STARTER } from '../starter.js';

const uri = process.env.TEST_MONGODB_URI;
const it = (name, fn) => test(name, { skip: !uri && 'no test database' }, fn);
let server, base, media;
const people = {
  boss: { sub: 'boss', email: 'boss@example.com', email_verified: true },
  fake: { sub: 'fake', email: 'boss@example.com', email_verified: false },
  asha: { sub: 'asha', email: 'asha@example.com' },
  ravi: { sub: 'ravi', email: 'ravi@example.com' },
};
const call = async (who, method, url, body, raw) => {
  const res = await fetch(base + url, {
    method,
    headers: { ...(who && { Authorization: `Bearer ${who}` }), ...(!raw && { 'Content-Type': 'application/json' }) },
    body: raw || (body && JSON.stringify(body)),
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text && /json/.test(res.headers.get('content-type')) ? JSON.parse(text) : text };
};
const MP3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(5000, 7)]);
const sadhana = (audio, extra) => ({ area: 'yog', type: 'practice', title: 'Secret name', groups: ['sturn'], live: true, summary: 'Hidden summary', body: { kind: 'dhyan', audio, sec: 600, how: ['Hidden step'], care: 'Hidden care' }, ...extra });

before(async () => {
  if (!uri) return;
  media = await mkdtemp(path.join(tmpdir(), 'trikalay-'));
  process.env.MEDIA_DIR = media;
  process.env.ADMIN_EMAILS = 'boss@example.com';
  await connectDb(`${uri}/trikalay-test-${process.pid}`);
  for (let i = 0; i < 100 && (await Item.countDocuments()) < STARTER.length + LATER.length; i++) await new Promise((r) => setTimeout(r, 30));
  const verifyToken = async (t) => {
    if (!people[t]) throw Object.assign(new Error('bad'), { code: 'ERR_JWT_INVALID' });
    return { ...people[t], auth_time: Date.now() / 1000 };
  };
  server = createApp({ firebase: { projectId: 'p', apiKey: 'k', authDomain: 'p.firebaseapp.com' }, verifyToken }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
  for (const p of Object.keys(people)) await call(p, 'PUT', '/api/me');
});
after(async () => {
  if (!uri) return;
  server.close();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  await rm(media, { recursive: true });
});

it('the first library is there and open to anyone', async () => {
  const r = await call(null, 'GET', '/api/library');
  assert.equal(r.status, 200);
  assert.equal(r.body.items.length, STARTER.length + LATER.length);
  const one = await call(null, 'GET', `/api/library/${r.body.items.find((x) => x.type === 'reading').id}`);
  assert.ok(one.body.body.sections.length > 1);
});

it('only admins reach the admin side, and an unconfirmed email is not enough', async () => {
  assert.equal((await call(null, 'GET', '/api/admin/items')).status, 401);
  assert.equal((await call('asha', 'GET', '/api/admin/items')).status, 403);
  assert.equal((await call('fake', 'GET', '/api/admin/items')).status, 403);
  assert.equal((await call('boss', 'GET', '/api/admin/items')).status, 200);
  assert.equal((await call('asha', 'PUT', '/api/admin/files', null, MP3)).status, 403);
});

it('a Samayan sadhana: a name with a lock, asked for, approved, opened, taken back', async () => {
  const up = await call('boss', 'PUT', '/api/admin/files', null, MP3);
  assert.equal(up.status, 201);
  const { id } = (await call('boss', 'POST', '/api/admin/items', sadhana(up.body.id))).body;
  const ask = { name: ' Asha ', email: 'asha@sturn.example', batch: 2 };
  for (const bad of [{ name: '' }, { email: 'asha' }, { email: 'a@b.c, x@y.z' }, { email: 'a@b.c\nBcc: x@y.z' }, { batch: 0 }, { batch: 'two' }, { batch: 2.5 }]) {
    assert.equal((await call('asha', 'POST', '/api/keep/requests', { ...ask, ...bad })).status, 400);
  }

  for (const who of [null, 'asha']) {
    const all = await call(who, 'GET', '/api/library');
    assert.ok(!JSON.stringify(all.body.items).includes('Secret name'));
    assert.equal(all.body.locked.length, 1);
    const [card] = all.body.locked;
    assert.deepEqual([card.id, card.title, card.kind], [id, 'Secret name', 'dhyan']);
    assert.ok(Object.keys(card).every((k) => ['id', 'area', 'type', 'kind', 'title', 'topic', 'series'].includes(k)));
    assert.ok(!/Hidden|media/.test(JSON.stringify(all.body)));
    const page = await call(who, 'GET', `/api/library/${id}`);
    assert.deepEqual([page.status, page.body.card], [403, card]);
  }
  assert.equal((await call('asha', 'POST', '/api/keep/requests', ask)).body.requests.sturn, 'waiting');
  await call('asha', 'POST', '/api/keep/requests', { ...ask, batch: 4 });
  assert.equal((await call('boss', 'GET', '/api/keep?from=2026-01-01&to=2026-01-02')).body.me.waiting, 1);
  assert.ok(!('waiting' in (await call('asha', 'GET', '/api/keep?from=2026-01-01&to=2026-01-02')).body.me));
  const asked = (await call('boss', 'GET', '/api/admin/requests')).body;
  assert.equal(asked.length, 1);
  assert.deepEqual([asked[0].name, asked[0].email, asked[0].batch, asked[0].person.email], ['Asha', 'asha@sturn.example', 4, 'asha@example.com']);
  assert.equal((await call('ravi', 'POST', `/api/admin/requests/${asked[0].id}`, { approve: true })).status, 403);
  assert.equal((await call('boss', 'POST', `/api/admin/requests/${asked[0].id}`, { approve: true })).status, 204);

  const page = await call('asha', 'GET', `/api/library/${id}`);
  assert.equal(page.body.title, 'Secret name');
  assert.equal((await call('asha', 'GET', '/api/library')).body.locked.length, 0);
  assert.deepEqual((await call('asha', 'POST', '/api/keep/requests', ask)).body.groups, ['sturn']);
  assert.equal((await call('boss', 'GET', '/api/admin/requests')).body.length, 0);
  const audio = await fetch(base + page.body.body.audio, { headers: { Range: 'bytes=0-9' } });
  assert.deepEqual([audio.status, audio.headers.get('content-type'), (await audio.arrayBuffer()).byteLength], [206, 'audio/mpeg', 10]);
  assert.equal((await fetch(base + page.body.body.audio.replace(/s=./, 's=_'))).status, 403);
  assert.equal((await fetch(`${base}/media/${up.body.id}`)).status, 404);
  assert.equal((await call('ravi', 'GET', `/api/library/${id}`)).status, 403);

  await call('boss', 'PATCH', '/api/admin/people/asha', { groups: [] });
  assert.equal((await call('asha', 'GET', `/api/library/${id}`)).status, 403);
  assert.equal((await call('boss', 'DELETE', `/api/admin/items/${id}`)).status, 204);
  assert.deepEqual(await readdir(media), [], 'its file goes too');
});

it('what was kept for an earlier group stays hidden, and its people keep it', async () => {
  const { id } = (await call('boss', 'POST', '/api/admin/items', { ...STARTER[0], title: 'Older', live: true, groups: ['samaya'] })).body;
  assert.ok(!JSON.stringify((await call('asha', 'GET', '/api/library')).body).includes('Older'));
  const page = await call('asha', 'GET', `/api/library/${id}`);
  assert.deepEqual([page.status, page.body.card], [403, undefined]);
  await call('boss', 'PATCH', '/api/admin/people/ravi', { groups: ['samaya'] });
  assert.equal((await call('ravi', 'GET', `/api/library/${id}`)).status, 200);
  await call('boss', 'PATCH', '/api/admin/people/ravi', { groups: [] });
  await call('boss', 'DELETE', `/api/admin/items/${id}`);
});

it('a draft is seen only by admins', async () => {
  const { id } = (await call('boss', 'POST', '/api/admin/items', { ...STARTER[0], title: 'Draft', live: false })).body;
  assert.equal((await call('asha', 'GET', `/api/library/${id}`)).status, 404);
  assert.equal((await call('boss', 'GET', `/api/library/${id}`)).status, 200);
  await call('boss', 'DELETE', `/api/admin/items/${id}`);
});

it('bad items and files are refused with a clear reason', async () => {
  const bad = [
    [{ ...STARTER[0], title: '' }, /title/i], [{ ...STARTER[0], area: '__proto__' }, /belongs/], [{ ...STARTER[0], groups: ['nobody'] }, /group/],
    [sadhana('../../etc/passwd'), /not a file/], [{ ...STARTER[3], body: { kind: 'dhyan', sec: 'x' } }, /length/i],
  ];
  for (const [body, why] of bad) {
    const r = await call('boss', 'POST', '/api/admin/items', body);
    assert.equal(r.status, 400);
    assert.match(r.body.error, why);
  }
  assert.equal((await call('boss', 'PUT', '/api/admin/files', null, Buffer.from('<html><script>alert(1)</script></html>'))).status, 415);
  assert.deepEqual(await readdir(media), []);
});

it('an admin can make another admin, but cannot quietly remove themselves', async () => {
  await call('boss', 'PATCH', '/api/admin/people/ravi', { admin: true });
  assert.equal((await call('ravi', 'GET', '/api/admin/items')).status, 200);
  assert.equal((await call('ravi', 'PATCH', '/api/admin/people/ravi', { admin: false })).status, 400);
  await call('boss', 'PATCH', '/api/admin/people/ravi', { admin: false });
  assert.equal((await call('ravi', 'GET', '/api/admin/items')).status, 403);
});

it('an old tab cannot overwrite newer work, and empty objects stay objects', async () => {
  const put = (rev, data) => call('asha', 'PUT', '/api/keep/days/2026-12-25', { rev, data });
  assert.deepEqual((await put(0, { yog: {}, 'a.b': { $x: 1 } })).body, { ok: true, rev: 1 });
  assert.equal((await put(1, { yog: { a: 3 } })).body.rev, 2);
  const old = await put(1, { yog: { a: 0 } });
  assert.deepEqual([old.status, old.body.data, old.body.rev], [409, { yog: { a: 3 } }, 2]);
  assert.equal((await put(0, { yog: {} })).status, 409);
  const mine = (await call('asha', 'GET', '/api/keep?from=2026-12-01&to=2026-12-31')).body;
  assert.deepEqual(mine.days['2026-12-25'].data, { yog: { a: 3 } });
  assert.deepEqual((await call('ravi', 'GET', '/api/keep?from=2026-12-01&to=2026-12-31')).body.days, {});
  assert.equal((await put(2, 'x')).status, 400);
  assert.equal((await call('asha', 'PUT', '/api/keep/days/2026-13-45', { rev: 0, data: {} })).status, 400);
});

it('deleting an account removes everything kept about the person', async () => {
  await call('asha', 'PUT', '/api/keep/plan', { rev: 0, data: { a: 1 } });
  assert.equal((await call('asha', 'DELETE', '/api/me')).status, 204);
  const { Plan, Day, Request, User } = mongoose.models;
  assert.deepEqual(await Promise.all([Plan, Day, Request].map((m) => m.countDocuments({ uid: 'asha' }))), [0, 0, 0]);
  assert.equal(await User.countDocuments({ _id: 'asha' }), 0);
});

it('own recordings are private, counted, and leave with the account', async () => {
  const { addSound } = await import('../mine.js');
  const up = (who, url, body = MP3) => call(who, 'PUT', url, null, body);
  assert.equal((await up(null, '/api/keep/sounds?name=x&sec=5')).status, 401);
  assert.equal((await up('ravi', '/api/keep/sounds?name=x')).status, 400);
  const png = Buffer.concat([Buffer.from([0x89]), Buffer.from('PNG'), Buffer.alloc(40)]);
  const files = (await readdir(media)).length;
  assert.equal((await up('ravi', '/api/keep/sounds?name=x&sec=5', png)).status, 415);
  assert.equal((await readdir(media)).length, files, 'a refused file is not left behind');
  const one = await up('ravi', '/api/keep/sounds?name=My%20nidra&sec=95');
  assert.deepEqual([one.status, one.body.name, one.body.sec], [201, 'My nidra', 95]);
  assert.equal((await fetch(base + one.body.link)).status, 200);
  assert.equal((await call('ravi', 'GET', '/api/keep/sounds')).body.used, MP3.length);
  assert.deepEqual((await call('asha', 'GET', '/api/keep/sounds')).body.files, []);
  assert.equal((await call('asha', 'DELETE', `/api/keep/sounds/${one.body.id}`)).status, 404);
  await assert.rejects(addSound('ravi', { query: { sec: '5' }, headers: { 'content-length': '100' } }, 5050), { status: 413 });
  assert.equal((await call('ravi', 'DELETE', '/api/me')).status, 204);
  assert.equal((await readdir(media)).length, files);
  assert.equal((await call('ravi', 'PUT', '/api/me')).status, 200);
});
