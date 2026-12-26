// One audio for the whole site, so it keeps playing while the person moves around.
import { useSyncExternalStore } from 'react';
import { maySleep, stayAwake } from './awake.js';
import { get } from './session.js';

const KEPT = 'trikalay.heard';
let el = null;
let state = { item: null, playing: false, at: 0, dur: 0, rate: 1, problem: false };
const listeners = new Set();
const set = (p) => {
  state = { ...state, ...p };
  listeners.forEach((f) => f());
};
const subscribe = (f) => {
  listeners.add(f);
  return () => listeners.delete(f);
};
export const getPlayer = () => state;
export const usePlayer = () => useSyncExternalStore(subscribe, getPlayer);

export function heard() {
  try {
    return JSON.parse(localStorage.getItem(KEPT)) || {};
  } catch {
    return {};
  }
}
function keep() {
  if (!state.item || !state.dur) return;
  try {
    const all = heard();
    const done = state.at > state.dur - 15;
    all[state.item.id] = { at: done ? 0 : Math.floor(state.at), dur: Math.round(state.dur), done: done || all[state.item.id]?.done || false, when: Date.now() };
    localStorage.setItem(KEPT, JSON.stringify(all));
  } catch {
    /* storage is blocked: it starts from the beginning next time */
  }
}

let retried = false;
function make() {
  el = new Audio();
  el.preload = 'metadata';
  let last = 0;
  el.addEventListener('timeupdate', () => {
    set({ at: el.currentTime });
    if (Math.abs(el.currentTime - last) > 5) {
      last = el.currentTime;
      keep();
    }
  });
  el.addEventListener('loadedmetadata', () => Number.isFinite(el.duration) && set({ dur: el.duration }));
  el.addEventListener('playing', () => {
    retried = false;
    set({ playing: true, problem: false });
    stayAwake('audio');
  });
  el.addEventListener('pause', () => {
    maySleep('audio');
    set({ playing: false });
    keep();
  });
  el.addEventListener('ended', () => {
    maySleep('audio');
    keep();
    set({ playing: false });
  });
  el.addEventListener('error', async () => {
    maySleep('audio');
    if (!state.item || retried) return set({ playing: false, problem: true });
    // The link may simply be old: ask for a new one and carry on from the same place.
    retried = true;
    const { item, at } = state;
    try {
      const fresh = await get(`/library/${item.id}`);
      if (state.item?.id !== item.id) return;
      load(fresh, at);
      el.play().catch(() => {});
    } catch {
      set({ playing: false, problem: true });
    }
  });
  const ms = navigator.mediaSession;
  if (ms) {
    ms.setActionHandler('play', () => el.play());
    ms.setActionHandler('pause', () => el.pause());
    ms.setActionHandler('seekbackward', () => jump(-15));
    ms.setActionHandler('seekforward', () => jump(15));
    ms.setActionHandler('seekto', (e) => seek(e.seekTime));
  }
}
function load(item, at) {
  set({ item, at, dur: item.sec || 0, problem: false });
  el.src = item.body.audio;
  el.playbackRate = state.rate;
  if (at) el.addEventListener('loadedmetadata', () => (el.currentTime = at), { once: true });
  if (navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: item.title, artist: item.by || 'Trikalay', album: item.series || 'Trikalay' });
}
export function playItem(item) {
  if (!el) make();
  if (state.item?.id !== item.id) {
    keep();
    retried = false;
    load(item, heard()[item.id]?.at || 0);
  }
  el.play().catch((e) => e.name !== 'AbortError' && e.name !== 'NotAllowedError' && set({ problem: true }));
}
export const toggle = () => (state.playing ? el.pause() : el.play().catch(() => {}));
export const pauseAudio = () => el?.pause();
export const seek = (t) => {
  el.currentTime = Math.min(Math.max(0, t), state.dur || t);
  set({ at: el.currentTime });
};
export const jump = (d) => seek(el.currentTime + d);
export function setRate(rate) {
  set({ rate });
  if (el) el.playbackRate = rate;
}
export function closePlayer() {
  el.pause();
  el.removeAttribute('src');
  el.load();
  set({ item: null, at: 0, dur: 0, problem: false });
}
export const time = (s) => {
  const x = Math.max(0, Math.floor(s || 0));
  const h = Math.floor(x / 3600);
  const m = Math.floor((x % 3600) / 60);
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(x % 60).padStart(2, '0')}`;
};
