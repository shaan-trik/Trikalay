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
const keyOf = (name, names) => `/recording/${name}/${names[name]}`; // a new recording has another mark
const linkOf = (name, { base, names }) => `${base}${name}?m=${names[name]}`; // so a phone that heard an older one asks for the new one
// The recording that is heard first comes in before anything else, while the card is being read, so Begin is heard at once.
// The picture and all other files wait for it, as they are much larger.
const HEAD = 6000; // on very slow internet they do not wait longer than this
let early = null; // { name, link, el, soon }
export function dropEarly() {
  early?.el?.removeAttribute('src');
  early?.el?.load();
  early = null;
}
function bringEarly(name, { base, names }, from = 0) {
  if (early?.name === name) return early.soon;
  dropEarly();
  const it = { name, link: linkOf(name, { base, names }), el: null, soon: null };
  early = it;
  it.soon = (async () => {
    const kept = await (await shelf())?.match(keyOf(name, names)).catch(() => null);
    if (kept) it.link = URL.createObjectURL(await kept.blob());
    if (early !== it) return;
    it.el = Object.assign(new Audio(), { preload: 'auto', src: it.link });
    if (from) it.el.currentTime = from;
    await new Promise((go) => {
      for (const e of ['canplaythrough', 'error', 'emptied']) it.el.addEventListener(e, go, { once: true });
      setTimeout(go, HEAD);
    });
  })();
  return it.soon;
}
function recorded(world, name, has) {
  const { names } = has;
  if (!names[name]) return world;
  const key = keyOf(name, names);
  const it = {
    __proto__: world,
    recording: linkOf(name, has),
    // `head`: it is the one that is heard first
    async first(from, tell, head) {
      if (head) {
        bringEarly(name, has, from).catch(() => {});
        await Promise.race([early.soon, new Promise((go) => setTimeout(go, 1500))]);
        if (early?.name === name) it.recording = early.link;
      } else {
        const kept = await (await shelf())?.match(key).catch(() => null);
        if (kept) it.recording = URL.createObjectURL(await kept.blob());
      }
      tell?.(1);
    },
    get soon() { return early?.name === name ? early.soon : null; },
    // The player it already came into. It can be taken once.
    player() {
      if (early?.name !== name || !early.el || early.el.error) return null;
      const { el } = early;
      early = null;
      return el;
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
// A counted breath is a finished recording too, for any number of breaths (shared/joined.js). Nothing if the server has none:
// then it is mixed ahead on the phone, as before.
const BREATHS = '/media/breath/';
const known = new Map();
export function breathTrack(name) {
  if (!known.has(name)) {
    known.set(name, fetch(BREATHS + name, { method: 'HEAD' }).then(
      (r) => (r.ok ? recorded({}, name, { base: BREATHS, names: { [name]: r.headers.get('etag')?.replace(/\W/g, '') || '1' } }) : null),
      async () => { // without internet, one that was heard before is still here
        known.delete(name);
        const key = (await (await shelf())?.keys())?.find((k) => new URL(k.url).pathname.startsWith(`/recording/${name}/`));
        return key ? recorded({}, name, { base: BREATHS, names: { [name]: new URL(key.url).pathname.split('/').at(-1) } }) : null;
      },
    ).catch(() => null));
  }
  return known.get(name);
}
// The whole of one, as this person may have it: { make(id, sec, told, set), told }. `set`: the numbers of a breath, or { naam }.
// `want`: { id, sec, told, set, from } of what will be heard first, if that is known.
export function openJourney(item, want) {
  if (!open.has(item)) {
    const reply = get(`/library/${item}/journey`);
    const p = reply.then(async ({ base, marks, told, recorded: has = { base: '', names: {} } }) => {
      // All of its code is asked for at once, not one file after the other.
      for (const f of Object.keys(marks)) if (f.endsWith('.js')) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: base + f }));
      const inside = await import(/* @vite-ignore */ `${base}index.js`);
      const it = await inside.open(base, marks, told);
      const make = (id, sec, voiced, set) => recorded(ahead(it.make(id, sec, voiced, set), sec), nameOf(id, sec, told && voiced, set), has);
      return { ...it, make, told };
    });
    p.catch(() => open.delete(item));
    p.reply = reply;
    open.set(item, p);
    setTimeout(() => open.delete(item), 6 * 3600e3); // its address does not last for ever
  }
  const p = open.get(item);
  if (want) {
    p.reply.then(({ told, recorded: has }) => {
      const name = nameOf(want.id, want.sec, told && want.told, want.set);
      if (has?.names[name]) return bringEarly(name, has, want.from);
      return null;
    }).catch(() => {});
  }
  return p;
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
