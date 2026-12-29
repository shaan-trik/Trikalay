// Dharanas that are a world of their own. What is inside them is not part of this public code: it comes from the server, and
// only to someone the practice is open for.
import { ahead } from './ahead.js';
import { get } from './session.js';

const open = new Map();
// A dharana is heard as a finished recording that comes in while it plays, so a weak phone and slow internet are enough.
// The server tells which lengths it has (server/recorded.json). Any other length is mixed ahead of time on the phone.
const SHELF = 'trikalay-recordings';
const MANY = 6; // the last ones heard stay on the phone and need no internet
const shelf = () => (typeof caches === 'undefined' ? Promise.resolve(null) : caches.open(SHELF).catch(() => null));
const nameOf = (id, sec, told, set) => (set?.reps ? [id, set.in, set.out, set.reps, set.rounds, set.rest, +told] : [id, sec / 60, +told]).join('-');
function recorded(world, name, { base, names }) {
  if (!names[name]) return world;
  const key = `/recording/${name}/${names[name]}`; // a new recording has another mark
  const it = {
    __proto__: world,
    recording: base + name,
    async first(_, tell) {
      const kept = await (await shelf())?.match(key).catch(() => null);
      if (kept) it.recording = URL.createObjectURL(await kept.blob());
      tell?.(1);
    },
    // After it was heard, it is kept for the next time.
    async keep() {
      const box = await shelf();
      if (!box || it.recording.startsWith('blob:')) return;
      const r = await fetch(it.recording);
      if (!r.ok) return;
      await box.put(key, r);
      const all = await box.keys();
      await Promise.all(all.slice(0, -MANY).map((x) => box.delete(x)));
    },
  };
  return it;
}
// The whole of one, as this person may have it: { make(id, sec, told, set), told }. `set`: the numbers of a breath, or { naam }.
export function openJourney(item) {
  if (!open.has(item)) {
    const p = get(`/library/${item}/journey`).then(async ({ base, marks, told, recorded: has = { base: '', names: {} } }) => {
      const inside = await import(/* @vite-ignore */ `${base}index.js`);
      const it = await inside.open(base, marks, told);
      const make = (id, sec, voiced, set) => recorded(ahead(it.make(id, sec, voiced, set), sec), nameOf(id, sec, told && voiced, set), has);
      return { ...it, make, told };
    });
    p.catch(() => open.delete(item));
    open.set(item, p);
    setTimeout(() => open.delete(item), 6 * 3600e3); // its address does not last for ever
  }
  return open.get(item);
}

// The minutes, or the numbers of a breath, the voice and the naam someone chose last, for a practice that is not in their day.
const KEY = 'trikalay.journeys.2'; // before this, the sound alone was where everyone began
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
export const lastOf = (id) => read()[id] || {};
export function keepLast(id, { sec, told, fast, naam }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...read(), [id]: { sec, told, fast, naam } }));
  } catch {
    /* it lasts for this sitting */
  }
}
