// Who is here, and what they keep: their plan and their days. Changes show at once and are saved behind.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { withBlocks } from '../../../shared/breath.js';
import { addDays, startsOf, today } from '../../../shared/day.js';
import { reach } from '../../../shared/sankalp.js';

const LIST = 'trikalay.accounts';
const HOLD = 'trikalay.unsaved';
const DAYS_BACK = 120;
const EMPTY_PLAN = { starts: startsOf(), settle: 10, gyan: [], yog: [], sequences: [], charya: [], sankalps: [], sleep: null };

const whole = (data) => ({ ...EMPTY_PLAN, ...data, sequences: (data?.sequences || []).map(withBlocks) });

let accounts = null; // the Firebase side, loaded only when someone signs in or was signed in
let state = { auth: 'starting', user: null, ready: false, plan: EMPTY_PLAN, days: {}, me: { admin: false, groups: [], requests: {} }, saving: 'saved', problem: false, gate: null, upgrade: null };
const listeners = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((f) => f());
};
const subscribe = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const getSession = () => state;
export const useSession = () => useSyncExternalStore(subscribe, getSession);

const wasIn = () => {
  try {
    return !!JSON.parse(localStorage.getItem(LIST))?.active;
  } catch {
    return false;
  }
};
export async function openAccounts() {
  if (!accounts) {
    accounts = await import('../account/accounts.js');
    accounts.subscribe(follow);
  }
  await accounts.start();
  follow();
}
export function startSession() {
  if (wasIn()) openAccounts().catch(() => set({ auth: 'out' }));
  else set({ auth: 'out' });
}

function follow() {
  const a = accounts.getState();
  if (a.status === 'loading') return;
  if (a.status !== 'in') {
    if (state.auth !== 'out') leave();
    return;
  }
  if (state.user?.uid !== a.user.uid) {
    leave();
    set({ auth: 'in', user: a.user });
    pull();
  } else if (state.user !== a.user) set({ user: a.user });
}
function leave() {
  docs.forEach((d) => clearTimeout(d.timer));
  docs.clear();
  set({ auth: 'out', user: null, ready: false, plan: EMPTY_PLAN, days: {}, me: { admin: false, groups: [], requests: {} }, saving: 'saved', problem: false, upgrade: null });
}

export const call = (path, method, opts) => accounts.ask(path, method, opts);
export const upload = (file, onProgress, path, signal) => accounts.upload(file, onProgress, path, signal);
// Open pages work without an account; with one, the server also shows what is private to that person.
export async function get(path) {
  if (state.auth === 'in') return call(path);
  const res = await fetch(`/api${path}`);
  const data = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error), { status: res.status, data });
  return data;
}

/* ---- saving ---- */
const docs = new Map(); // 'plan' or a date: { rev, data, waiting: [changes], busy, timer }
const pathOf = (key) => (key === 'plan' ? '/keep/plan' : `/keep/days/${key}`);
const show = (key, data) => set(key === 'plan' ? { plan: whole(data) } : { days: { ...state.days, [key]: data } });

// Unsaved work is held on the device too, so closing the page too early loses nothing.
const holdKey = (key) => `${HOLD}:${state.user.uid}:${key}`;
const hold = (key, d) => {
  try {
    if (d.waiting.length || d.busy) localStorage.setItem(holdKey(key), JSON.stringify({ rev: d.rev, data: d.data }));
    else localStorage.removeItem(holdKey(key));
  } catch {
    /* storage is blocked: saving to the account still works */
  }
};
const held = (key) => {
  try {
    return JSON.parse(localStorage.getItem(holdKey(key)));
  } catch {
    return null;
  }
};

export async function pull() {
  const uid = state.user?.uid;
  if (!uid) return;
  const { key } = today(new Date(), state.plan.starts);
  try {
    const got = await call(`/keep?from=${addDays(key, -DAYS_BACK)}&to=${addDays(key, 2)}`);
    if (state.user?.uid !== uid) return;
    // A long sankalp may have begun before that: its first days are needed to count it.
    const first = reach(got.plan.data || {});
    if (first && first < addDays(key, -DAYS_BACK)) Object.assign(got.days, (await call(`/keep?from=${first}&to=${addDays(key, -DAYS_BACK - 1)}`)).days);
    if (state.user?.uid !== uid) return;
    const rows = { plan: got.plan, ...got.days };
    for (const k of new Set(['plan', key, addDays(key, -1), ...Object.keys(rows)])) {
      const mine = docs.get(k);
      if (mine?.waiting.length || mine?.busy) continue;
      const row = rows[k] || { rev: 0, data: null };
      const kept = mine ? null : held(k);
      const usable = kept && kept.rev === row.rev;
      docs.set(k, { rev: row.rev, data: usable ? kept.data : row.data || {}, waiting: usable ? [() => kept.data] : [], busy: false });
      if (usable) later(k, 0);
    }
    const days = Object.fromEntries([...docs].filter(([k]) => k !== 'plan').map(([k, d]) => [k, d.data]));
    set({ plan: whole(docs.get('plan').data), days, me: got.me, ready: true, problem: false });
  } catch {
    if (state.user?.uid === uid && !state.ready) set({ problem: true });
  }
}

function change(key, fn) {
  if (!state.ready) return;
  const d = docs.get(key) || { rev: 0, data: {}, waiting: [], busy: false };
  docs.set(key, d);
  const base = key === 'plan' ? whole(d.data) : d.data;
  d.data = fn(base);
  d.waiting.push(fn);
  hold(key, d);
  show(key, d.data);
  set({ saving: 'saving' });
  later(key, 500);
}
function later(key, ms) {
  const d = docs.get(key);
  clearTimeout(d.timer);
  d.timer = setTimeout(() => flush(key), ms);
}
async function flush(key) {
  const d = docs.get(key);
  if (!d || d.busy || !d.waiting.length) return;
  const sent = d.waiting;
  d.waiting = [];
  d.busy = true;
  let wait = 0;
  try {
    const r = await call(pathOf(key), 'PUT', { body: { rev: d.rev, data: d.data } });
    d.rev = r.rev;
  } catch (err) {
    d.waiting = [...sent, ...d.waiting];
    if (err.status === 409) {
      // Another device saved first: take its copy and make our changes on top of it.
      d.rev = err.data.rev;
      d.data = d.waiting.reduce((x, fn) => fn(key === 'plan' ? whole(x) : x), err.data.data || {});
      if (docs.get(key) === d) show(key, d.data);
    } else {
      wait = 6000;
      if (docs.get(key) === d) set({ saving: 'offline' });
    }
  }
  d.busy = false;
  if (docs.get(key) !== d) return; // signed out meanwhile
  hold(key, d);
  if (d.waiting.length) later(key, wait);
  else if ([...docs.values()].every((x) => !x.waiting.length && !x.busy)) set({ saving: 'saved' });
}
export const changePlan = (fn) => change('plan', fn);
export const changeDay = (key, fn) => change(key, fn);

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) docs.forEach((d, k) => d.waiting.length && flush(k));
    else if (state.auth === 'in') pull();
  });
}

/* ---- asking someone to sign in at the moment it is needed ---- */
export function whenIn(action, why, about) {
  if (state.auth === 'in' && state.ready) action();
  else set({ gate: { action, why, about } });
}
export const closeGate = () => set({ gate: null });
export const askUpgrade = (title) => whenIn(() => set({ upgrade: { title } }), 'Sign in to upgrade', 'Your upgrade is kept with your account, so the practices open on every device.');
export const closeUpgrade = () => set({ upgrade: null });
export async function askToBeSamayan(body) {
  set({ me: await call('/keep/requests', 'POST', { body }) });
}

/* ---- the present moment ---- */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(t);
  }, []);
  return now;
}
export function useToday() {
  const { plan, days } = useSession();
  const now = useNow();
  const t = today(now, plan.starts);
  return { ...t, now, day: days[t.key] || {}, before: days[addDays(t.key, -1)] || {} };
}
