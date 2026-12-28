// Admin mode: while it is on, Browse can be changed right where it is seen. It is remembered on this device.
import { useSyncExternalStore } from 'react';
import { changeLibrary, renewLibrary, useGet } from './library.js';
import { call, useSession } from './session.js';
import { toast } from '../ui/bits.jsx';

const KEY = 'trikalay.adminmode';
const read = () => {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false;
  }
};
let on = read();
const listeners = new Set();
export function setAdminMode(next) {
  on = next;
  try {
    localStorage.setItem(KEY, next ? 'on' : 'off');
  } catch { /* it lasts until the page is closed */ }
  listeners.forEach((f) => f());
}
const subscribe = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export function useAdminMode() {
  const { me } = useSession();
  return useSyncExternalStore(subscribe, () => on) && me.admin;
}
// The library as Browse shows it: in admin mode also what is not posted.
export const useShelves = () => useGet(useAdminMode() ? '/library?drafts=1' : '/library');

// The one in Browse that this sequence was posted as, or was made from.
export function usePosted(seq) {
  const { me } = useSession();
  const { data } = useGet(me.admin ? '/library?drafts=1' : null);
  const all = (data?.items || []).filter((x) => x.type === 'sequence');
  return seq && (all.find((x) => x.of === seq.id) || all.find((x) => x.id === seq.from));
}

const trouble = () => toast('That was not saved. Check your internet and try again.');
// The change is seen at once, and taken back if it could not be saved.
async function change(show, path, method, body) {
  if (show) changeLibrary((d) => ({ ...d, items: show(d.items) }));
  try {
    await call(path, method, body && { body });
    await renewLibrary();
    return true;
  } catch {
    trouble();
    await renewLibrary();
    return false;
  }
}
// `then` is run after it, and after it was undone.
export async function post(x, live, then) {
  if (await change((all) => all.map((y) => (y.id === x.id ? { ...y, live } : y)), `/admin/items/${x.id}`, 'PATCH', { live })) {
    toast(live ? `${x.title} is posted` : `${x.title} is hidden. Only admins see it.`, () => post(x, !live, then));
  }
  then?.();
}
export async function removeItem(x, then) {
  if (await change((all) => all.filter((y) => y.id !== x.id), `/admin/items/${x.id}`, 'DELETE')) {
    toast(`${x.title} is deleted`, async () => {
      await change(null, `/admin/items/${x.id}`, 'PATCH', { gone: false });
      then?.();
    });
  }
  then?.();
}
// `rows`: the ids on this shelf in their new order, a series as one row.
export function reorder(rows) {
  const at = new Map(rows.flatMap((ids, i) => ids.map((id) => [id, i])));
  return change((all) => {
    const own = all.filter((x) => at.has(x.id)).toSorted((a, b) => at.get(a.id) - at.get(b.id));
    return all.map((x) => (at.has(x.id) ? own.shift() : x));
  }, '/admin/order', 'PUT', { rows });
}
