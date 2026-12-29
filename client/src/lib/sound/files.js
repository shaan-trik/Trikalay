// The recorded voices and instruments the sounds of the practices are played on. A practice needs twenty or thirty of
// them, and opened up they are large, so only those of the practice at hand and of the next one are kept.
import { decode, fetchOnly } from '../beds.js';

const LINKS = Object.fromEntries(Object.entries(import.meta.glob('../../assets/voices/*.mp3', { eager: true, query: '?url', import: 'default' })).map(([path, link]) => [path.split('/').pop().slice(0, -4), link]));
const kept = new Map(); // name: { got, buffer }

function one(name) {
  if (!kept.has(name)) {
    const it = { buffer: null };
    kept.set(name, it);
    it.got = decode(LINKS[name]).then((buffer) => (it.buffer = buffer));
    it.got.catch(() => kept.get(name) === it && kept.delete(name)); // it may be asked for again
  }
  return kept.get(name).got;
}
export const bringVoices = (names) => Promise.all(names.map(one));
// Only brought to the phone, not opened yet.
export const fetchVoices = (names) => fetchOnly(names.filter((n) => !kept.has(n)).map((n) => LINKS[n]));
export const haveVoices = (names) => names.every((n) => kept.get(n)?.buffer);
export const theseVoices = (names) => Object.fromEntries(names.map((n) => [n, kept.get(n)?.buffer]));
export function keepOnly(names) {
  const stay = new Set(names);
  for (const n of kept.keys()) if (!stay.has(n)) kept.delete(n);
}
