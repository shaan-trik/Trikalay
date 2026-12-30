import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../app.js';

let server, base, dist;

before(async () => {
  dist = await mkdtemp(path.join(tmpdir(), 'trikalay-'));
  await mkdir(path.join(dist, 'assets'));
  await writeFile(path.join(dist, 'index.html'), '<title>Trikalay</title>');
  await writeFile(path.join(dist, 'assets', 'app-1.js'), '1');
  server = createApp({ dist }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
after(async () => {
  server.close();
  await rm(dist, { recursive: true });
});

test('health answers without a database', async () => {
  const r = await fetch(`${base}/api/health`);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, db: 'not configured' });
});

test('app pages open on a direct visit and are never stale', async () => {
  for (const p of ['/', '/gyan/follow', '/you']) {
    const r = await fetch(base + p);
    assert.equal(r.status, 200, p);
    assert.match(await r.text(), /Trikalay/);
    assert.equal(r.headers.get('cache-control'), 'no-cache');
  }
});

test('unknown API addresses give JSON, not the app page', async () => {
  const r = await fetch(`${base}/api/nope`);
  assert.equal(r.status, 404);
  assert.deepEqual(await r.json(), { error: 'Not found' });
});

test('built files are kept, missing ones are a real 404', async () => {
  const ok = await fetch(`${base}/assets/app-1.js`);
  assert.match(ok.headers.get('cache-control'), /immutable/);
  assert.equal((await fetch(`${base}/assets/gone.js`)).status, 404);
});

test('broken JSON is a 400 and leaks nothing', async () => {
  const r = await fetch(`${base}/api/health`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  });
  assert.equal(r.status, 400);
  assert.deepEqual(await r.json(), { error: 'Bad request' });
});

test('other addresses lead to the same page on trikalay.com', async () => {
  const ask = (host) =>
    fetch(`${base}/yog/follow?a=1`, { redirect: 'manual', headers: { 'X-Forwarded-Host': host } });
  for (const host of ['www.trikalay.com', 'trikalay.shaantrik.com']) {
    const r = await ask(host);
    assert.equal(r.status, 301, host);
    assert.equal(r.headers.get('location'), 'https://trikalay.com/yog/follow?a=1');
  }
  assert.equal((await ask('trikalay.com')).status, 200);
});

test('an uploaded picture has an address that does not end in .png or .jpg, and it opens', async () => {
  const media = await mkdtemp(path.join(tmpdir(), 'trikalay-media-'));
  const was = process.env.MEDIA_DIR;
  process.env.MEDIA_DIR = media;
  try {
    const { linkTo } = await import('../media.js');
    const id = '0a1a83fb-8411-4ca1-aed7-86b93fe398d1.png';
    await writeFile(path.join(media, id), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const link = linkTo(id);
    assert.match(link, /^\/media\/0a1a83fb-8411-4ca1-aed7-86b93fe398d1\/png\?e=\d+&s=/, 'the hosting answers .png and .jpg itself');
    const r = await fetch(base + link);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /image\/png/);
    assert.equal((await fetch(base + link.replace('/png?', '.png?'))).status, 200, 'the older address still works where it reaches the site');
    assert.equal((await fetch(base + link.replace(/s=[^&]+/, 's=x'))).status, 403);
  } finally {
    if (was === undefined) delete process.env.MEDIA_DIR;
    else process.env.MEDIA_DIR = was;
    await rm(media, { recursive: true });
  }
});
