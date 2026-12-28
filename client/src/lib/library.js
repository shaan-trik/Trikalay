import { useEffect, useState } from 'react';
import { get, useSession } from './session.js';

// The library as this person may see it, kept until they sign in or out.
const cache = new Map();
const who = (s) => `${s.user?.uid || ''}:${s.me.groups.join()}:${s.me.admin}`;
const watching = new Set();
const redraw = () => watching.forEach((f) => f());
const LISTS = /^\/library(\?|$)/;
const lists = () => [...cache].filter(([k]) => LISTS.test(k.slice(k.lastIndexOf(' ') + 1)));
// A change an admin makes shows at once in every list.
export function changeLibrary(fn) {
  lists().forEach(([, entry]) => entry.data && (entry.data = fn(entry.data)));
  redraw();
}
// Everything is asked for again. The lists stay on the screen until the new ones are here.
export async function renewLibrary() {
  const kept = lists();
  const keep = new Set(kept.map(([k]) => k));
  [...cache.keys()].forEach((k) => keep.has(k) || cache.delete(k));
  await Promise.all(kept.map(async ([k, entry]) => {
    try {
      entry.data = await get(k.slice(k.lastIndexOf(' ') + 1));
    } catch {
      cache.delete(k);
    }
  }));
  redraw();
}

function load(path, key) {
  const k = `${key} ${path}`;
  if (!cache.has(k)) {
    const entry = { at: Date.now() };
    entry.promise = get(path).then(
      (data) => (entry.data = data),
      (err) => {
        cache.delete(k);
        throw err;
      },
    );
    entry.promise.catch(() => {}); // whoever waits for it is told; nobody waiting is fine too
    cache.set(k, entry);
  }
  return cache.get(k);
}
export function useGet(path) {
  const s = useSession();
  const waiting = s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem);
  const key = who(s);
  const [, again] = useState(0);
  const [err, setErr] = useState(null);
  useEffect(() => {
    const f = () => again((n) => n + 1);
    watching.add(f);
    return () => watching.delete(f);
  }, []);
  const entry = !waiting && path && !err ? load(path, key) : null;
  const data = entry?.data; // what this drawing shows; it can arrive before the effect below runs
  useEffect(() => setErr(null), [path, key]);
  useEffect(() => {
    if (!entry || data) return undefined;
    let on = true;
    entry.promise.then(() => on && again((n) => n + 1), (e) => on && setErr(e));
    return () => (on = false);
  }, [entry]);
  return { data, error: err, retry: () => setErr(null) };
}
export const useLibrary = () => useGet('/library');
export const useItem = (id) => useGet(id && `/library/${id}`);
