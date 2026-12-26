// Recordings on their way up. They travel by themselves, one after another, while the person goes on with anything else.
import { useSyncExternalStore } from 'react';
import { toast } from '../ui/bits.jsx';
import { newId } from './marks.js';
import { getSession } from './session.js';
import { addSound } from './sounds.js';

let list = []; // { id, name, file, sec, uid, into, at, problem }
const listeners = new Set();
const set = (next) => {
  list = next;
  listeners.forEach((f) => f());
};
const change = (id, p) => set(list.map((x) => (x.id === id ? { ...x, ...p } : x)));
const subscribe = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const useBringing = () => useSyncExternalStore(subscribe, () => list);

let going = null; // { id, stop }
async function next() {
  const x = !going && list.find((y) => !y.problem);
  if (!x) return;
  const stop = new AbortController();
  going = { id: x.id, stop };
  addEventListener('beforeunload', ask);
  try {
    const f = await addSound(x, (at) => change(x.id, { at }), stop.signal);
    const now = list.find((y) => y.id === x.id);
    set(list.filter((y) => y.id !== x.id));
    if (getSession().user?.uid === x.uid) {
      if (now?.into) now.onDone(f);
      toast(`${f.name} is ready`);
    }
  } catch (e) {
    if (!stop.signal.aborted) change(x.id, { problem: e.message || 'The upload did not work. Please try again.' });
  }
  going = null;
  removeEventListener('beforeunload', ask);
  next();
}
// Closing the page now would lose the upload, so the browser asks first.
const ask = (e) => e.preventDefault();

// `into` names the place that waits for it, and `onDone` puts it there. The last one brought to a place is the one it gets.
export function bring({ file, sec, into, onDone }) {
  leaveOpen(into);
  set([...list, { id: newId(), name: file.name.replace(/\.[a-z0-9]{2,4}$/i, ''), file, sec, uid: getSession().user?.uid, into, onDone, at: 0 }]);
  next();
}
// The person chose something else for that place. What is on its way still comes into their audio.
export const leaveOpen = (into) => set(list.map((x) => (x.into === into ? { ...x, into: null } : x)));
export function again(id) {
  change(id, { problem: '', at: 0 });
  next();
}
export function stopBringing(id) {
  set(list.filter((x) => x.id !== id));
  if (going?.id === id) going.stop.abort();
}
