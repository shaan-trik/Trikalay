// What is inside the dharanas that are a world of their own: their sounds, the voice, the figures and the score. They are kept
// for some people only and this repository is open to all, so the files stay on the server, beside the uploads. Here is only
// a mark for each, the SHA-256 of what it holds. A file is taken in, and given out, only if it is exactly the one marked here.
import { createHash, randomUUID } from 'node:crypto';
import { createWriteStream, readFileSync } from 'node:fs';
import { mkdir, readdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { mediaDir, signed, sameSign, untilWhen } from './media.js';

export const FILES = JSON.parse(readFileSync(new URL('./journeys.json', import.meta.url), 'utf8'));
const MAX = 4 * 1024 * 1024;
// What came later has a folder of its own. The three of the morning are not in one.
const PACKS = { 'bodies/': ['shuddhi', 'nyas'], 'naag/': ['naag'], 'naam/': ['sumiran'] };
const packOf = (id) => Object.keys(PACKS).find((p) => PACKS[p].includes(id)) || '';
const inPack = (pack) => Object.keys(FILES).filter((f) => (Object.keys(PACKS).find((p) => f.startsWith(p)) || '') === pack);
const TOLD = /^(bodies\/|naag\/|naam\/)?(v\/|voice\.json$)/; // the guiding voice has a lock of its own
const folder = () => path.join(mediaDir(), 'journeys');

const whole = new Set(); // once all of a folder is here nothing more is taken in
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
  if (!(await missing()).includes(hash)) return res.sendStatus(404);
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
  if (!left) await onWhole();
  return res.json({ left });
};

// An address for the whole folder, good for a day or more. `told`: with the voice.
export function journeyBase(told, id) {
  const exp = untilWhen();
  const scope = told ? 'told' : 'sound';
  return `/media/journey/${exp}/${signed(`journey:${scope}`, exp)}/${scope}/${packOf(id)}`;
}
export const journeyMarks = (told, id) => Object.fromEntries(inPack(packOf(id)).filter((f) => told || !TOLD.test(f)).map((f) => [f.slice(packOf(id).length), FILES[f].slice(0, 16)]));
export const coverOfJourney = (id) => (FILES[`${packOf(id)}covers/${id}.webp`] ? `${journeyBase(false, id)}covers/${id}.webp` : null);

export async function serveJourney(req, res) {
  const { exp, sig, scope } = req.params;
  const file = req.params.file.join('/');
  if (!Object.hasOwn(FILES, file)) return res.sendStatus(404);
  if (!sameSign(sig, `journey:${scope}`, exp) || Number(exp) < Date.now() / 1000 || (TOLD.test(file) && scope !== 'told')) return res.sendStatus(403);
  res.type(path.extname(file));
  return res.sendFile(FILES[file], { root: folder(), dotfiles: 'allow', headers: { 'Cache-Control': 'private, max-age=43200' } }, (err) => {
    if (err && !res.headersSent) res.sendStatus(404);
  });
}
