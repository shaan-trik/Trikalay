// The files of the dharanas that are a world of their own: what is taken in, and who gets it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../app.js';
import { FILES, coverOfJourney, journeyBase, journeyMarks, missing } from '../journeys.js';
import { cardOf, cleanItem, shutCardOf } from '../library.js';
import { JOURNEY_ITEMS } from '../starter.js';
import { JOURNEYS } from '../../shared/journeys.js';

let server, base, media, dist;
const real = { ...FILES };
const sha = (b) => createHash('sha256').update(b).digest('hex');
const HELD = { 'index.js': Buffer.from('export const a = 1;'), 'a/one.mp3': Buffer.from('ID3 one'), 'v/word.mp3': Buffer.from('ID3 word'), 'voice.json': Buffer.from('{}') };
const BODY = { 'bodies/index.js': Buffer.from('export const b = 2;'), 'bodies/s/ka.mp3': Buffer.from('ID3 ka'), 'bodies/v/word.mp3': Buffer.from('ID3 other') };
before(async () => {
  media = await mkdtemp(path.join(tmpdir(), 'trikalay-'));
  dist = await mkdtemp(path.join(tmpdir(), 'trikalay-'));
  await writeFile(path.join(dist, 'index.html'), '<title>Trikalay</title>');
  process.env.MEDIA_DIR = media;
  for (const k of Object.keys(FILES)) delete FILES[k];
  for (const [k, b] of Object.entries(HELD)) FILES[k] = sha(b);
  server = createApp({ dist }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
after(async () => {
  server.close();
  Object.keys(FILES).forEach((k) => delete FILES[k]);
  Object.assign(FILES, real);
  await Promise.all([rm(media, { recursive: true }), rm(dist, { recursive: true })]);
});
const put = (hash, body) => fetch(`${base}/api/journeys/${hash}`, { method: 'PUT', body });

test('only the marked files are taken in, whole and unchanged, and none after that', async () => {
  assert.equal((await put(sha('else'), 'else')).status, 404, 'a file that is not marked');
  assert.equal((await put(FILES['index.js'], 'something else')).status, 422, 'other content under a known mark');
  assert.equal((await missing()).length, 4, 'nothing of it was kept');
  const got = [];
  for (const [k, b] of Object.entries(HELD)) {
    const r = await put(FILES[k], b);
    assert.equal(r.status, 200, k);
    got.push((await r.json()).left);
  }
  assert.deepEqual(got, [3, 2, 1, 0]);
  assert.equal((await put(FILES['index.js'], HELD['index.js'])).status, 404, 'closed once all are here');
});
test('they open only with a signed address, and the voice only with its own', async () => {
  const read = async (b, f) => (await fetch(base + b + f)).status;
  const [sound, told] = [journeyBase(false), journeyBase(true)];
  const r = await fetch(`${base}${sound}index.js`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /javascript/);
  assert.equal(await r.text(), 'export const a = 1;');
  assert.equal(await read(sound, 'a/one.mp3'), 200);
  for (const f of ['v/word.mp3', 'voice.json']) {
    assert.equal(await read(sound, f), 403, f);
    assert.equal(await read(sound.replace('/sound/', '/told/'), f), 403, 'the address of the sound does not open the voice');
    assert.equal(await read(told, f), 200);
  }
  assert.equal(await read(told, 'a/two.mp3'), 404);
  assert.equal(await read(told, '..%2f..%2findex.js'), 404);
  assert.equal(await read(sound.replace(/journey\/\d+/, 'journey/99999999999'), 'index.js'), 403, 'its last day is signed too');
  assert.deepEqual(Object.keys(journeyMarks(false)), ['index.js', 'a/one.mp3']);
  assert.equal(coverOfJourney('poojan'), null);
});
test('new ones on their way leave those that are here open, and have a folder and a voice lock of their own', async () => {
  for (const [k, b] of Object.entries(BODY)) FILES[k] = sha(b);
  assert.equal((await missing('poojan')).length, 0);
  assert.equal((await missing('nyas')).length, 3);
  assert.equal((await missing()).length, 3);
  for (const [k, b] of Object.entries(BODY)) assert.equal((await put(FILES[k], b)).status, 200, k);
  assert.equal((await missing('nyas')).length, 0);
  const read = async (b, f) => (await fetch(base + b + f)).status;
  assert.equal(await read(journeyBase(false, 'nyas'), 'index.js'), 200);
  assert.equal(await read(journeyBase(false, 'nyas'), 's/ka.mp3'), 200, 'the aksharas are chanted without the voice too');
  assert.equal(await read(journeyBase(false, 'nyas'), 'v/word.mp3'), 403);
  assert.equal(await read(journeyBase(true, 'nyas'), 'v/word.mp3'), 200);
  assert.deepEqual(Object.keys(journeyMarks(false, 'nyas')), ['index.js', 's/ka.mp3']);
  assert.deepEqual(Object.keys(journeyMarks(false, 'poojan')), ['index.js', 'a/one.mp3']);
});
test('all are well made, for Samayans, and a locked card tells only their names', () => {
  assert.deepEqual(JOURNEY_ITEMS.map((x) => x.body.journey), Object.keys(JOURNEYS));
  for (const x of JOURNEY_ITEMS) {
    const item = { _id: 'x', ...cleanItem({ ...x, groups: ['sturn'], live: true }) };
    assert.equal(cardOf(item).minutes, JOURNEYS[x.body.journey].usual);
    assert.equal(cardOf(item).voiced, true);
    assert.deepEqual(Object.keys(shutCardOf(item)), ['id', 'area', 'type', 'title', 'topic', 'series', 'kind']);
  }
  const body = (b) => () => cleanItem({ area: 'yog', type: 'practice', title: 'T', body: { kind: 'dhyan', ...b } });
  assert.throws(body({ journey: 'else', sec: 600 }));
  assert.throws(body({ journey: 'poojan', sec: 60 }));
  assert.equal(body({ journey: 'poojan', sec: 600, voiced: true })().body.voiced, true);
});
test('the real list has a mark for everything they need', async () => {
  const files = JSON.parse(await readFile(new URL('../journeys.json', import.meta.url), 'utf8'));
  for (const f of ['index.js', 'voice.json', 'guru.json', 'bodies/index.js', 'bodies/voice.json', 'bodies/chants.json', 'bodies/body.json', ...Object.keys(JOURNEYS).map((id) => `${['shuddhi', 'nyas'].includes(id) ? 'bodies/' : ''}covers/${id}.webp`)]) assert.match(files[f] || '', /^[0-9a-f]{64}$/, f);
});
