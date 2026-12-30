// Uploaded audio, video and pictures. They live outside the website's folder, so a new
// version of the site never touches them, and they open only through a signed address.
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { createWriteStream, existsSync } from 'node:fs';
import { copyFile, link, mkdir, rename, rm } from 'node:fs/promises';
import { userInfo } from 'node:os';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export const MAX_BYTES = 300 * 1024 * 1024;
const HALF_DAY = 12 * 3600;
const ID = /^[0-9a-f-]{36}\.(mp3|m4a|ogg|wav|mp4|jpg|png|webp)$/;
export const isFile = (id) => typeof id === 'string' && ID.test(id);
export const isPicture = (id) => isFile(id) && /\.(jpg|png|webp)$/.test(id);

export const mediaDir = () => process.env.MEDIA_DIR || path.join(userInfo().homedir, 'trikalay-media');
// The database address is already secret and stays the same between restarts, so links keep working.
const secret = () => createHash('sha256').update(`trikalay-media:${process.env.MEDIA_SECRET || process.env.MONGODB_URI || ''}`).digest();
export const signed = (id, exp) => createHmac('sha256', secret()).update(`${id}:${exp}`).digest('base64url');

// The kind of file is read from its first bytes, never from its name.
export function kindOf(b) {
  const text = (from, to) => b.subarray(from, to).toString('latin1');
  if (text(0, 3) === 'ID3' || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return 'mp3';
  if (text(4, 8) === 'ftyp') return /^M4[AB]/.test(text(8, 11)) ? 'm4a' : 'mp4';
  if (text(0, 4) === 'OggS') return 'ogg';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WAVE') return 'wav';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'webp';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (text(1, 4) === 'PNG') return 'png';
  return null;
}

const refuse = (status, message) => Object.assign(new Error(message), { status, expose: true });

export function sameSign(sig, id, exp) {
  const [want, got] = [Buffer.from(signed(id, exp)), Buffer.from(sig)];
  return want.length === got.length && timingSafeEqual(want, got);
}

export async function saveUpload(stream) {
  await mkdir(mediaDir(), { recursive: true, mode: 0o700 });
  const temp = path.join(mediaDir(), `${randomUUID()}.part`);
  let size = 0;
  let head = Buffer.alloc(0);
  const watch = new Transform({
    transform(chunk, _, done) {
      size += chunk.length;
      if (head.length < 16) head = Buffer.concat([head, chunk.subarray(0, 16)]);
      done(size > MAX_BYTES ? refuse(413, 'This file is larger than 300 MB') : null, chunk);
    },
  });
  try {
    await pipeline(stream, watch, createWriteStream(temp, { mode: 0o600 }));
    const kind = kindOf(head);
    if (!kind) throw refuse(415, 'Use an MP3, M4A, OGG, WAV, MP4, JPG, PNG or WebP file');
    const id = `${randomUUID()}.${kind}`;
    await rename(temp, path.join(mediaDir(), id));
    return { id, size };
  } catch (err) {
    await rm(temp, { force: true });
    throw err;
  }
}
// The same file under a second name, so that either can be deleted without the other. It takes no more room where the disk allows it.
export async function twinOf(id) {
  if (!isFile(id)) throw refuse(400, 'That is not a file from this site');
  const twin = `${randomUUID()}${path.extname(id)}`;
  const [from, to] = [id, twin].map((x) => path.join(mediaDir(), x));
  try {
    await link(from, to).catch(() => copyFile(from, to));
  } catch {
    throw refuse(400, 'A recording in it is not here any more. Choose it again, then post it.');
  }
  return twin;
}
export const removeFile = (id) => (isFile(id) ? rm(path.join(mediaDir(), id), { force: true }) : undefined);

// The same address for half a day, so the browser can keep what it has already loaded.
export const untilWhen = (now = Date.now() / 1000) => (Math.floor(now / HALF_DAY) + 3) * HALF_DAY;
// The kind of file stands as a last part of its own, not as an ending: the hosting answers an address that ends in .png or
// .jpg by itself, with "Not Found", and never asks the site, so such a picture would never show.
export function linkTo(id, now = Date.now() / 1000) {
  if (!isFile(id)) return null;
  const exp = untilWhen(now);
  return `/media/${id.replace('.', '/')}?e=${exp}&s=${signed(id, exp)}`;
}

export async function serveMedia(req, res) {
  const id = req.params.kind ? `${req.params.id}.${req.params.kind}` : req.params.id; // the older address too
  const { e, s } = req.query;
  if (!isFile(id) || typeof e !== 'string' || typeof s !== 'string') return res.sendStatus(404);
  if (!sameSign(s, id, e) || Number(e) < Date.now() / 1000) return res.sendStatus(403);
  if (!existsSync(path.join(mediaDir(), id))) return res.sendStatus(404);
  res.sendFile(id, { root: mediaDir(), dotfiles: 'allow', headers: { 'Cache-Control': 'private, max-age=43200' } }, (err) => {
    if (err && !res.headersSent) res.sendStatus(404);
  });
}
