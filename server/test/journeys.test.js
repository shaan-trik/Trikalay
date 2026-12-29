// The files of the dharanas that are a world of their own: what is taken in, and who gets it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../app.js';
import { FILES, RECORDED, coverOfJourney, journeyBase, journeyMarks, missing, recordingBase, recordingsOf } from '../journeys.js';
import { SAMAYAN, cardFor, cardOf, cleanItem, pageOf, shutCardOf } from '../library.js';
import { JOURNEY_ITEMS, LATER, NAAG, NAAM, STARTER } from '../starter.js';
import { JOURNEYS } from '../../shared/journeys.js';
import { FRAME, readTrack } from '../../shared/joined.js';

const PIECE = 3 * 1024 * 1024;
let server, base, media, dist;
const real = { ...FILES };
Object.keys(RECORDED).forEach((k) => delete RECORDED[k]); // the real recordings are not here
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
test('a finished recording comes in pieces, plays from any byte, and keeps the voice locked', async () => {
  const sound = Buffer.alloc(PIECE + 1000, 'ab1');
  const told = Buffer.from('ID3 with the voice');
  const parts = [sound.subarray(0, PIECE), sound.subarray(PIECE)];
  Object.assign(RECORDED, { 'poojan-13-0': [sound.length, ...parts.map(sha)], 'poojan-13-1': [told.length, sha(told)] });
  const at = (name, b, headers = {}) => fetch(`${base}${b}${name}`, { headers });
  assert.equal((await missing()).length, 0, 'the practice stays open while its recordings are on their way');
  assert.equal((await (await put(sha(parts[1]), parts[1])).json()).left, 2);
  assert.deepEqual(await recordingsOf('poojan', true), {}, 'not before every piece is here');
  assert.equal((await at('poojan-13-0', recordingBase(false))).status, 404);
  assert.equal((await put(sha(parts[0]), parts[0])).status, 200);
  assert.equal((await (await put(sha(told), told)).json()).left, 0);
  assert.equal((await put(sha(told), told)).status, 404, 'closed again');
  assert.deepEqual(Object.keys(await recordingsOf('poojan', false)), ['poojan-13-0']);
  assert.deepEqual(Object.keys(await recordingsOf('poojan', true)).sort(), ['poojan-13-0', 'poojan-13-1']);
  assert.deepEqual(await recordingsOf('nyas', true), {});
  const all = await at('poojan-13-0', recordingBase(false));
  assert.equal(all.headers.get('content-type'), 'audio/mpeg');
  assert.ok(Buffer.from(await all.arrayBuffer()).equals(sound));
  for (const [from, to] of [[PIECE - 5, PIECE + 5], [PIECE, PIECE + 999], [0, 1], [7, 7]]) {
    const r = await at('poojan-13-0', recordingBase(false), { range: `bytes=${from}-${to}` });
    assert.equal(r.status, 206);
    assert.equal(r.headers.get('content-range'), `bytes ${from}-${to}/${sound.length}`);
    assert.ok(Buffer.from(await r.arrayBuffer()).equals(sound.subarray(from, to + 1)), `${from} to ${to}`);
  }
  assert.equal((await at('poojan-13-0', recordingBase(false), { range: 'bytes=99999999-' })).status, 416);
  assert.equal((await at('poojan-13-1', recordingBase(false))).status, 403);
  assert.equal((await at('poojan-13-0', journeyBase(false).replace('/journey/', '/recording/').replace(/@[0-9a-f]{12}\//, ''))).status, 403, 'the address of a cover does not open it');
  assert.equal((await at('poojan-13-1', recordingBase(false).replace('/sound/', '/told/'))).status, 403);
  assert.equal((await at('poojan-13-1', recordingBase(true))).status, 200);
  assert.equal((await at('constructor', recordingBase(true))).status, 404);
  Object.keys(RECORDED).forEach((k) => delete RECORDED[k]);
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
  assert.match(journeyBase(false, 'nyas'), /\/@[0-9a-f]{12}\/bodies\/$/, 'the address holds the marks of its pack, so a new pack is never taken from an old memory');
  assert.notEqual(journeyBase(false, 'nyas').split('@')[1], journeyBase(false, 'naag').split('@')[1]);
  assert.equal(await read(journeyBase(false, 'nyas'), 's/ka.mp3'), 200, 'the aksharas are chanted without the voice too');
  assert.equal(await read(journeyBase(false, 'nyas'), 'v/word.mp3'), 403);
  assert.equal(await read(journeyBase(true, 'nyas'), 'v/word.mp3'), 200);
  assert.deepEqual(Object.keys(journeyMarks(false, 'nyas')), ['index.js', 's/ka.mp3']);
  assert.deepEqual(Object.keys(journeyMarks(false, 'poojan')), ['index.js', 'a/one.mp3']);
});
test('a breath recording is put together from its stretches, from any byte on', async () => {
  const L = { 'nadi-4': 20100, 'nadirest-30': 1300, 'nadiend-0': 600 }; // frames
  const file = Object.fromEntries(Object.entries(L).map(([k, n], j) => [k, Buffer.from(Uint8Array.from({ length: n * FRAME }, (_, i) => (i * 7 + (i >> 9) + j * 50) % 251))]));
  const row = readTrack('nadi-4-30-22.6');
  const want = Buffer.concat(row.map((x) => file[x.file].subarray(x.from * FRAME, (x.from + x.frames) * FRAME)));
  const ask = (range, name = 'nadi-4-30-22.6') => fetch(`${base}/media/breath/${name}`, { headers: range ? { range } : {} });
  assert.equal((await ask()).status, 404);
  for (const [k, b] of Object.entries(file)) {
    const cut = Array.from({ length: Math.ceil(b.length / PIECE) }, (_, i) => b.subarray(i * PIECE, (i + 1) * PIECE));
    RECORDED[k] = [b.length, ...cut.map(sha)];
    for (const c of cut) assert.equal((await put(sha(c), c)).status, 200);
  }
  assert.ok(Buffer.from(await (await ask()).arrayBuffer()).equals(want));
  let at = 0;
  for (const x of row) {
    at += x.frames * FRAME;
    const from = Math.min(at - 700, want.length - 1500);
    const r = await ask(`bytes=${from}-${from + 1400}`);
    assert.equal(r.status, 206);
    assert.ok(Buffer.from(await r.arrayBuffer()).equals(want.subarray(from, from + 1401)), `over the join at ${at}`);
  }
  assert.equal((await ask(null, 'nadi-5-0-4')).status, 404);
  Object.keys(RECORDED).forEach((k) => delete RECORDED[k]);
});
test('all are well made, for Samayans, and a locked card tells only their names', () => {
  assert.deepEqual(JOURNEY_ITEMS.map((x) => x.body.journey), Object.keys(JOURNEYS).filter((id) => id !== 'sumiran'));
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
test('Naag Swas has a folder and a voice lock of its own, and nothing else waits for it', async () => {
  const files = { 'naag/index.js': Buffer.from('export const n = 3;'), 'naag/v/one.mp3': Buffer.from('ID3 naag') };
  for (const [k, b] of Object.entries(files)) FILES[k] = sha(b);
  assert.deepEqual([(await missing('naag')).length, (await missing('poojan')).length, (await missing('nyas')).length], [2, 0, 0]);
  for (const [k, b] of Object.entries(files)) assert.equal((await put(FILES[k], b)).status, 200, k);
  const read = async (b, f) => (await fetch(base + b + f)).status;
  assert.deepEqual([await read(journeyBase(false, 'naag'), 'index.js'), await read(journeyBase(false, 'naag'), 'v/one.mp3'), await read(journeyBase(true, 'naag'), 'v/one.mp3')], [200, 403, 200]);
  assert.deepEqual(Object.keys(journeyMarks(false, 'naag')), ['index.js']);
  assert.deepEqual(Object.keys(journeyMarks(false, 'poojan')), ['index.js', 'a/one.mp3']);
});
test('a breath with a world of its own keeps its numbers', () => {
  const was = LATER.find((x) => x.title === 'Naag Swas');
  const now = { ...was, summary: NAAG.summary, body: { ...was.body, ...NAAG.body, how: NAAG.how } };
  const card = cardOf({ _id: 'x', ...cleanItem(now) });
  assert.deepEqual([card.world, card.voiced, card.minutes, card.fast], ['naag', true, 8, NAAG.body.fast]);
  assert.throws(() => cleanItem({ ...now, body: { ...now.body, world: 'else' } }));
  assert.throws(() => cleanItem({ ...now, body: { ...now.body, fast: { ...now.body.fast, way: 'bhastrika' } } }));
  const inside = (p) => cleanItem({ area: 'yog', type: 'sequence', title: 'S', body: { blocks: [{ steps: [{ kind: 'pranayam', name: 'N', ...p }] }] } }).body.blocks[0].steps[0];
  const from = '0b41827c-b5ad-4d04-abd6-39d7fb29e657';
  assert.equal(inside({ from, world: 'naag', told: true, fast: { ...NAAG.body.fast, rounds: 9 } }).fast.rounds, 3, 'not longer than the voice');
  assert.equal(inside({ from, world: 'naag', told: false, fast: { ...NAAG.body.fast, rounds: 9 } }).fast.rounds, 9);
  assert.throws(() => inside({ world: 'naag', fast: NAAG.body.fast }));
});
test('Naam Sumiran is open to all, with the voice for Samayans, or for admins alone', () => {
  const was = [...STARTER, ...LATER].find((x) => x.title === 'Naam Sumiran');
  const item = { _id: 'x', ...cleanItem({ ...was, summary: NAAM.summary, body: { kind: 'dhyan', care: '', how: NAAM.how, ...NAAM.body } }) };
  assert.deepEqual([item.groups, cardOf(item).minutes, cardOf(item).naam, item.body.fig], [[], 20, 'शिव', undefined]);
  const voiced = (person) => [cardFor(item, person).voiced, pageOf(item, person).voiced];
  assert.deepEqual([null, { groups: [] }, { groups: [SAMAYAN] }, { groups: [], admin: true }].map(voiced), [[false, false], [false, false], [true, true], [true, true]]);
  const shut = { ...item, body: { ...item.body, voiced: undefined } };
  assert.deepEqual([{ groups: [SAMAYAN] }, { groups: [], admin: true }].map((p) => cardFor(shut, p).voiced), [false, true]);
  FILES['naam/voice.json'] = FILES['naam/v/guide.mp3'] = FILES['naam/index.js'] = sha('n');
  assert.deepEqual(Object.keys(journeyMarks(false, 'sumiran')), ['index.js']);
  assert.throws(() => cleanItem({ area: 'yog', type: 'practice', title: 'T', body: { kind: 'dhyan', journey: 'sumiran', sec: 60 } }));
});
test('the real list has a mark for everything they need', async () => {
  const files = JSON.parse(await readFile(new URL('../journeys.json', import.meta.url), 'utf8'));
  for (const f of ['index.js', 'voice.json', 'sit.json', 'guru-shape.json', 'guru-key.webp', 'devi-shape.json', 'devi-key.webp', 'still/guru.jpg', 'bodies/index.js', 'bodies/voice.json', 'bodies/chants.json', 'bodies/body.json', 'naag/index.js', 'naag/voice.json', 'naag/body.json', 'naag/covers/naag.webp', 'naam/index.js', 'naam/voice.json', 'naam/body.webp', 'naam/f/naam.woff2', ...Object.keys(JOURNEYS).map((id) => `${{ shuddhi: 'bodies/', nyas: 'bodies/', sumiran: 'naam/' }[id] || ''}covers/${id}.webp`)]) assert.match(files[f] || '', /^[0-9a-f]{64}$/, f);
});
