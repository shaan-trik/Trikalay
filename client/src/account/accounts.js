// Everyone signed in on this device. Each account has its own Firebase app ("slot"),
// so moving between accounts needs no password and no reload.
import { initializeApp } from 'firebase/app';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  deleteUser,
  getAuth,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';

const KEY = 'trikalay.accounts';

let config = null;
let active = null; // { slot, auth, stop }
let fresh = null; // an empty slot, waiting for the next sign-in
let started = false;

// status: loading | closed (sign-in not set up) | unreachable | out | in
let state = { status: 'loading', user: null, synced: true, accounts: [] };
const listeners = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  listeners.forEach((f) => f());
};
export const subscribe = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const getState = () => state;

/* ---- the list kept on this device: names and slots only, never passwords ---- */
function readList() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(v?.accounts)) return v;
  } catch {
    /* unreadable or blocked storage: start with an empty list */
  }
  return { active: null, accounts: [] };
}
function writeList(change) {
  const next = { ...readList(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage is blocked, so the list lasts only for this visit */
  }
  set({ accounts: next.accounts });
}
const forget = (uid) => writeList({ accounts: state.accounts.filter((a) => a.uid !== uid) });

/* ---- slots ---- */
const slots = new Map();
function openSlot(slot) {
  if (!slots.has(slot)) {
    const auth = getAuth(initializeApp(config, slot));
    auth.useDeviceLanguage();
    if (config.emulator) connectAuthEmulator(auth, config.emulator, { disableWarnings: true });
    slots.set(slot, auth);
  }
  return slots.get(slot);
}
function freshSlot() {
  if (!fresh) {
    const slot = crypto.randomUUID();
    fresh = { slot, auth: openSlot(slot) };
  }
  return fresh;
}

const usesPassword = (user) => user.providerData.some((p) => p.providerId === 'password');
const view = (user, saved) => ({
  uid: user.uid,
  name: saved?.name || user.displayName || user.email,
  email: user.email,
  since: saved?.since,
  verified: user.emailVerified,
  password: usesPassword(user),
});

function leave() {
  active?.stop?.();
  active = null;
  writeList({ active: null });
  set({ status: 'out', user: null });
}

async function use(slot, auth, name) {
  active?.stop?.();
  const user = auth.currentUser;
  const mine = { slot, auth };
  active = mine;
  set({ status: 'in', user: view(user), synced: true });
  // Signed out in another tab, or the account is gone.
  mine.stop = onAuthStateChanged(auth, (u) => {
    if (!u && active === mine) {
      forget(user.uid);
      leave();
    }
  });
  remember(slot, user.uid, state.user);
  await sync(name);
}
function remember(slot, uid, { name, email }) {
  const { accounts } = readList();
  const row = { slot, uid, name, email };
  const known = accounts.some((a) => a.uid === uid);
  writeList({ active: slot, accounts: known ? accounts.map((a) => (a.uid === uid ? row : a)) : [...accounts, row] });
}

/* ---- our own server ---- */
async function send(auth, path, method, { body, raw, type, refresh = false } = {}) {
  const token = await auth.currentUser.getIdToken(refresh);
  const res = await fetch(`/api${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': type || 'application/json' },
    body: raw || (body && JSON.stringify(body)),
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(data?.error || 'Server said no'), { code: `server/${res.status}`, status: res.status, data });
  return data;
}
const api = (auth, method, opts) => send(auth, '/me', method, opts);

// Any other request in the name of the person who is signed in.
export function ask(path, method = 'GET', opts) {
  if (!active) return Promise.reject(Object.assign(new Error('Please sign in'), { status: 401 }));
  return send(active.auth, path, method, opts);
}
// A large file, with its progress. XMLHttpRequest is the only way to see an upload move.
export async function upload(file, onProgress, path = '/admin/files', signal) {
  const token = await active.auth.currentUser.getIdToken();
  return new Promise((done, fail) => {
    const x = new XMLHttpRequest();
    x.open('PUT', `/api${path}`);
    x.setRequestHeader('Authorization', `Bearer ${token}`);
    x.setRequestHeader('Content-Type', 'application/octet-stream');
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onabort = () => fail(new Error('Stopped'));
    if (signal?.aborted) return fail(new Error('Stopped'));
    signal?.addEventListener('abort', () => x.abort());
    x.onerror = () => fail(new Error('The upload stopped. Check your internet and try again.'));
    x.onload = () => {
      let data = null;
      try {
        data = JSON.parse(x.responseText);
      } catch {
        /* the message below covers it */
      }
      if (x.status === 201) done(data);
      else fail(new Error(data?.error || 'The upload did not work. Please try again.'));
    };
    return x.send(file);
  });
}

export async function sync(name) {
  const mine = active;
  try {
    const saved = await api(mine.auth, 'PUT', { body: name ? { name } : undefined });
    if (active !== mine) return;
    set({ user: view(mine.auth.currentUser, saved), synced: true });
    remember(mine.slot, state.user.uid, state.user);
  } catch (err) {
    if (active === mine) set({ synced: false });
    if (name) throw err;
  }
}

/* ---- what the screens call ---- */
export async function start() {
  if (started) return;
  started = true;
  set({ status: 'loading' });
  try {
    const res = await fetch('/api/config');
    if (!res.ok) throw new Error();
    config = (await res.json()).firebase;
  } catch {
    started = false;
    set({ status: 'unreachable' });
    return;
  }
  if (!config) return set({ status: 'closed' });
  const list = readList();
  set({ accounts: list.accounts });
  const last = list.accounts.find((a) => a.slot === list.active);
  if (!last || !(await switchTo(last.uid))) set({ status: 'out' });
}

// False when that account has to sign in again on this device.
export async function switchTo(uid) {
  const row = state.accounts.find((a) => a.uid === uid);
  const auth = openSlot(row.slot);
  await auth.authStateReady();
  if (!auth.currentUser) {
    forget(uid);
    return false;
  }
  await use(row.slot, auth);
  return true;
}

async function entered(name) {
  const { slot, auth } = fresh;
  fresh = null;
  const old = state.accounts.find((a) => a.uid === auth.currentUser.uid);
  await use(slot, auth, name).catch(() => {}); // the page shows when saving did not work
  if (old && old.slot !== slot) signOut(openSlot(old.slot)).catch(() => {});
}

export async function signIn(email, password) {
  await signInWithEmailAndPassword(freshSlot().auth, email, password);
  await entered();
}
export async function signUp(name, email, password) {
  const { user } = await createUserWithEmailAndPassword(freshSlot().auth, email, password);
  // The account exists from here on, so a failed extra must not look like a failed sign-up.
  await Promise.allSettled([updateProfile(user, { displayName: name }), sendEmailVerification(user)]);
  await entered(name);
}
export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await signInWithPopup(freshSlot().auth, provider);
  await entered();
}
export const prepareSignIn = () => void freshSlot(); // made early, so the Google window opens inside the tap

export const resetPassword = (email) => sendPasswordResetEmail(freshSlot().auth, email);
export const sendVerification = () => sendEmailVerification(active.auth.currentUser);

export async function refreshVerified() {
  const mine = active;
  await mine.auth.currentUser.reload();
  if (active === mine) set({ user: { ...state.user, verified: mine.auth.currentUser.emailVerified } });
  return mine.auth.currentUser.emailVerified;
}

export async function signOutHere(uid) {
  const row = state.accounts.find((a) => a.uid === uid);
  if (state.user?.uid === uid) leave();
  forget(uid);
  await signOut(openSlot(row.slot));
}

export async function deleteAccount(password) {
  const { auth } = active;
  const user = auth.currentUser;
  if (usesPassword(user)) {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
  } else {
    await reauthenticateWithPopup(user, new GoogleAuthProvider());
  }
  // Our data goes first: if that fails, the person can still sign in and try again.
  await api(auth, 'DELETE', { refresh: true });
  await deleteUser(user);
  forget(user.uid);
  if (active?.auth === auth) leave();
}
