// Dharanas that are a world of their own. What is inside them is not part of this public code: it comes from the server, and
// only to someone the practice is open for.
import { get } from './session.js';

const open = new Map();
// The whole of one, as this person may have it: { make(id, sec, told, set), told }. `set`: the numbers of a breath, or { naam }.
export function openJourney(item) {
  if (!open.has(item)) {
    const p = get(`/library/${item}/journey`).then(async ({ base, marks, told }) => {
      const inside = await import(/* @vite-ignore */ `${base}index.js`);
      return { ...(await inside.open(base, marks, told)), told };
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
