import { useEffect, useState } from 'react';
import { get, useSession } from './session.js';

// The library as this person may see it, kept until they sign in or out.
const cache = new Map();
const who = (s) => `${s.user?.uid || ''}:${s.me.groups.join()}:${s.me.admin}`;
export const forgetLibrary = () => cache.clear();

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
