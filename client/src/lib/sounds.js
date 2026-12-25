// The person's own recordings and music.
import { useEffect, useState } from 'react';
import { call, upload, useSession } from './session.js';

let kept = null; // { uid, files, used, room }
const listeners = new Set();
const set = (next) => {
  kept = next;
  listeners.forEach((f) => f());
};
async function load(uid) {
  const got = await call('/keep/sounds');
  set({ uid, ...got });
}
export function useSounds() {
  const { user } = useSession();
  const [, again] = useState(0);
  const [error, setError] = useState(false);
  const uid = user?.uid;
  useEffect(() => {
    const f = () => again((n) => n + 1);
    listeners.add(f);
    if (uid && kept?.uid !== uid) load(uid).catch(() => setError(true));
    return () => listeners.delete(f);
  }, [uid]);
  return { sounds: kept?.uid === uid ? kept : null, error };
}
export async function linksOfSounds() {
  const { files } = await call('/keep/sounds');
  return Object.fromEntries(files.map((f) => [f.id, f.link]));
}

export const lengthOfAudio = (file) => new Promise((done, fail) => {
  const url = URL.createObjectURL(file);
  const a = new Audio();
  a.preload = 'metadata';
  const end = (s) => {
    URL.revokeObjectURL(url);
    done(Math.max(1, Math.round(s)));
  };
  a.onloadedmetadata = () => {
    if (Number.isFinite(a.duration)) return end(a.duration);
    a.ondurationchange = () => Number.isFinite(a.duration) && end(a.duration);
    a.currentTime = 1e7;
  };
  a.onerror = () => {
    URL.revokeObjectURL(url);
    fail(new Error('This file could not be read as audio. Use MP3, M4A, OGG or WAV.'));
  };
  a.src = url;
});

export async function addSound(file, onProgress) {
  const sec = await lengthOfAudio(file);
  const name = file.name.replace(/\.[a-z0-9]{2,4}$/i, '');
  const f = await upload(file, onProgress, `/keep/sounds?name=${encodeURIComponent(name)}&sec=${sec}`);
  if (kept) set({ ...kept, files: [f, ...kept.files], used: kept.used + f.size });
  return f;
}
export async function dropSound(f) {
  await call(`/keep/sounds/${f.id}`, 'DELETE');
  if (kept) set({ ...kept, files: kept.files.filter((x) => x.id !== f.id), used: kept.used - f.size });
}
