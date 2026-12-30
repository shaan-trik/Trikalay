// The finished recordings of the dharanas, made outside of this repository.
//   node tools/recordings.mjs mark <folder of mp3s>          writes their marks in server/recorded.json (kept beside those already there)
//   node tools/recordings.mjs send <folder of mp3s> <site>   sends the pieces the site does not have yet. Run it again if it stops
// A file is named practice-minutes-voice.mp3, such as sumiran-20-1.mp3: 1 with the guiding voice, 0 the sound alone.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const PIECE = 3 * 1024 * 1024; // as in server/journeys.js
const LIST = new URL('../server/recorded.json', import.meta.url);
const [what, folder, site] = process.argv.slice(2);
const list = JSON.parse(readFileSync(LIST, 'utf8'));
const piecesOf = (name) => {
  const b = readFileSync(path.join(folder, `${name}.mp3`));
  return { size: b.length, pieces: Array.from({ length: Math.ceil(b.length / PIECE) }, (_, i) => b.subarray(i * PIECE, (i + 1) * PIECE)) };
};
const mark = (b) => createHash('sha256').update(b).digest('hex');

if (what === 'mark') {
  for (const f of readdirSync(folder).filter((x) => /^[a-z]+(-\d+(\.\d+)?)+\.mp3$/.test(x))) {
    const { size, pieces } = piecesOf(f.slice(0, -4));
    list[f.slice(0, -4)] = [size, ...pieces.map(mark)];
  }
  const lines = Object.keys(list).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).map((n) => `  ${JSON.stringify(n)}: ${JSON.stringify(list[n])}`);
  writeFileSync(LIST, `{\n${lines.join(',\n')}\n}\n`);
  console.log(`${lines.length} recordings marked`);
} else if (what === 'send' && site) {
  const todo = Object.keys(list);
  const count = { had: 0, sent: 0, failed: 0 };
  const send = async (name) => {
    const { pieces } = piecesOf(name);
    for (const [i, b] of pieces.entries()) {
      const h = mark(b);
      if (h !== list[name][i + 1]) throw new Error(`${name} is not the file that was marked`);
      const r = await fetch(`${site}/api/journeys/${h}`, { method: 'PUT', body: b, signal: AbortSignal.timeout(90000) }).catch((e) => ({ status: e.name }));
      if (r.status === 404) count.had += 1; // here already
      else if (r.ok) count.sent += 1;
      else {
        count.failed += 1;
        console.log(name, i, r.status);
      }
    }
  };
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (todo.length) await send(todo.shift());
  }));
  console.log(count);
} else console.log('mark <folder> | send <folder> <site>');
