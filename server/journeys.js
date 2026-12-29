// What is inside the dharanas that are a world of their own: their sounds, the voice, the figures and the score. They are kept
// for some people only and this repository is open to all, so the files stay on the server, beside the uploads. Here is only
// a mark for each, the SHA-256 of what it holds. A file is taken in, and given out, only if it is exactly the one marked here.
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream, readFileSync } from 'node:fs';
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { FRAME, framesOf, readTrack } from '../shared/joined.js';
import { mediaDir, signed, sameSign, untilWhen } from './media.js';

export const FILES = JSON.parse(readFileSync(new URL('./journeys.json', import.meta.url), 'utf8'));
// The finished recordings of them, `practice-minutes-voice`, each in pieces that are taken in like any other file. A phone that
// is weak cannot mix a practice while it is heard, so it is mixed here once and only played there.
export const RECORDED = JSON.parse(readFileSync(new URL('./recorded.json', import.meta.url), 'utf8')); // name: [size, ...marks]
const MAX = 4 * 1024 * 1024;
// What came later has a folder of its own. The three of the morning are not in one.
const PACKS = { 'bodies/': ['shuddhi', 'nyas'], 'naag/': ['naag'], 'naam/': ['sumiran'] };
const packOf = (id) => Object.keys(PACKS).find((p) => PACKS[p].includes(id)) || '';
const inPack = (pack) => Object.keys(FILES).filter((f) => (Object.keys(PACKS).find((p) => f.startsWith(p)) || '') === pack);
const TOLD = /^(bodies\/|naag\/|naam\/)?(v\/|voice\.json$)/; // the guiding voice has a lock of its own
const folder = () => path.join(mediaDir(), 'journeys');

const whole = new Set(); // once all of a folder is here nothing more is taken in
const heard = new Set(); // recordings of which every piece is here
async function pending() {
  const names = Object.keys(RECORDED).filter((n) => !heard.has(n));
  if (!names.length) return [];
  const here = new Set(await readdir(folder()).catch(() => []));
  return names.flatMap((n) => {
    const left = RECORDED[n].slice(1).filter((h) => !here.has(h));
    if (!left.length) heard.add(n);
    return left;
  });
}
// The recordings of one practice that can be played now. Those with the voice are told only to someone who may hear it.
export async function recordingsOf(id, told) {
  await pending();
  return Object.fromEntries([...heard].filter((n) => n.startsWith(`${id}-`) && (told || !n.endsWith('-1'))).map((n) => [n, RECORDED[n][1].slice(0, 16)]));
}
// What is still to come, for one of them or for all. New ones on their way never close those that are here.
export async function missing(id) {
  const packs = (id ? [packOf(id)] : ['', ...Object.keys(PACKS)]).filter((p) => !whole.has(p));
  if (!packs.length) return [];
  const here = new Set(await readdir(folder()).catch(() => []));
  const out = packs.flatMap((p) => {
    const left = inPack(p).map((f) => FILES[f]).filter((h) => !here.has(h));
    if (!left.length && inPack(p).length) whole.add(p);
    return left;
  });
  return [...new Set(out)];
}

export const journeyRoutes = (onWhole) => async (req, res) => {
  const { hash } = req.params;
  const size = Number(req.get('content-length'));
  if (!(await missing()).includes(hash) && !(await pending()).includes(hash)) return res.sendStatus(404);
  if (!(size > 0 && size <= MAX)) return res.sendStatus(413);
  await mkdir(folder(), { recursive: true, mode: 0o700 });
  const temp = path.join(folder(), `${randomUUID()}.part`);
  const sum = createHash('sha256');
  let got = 0;
  try {
    await pipeline(req, new Transform({
      transform(chunk, _, done) {
        got += chunk.length;
        sum.update(chunk);
        done(got > MAX ? new Error('too large') : null, chunk);
      },
    }), createWriteStream(temp, { mode: 0o600 }));
    if (sum.digest('hex') !== hash) return res.sendStatus(422);
    await rename(temp, path.join(folder(), hash));
  } finally {
    await rm(temp, { force: true });
  }
  const left = (await missing()).length;
  if (!left && Object.values(FILES).includes(hash)) await onWhole();
  return res.json({ left: left + (await pending()).length });
};

// An address for the whole folder, good for a day or more. `told`: with the voice.
// The address holds the marks of the pack too, so a phone that kept an older one asks for the new one as soon as it changes.
const versions = new Map();
const versionOf = (pack) => {
  if (!versions.has(pack)) versions.set(pack, createHash('sha256').update(inPack(pack).map((f) => `${f}:${FILES[f]}`).join('\n')).digest('hex').slice(0, 12));
  return versions.get(pack);
};
export function journeyBase(told, id) {
  const exp = untilWhen();
  const scope = told ? 'told' : 'sound';
  return `/media/journey/${exp}/${signed(`journey:${scope}`, exp)}/${scope}/@${versionOf(packOf(id))}/${packOf(id)}`;
}
// Signed on its own: the address of a cover is seen by everyone, and must not open a recording.
export function recordingBase(told) {
  const exp = untilWhen();
  const scope = told ? 'told' : 'sound';
  return `/media/recording/${exp}/${signed(`recording:${scope}`, exp)}/${scope}/`;
}
export const journeyMarks = (told, id) => Object.fromEntries(inPack(packOf(id)).filter((f) => told || !TOLD.test(f)).map((f) => [f.slice(packOf(id).length), FILES[f].slice(0, 16)]));
// `#small` tells that a small copy of it lies beside it, for the places where it is shown small.
export function coverOfJourney(id) {
  const has = (f) => FILES[`${packOf(id)}covers/${id}${f}.webp`];
  return has('') ? `${journeyBase(false, id)}covers/${id}.webp${has('-small') ? '#small' : ''}` : null;
}

export async function serveJourney(req, res) {
  const { exp, sig, scope } = req.params;
  const file = req.params.file.join('/').replace(/^@[0-9a-f]{12}\//, ''); // the marks are only for the browser's memory
  if (!Object.hasOwn(FILES, file)) return res.sendStatus(404);
  if (!sameSign(sig, `journey:${scope}`, exp) || Number(exp) < Date.now() / 1000 || (TOLD.test(file) && scope !== 'told')) return res.sendStatus(403);
  res.type(path.extname(file));
  return res.sendFile(FILES[file], { root: folder(), dotfiles: 'allow', headers: { 'Cache-Control': 'private, max-age=43200' } }, (err) => {
    if (err && !res.headersSent) res.sendStatus(404);
  });
}

// One recording, put together from its pieces, from any byte on: a player asks for the part it needs.
const PIECE = 3 * 1024 * 1024; // every piece but the last is this long
export async function serveRecording(req, res) {
  const { exp, sig, scope, name } = req.params;
  if (!Object.hasOwn(RECORDED, name)) return res.sendStatus(404);
  if (!sameSign(sig, `recording:${scope}`, exp) || Number(exp) < Date.now() / 1000 || (name.endsWith('-1') && scope !== 'told')) return res.sendStatus(403);
  await pending();
  if (!heard.has(name)) return res.sendStatus(404);
  const [size, ...pieces] = RECORDED[name];
  return give(req, res, size, pieces[0].slice(0, 32), [{ pieces, start: 0, size }]);
}
// The recording of a counted breath, for any number of breaths, put together from its stretches (shared/joined.js).
// These practices are open to everyone, so it needs no signed address.
export async function serveBreath(req, res) {
  const row = readTrack(req.params.name);
  if (!row || row.some((x) => !Object.hasOwn(RECORDED, x.file))) return res.sendStatus(404);
  await pending();
  if (row.some((x) => !heard.has(x.file))) return res.sendStatus(404);
  const parts = row.map((x) => ({ pieces: RECORDED[x.file].slice(1), start: x.from * FRAME, size: x.frames * FRAME }));
  if (parts.some((p, i) => p.start + p.size > RECORDED[row[i].file][0])) return res.sendStatus(404);
  const mark = createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);
  return give(req, res, framesOf(row) * FRAME, mark, parts);
}
// `parts`: what lies one after another in it, each `size` bytes of a file from byte `start` on.
function give(req, res, size, mark, parts) {
  res.set({ 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=43200', ETag: `"${mark}"` });
  let [from, to] = [0, size - 1];
  const asked = req.range(size);
  if (asked === -1) return res.set('Content-Range', `bytes */${size}`).sendStatus(416);
  if (Array.isArray(asked) && asked.type === 'bytes' && asked.length === 1) {
    [{ start: from, end: to }] = asked;
    res.status(206).set('Content-Range', `bytes ${from}-${to}/${size}`);
  }
  res.set('Content-Length', String(to - from + 1));
  if (req.method === 'HEAD') return res.end();
  async function* bytes() {
    let at = 0; // where this part lies in the whole
    for (const p of parts) {
      const a = p.start + Math.max(0, from - at);
      const z = p.start + Math.min(p.size - 1, to - at);
      for (let i = Math.floor(a / PIECE); a <= z && i * PIECE <= z; i++) {
        yield* createReadStream(path.join(folder(), p.pieces[i]), { start: Math.max(0, a - i * PIECE), end: Math.min(PIECE - 1, z - i * PIECE) });
      }
      at += p.size;
      if (at > to) return;
    }
  }
  return pipeline(bytes, res).catch(() => res.destroy()); // a player often lets go in the middle
}
