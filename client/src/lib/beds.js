// The sounds that can play behind a practice. Each is one loop whose end meets its beginning.
// Some are made here in code. The music is our own too, and comes as a file.
import bowls from '../assets/beds/bowls.mp3';
import flute from '../assets/beds/flute.mp3';
import keys from '../assets/beds/keys.mp3';
import om from '../assets/beds/om.mp3';
import santoor from '../assets/beds/santoor.mp3';
import water from '../assets/beds/water.mp3';
import beesP from '../assets/places/bees.mp3';
import bowlsP from '../assets/places/bowls.mp3';
import caveP from '../assets/places/cave.mp3';
import choirP from '../assets/places/choir.mp3';
import fireP from '../assets/places/fire.mp3';
import forestP from '../assets/places/forest.mp3';
import heartP from '../assets/places/heart.mp3';
import nightP from '../assets/places/night.mp3';
import oceanP from '../assets/places/ocean.mp3';
import rainP from '../assets/places/rain.mp3';
import riverP from '../assets/places/river.mp3';
import stormP from '../assets/places/storm.mp3';
import stringsP from '../assets/places/strings.mp3';
import windP from '../assets/places/wind.mp3';
import { soundRate } from './rate.js';

const FILES = {
  water, bowls, flute, santoor, keys, om,
  ocean: oceanP, river: riverP, rain: rainP, storm: stormP, forest: forestP, night: nightP, fire: fireP, gusts: windP, cave: caveP,
  choir: choirP, great: bowlsP, bees: beesP, heart: heartP, strings: stringsP,
};
const MUSIC = ['water', 'bowls', 'flute', 'santoor', 'keys', 'om'];
// Seconds in a file. It has half a second more on both sides, so the join is never at its edge.
const lengthOf = (kind) => (MUSIC.includes(kind) ? 64 : 40);
// The files are quieter than what is made in code. A place lies a little under the music, and one with sharp sounds in it lower still.
const liftOf = (kind) => (MUSIC.includes(kind) ? 2 : ['fire', 'storm', 'cave', 'gusts'].includes(kind) ? 3 : 4);
const made = new Map();

function tanpura(n, RATE) {
  const out = new Float32Array(n);
  const beat = n / 8;
  // Pa, Sa, Sa, low Sa, twice in one loop. The falling overtones give the string its shimmer.
  [98, 130.81, 131.1, 65.41, 98, 131.1, 130.81, 65.41].forEach((f, k) => {
    const from = Math.round(k * beat);
    const len = Math.min(n, RATE * 9);
    for (let h = 1; h <= 18; h++) {
      const w = (2 * Math.PI * f * h * (1 + 0.00004 * h * h)) / RATE;
      const c = 2 * Math.cos(w);
      let a = 0;
      let b = Math.sin(w);
      let env = (0.16 / h ** 0.75) * (h % 5 === 0 ? 0.5 : 1);
      const fall = Math.exp(-(0.42 + h * 0.05) / RATE);
      const swell = RATE * (0.02 + h * 0.018);
      for (let i = 0; i < len; i++) {
        out[(from + i) % n] += b * env * Math.min(1, i / swell) * Math.min(1, (len - i) / (RATE * 0.5));
        env *= fall;
        [a, b] = [b, c * b - a];
      }
    }
  });
  return out;
}
function hum(n, RATE) {
  const out = new Float32Array(n);
  const sec = n / RATE;
  // Every pitch fits a whole number of times into the loop, so the join cannot be heard.
  for (const [f, v] of [[65.4, 0.34], [65.7, 0.3], [98.1, 0.16], [130.8, 0.14], [131.1, 0.1], [196.2, 0.05]]) {
    const w = (2 * Math.PI * Math.round(f * sec)) / n;
    for (let i = 0; i < n; i++) out[i] += v * Math.sin(w * i);
  }
  for (let i = 0; i < n; i++) out[i] *= 0.82 + 0.18 * Math.sin((2 * Math.PI * 2 * i) / n);
  return out;
}
function wind(n, RATE) {
  const join = RATE * 2;
  const raw = new Float32Array(n + join);
  let slow = 0;
  let soft = 0;
  let x = 0x5ab1e;
  for (let i = 0; i < raw.length; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) | 0;
    const open = 0.02 + 0.014 * Math.sin((2 * Math.PI * i * 3) / n) + 0.008 * Math.sin((2 * Math.PI * i * 5) / n);
    slow += open * (x / 2147483648 - slow);
    soft += 0.09 * (slow - soft);
    raw[i] = soft * (1.5 + 0.7 * Math.sin((2 * Math.PI * i * 2) / n + 1));
  }
  const out = raw.slice(0, n);
  for (let i = 0; i < join; i++) out[i] = raw[i] * Math.sqrt(i / join) + raw[n + i] * Math.sqrt(1 - i / join);
  return out;
}
const MAKE = { tanpura: [tanpura, 9.6], hum: [hum, 20], wind: [wind, 24] };

// Worked out once, however often it plays.
export function makeBed(kind) {
  if (!MAKE[kind]) return null;
  if (!made.has(kind)) {
    const [make, sec] = MAKE[kind];
    const rate = soundRate();
    const data = make(Math.round(rate * sec), rate);
    const top = data.reduce((a, v) => Math.max(a, Math.abs(v)), 0.001);
    const buffer = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate: rate });
    buffer.copyToChannel(data.map((v) => (v / top) * 0.8), 0);
    made.set(kind, buffer);
  }
  return made.get(kind);
}
// Opened up at the rate of the sound card.
export const decode = (link) => fetch(link).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
  .then((data) => new OfflineAudioContext(1, 1, soundRate()).decodeAudioData(data));
const coming = new Map();
export function bring(link) {
  if (!coming.has(link)) {
    const got = decode(link);
    got.catch(() => coming.delete(link)); // it may be asked for again
    coming.set(link, got);
  }
  return coming.get(link);
}
export const isBed = (kind) => !!(MAKE[kind] || FILES[kind]);
// Have it at hand before it is needed.
export const readyBed = (kind) => (FILES[kind] ? bring(FILES[kind]).catch(() => {}) : makeBed(kind));

// It comes out of the quiet at the moment it truly begins, also when its file arrives late, so it can never burst in.
const RISE = 1.8;
function rise(ctx, gain, to) {
  const at = ctx.currentTime + 0.05;
  gain.setValueAtTime(0, at);
  gain.linearRampToValueAtTime(to, at + RISE);
  return at;
}
export function startBed(ctx, kind, to) {
  const node = ctx.createBufferSource();
  node.loop = true;
  const lift = ctx.createGain();
  lift.gain.value = 0;
  node.connect(lift).connect(to);
  if (MAKE[kind]) {
    node.buffer = makeBed(kind);
    node.start(rise(ctx, lift.gain, 1));
    return node;
  }
  node.loopStart = 0.5;
  node.loopEnd = 0.5 + lengthOf(kind);
  let on = false;
  let gone = false;
  bring(FILES[kind]).then((buffer) => {
    if (gone || ctx.state === 'closed') return;
    node.buffer = buffer;
    node.start(rise(ctx, lift.gain, liftOf(kind)), 0.5);
    on = true;
  }, () => {});
  return {
    stop(at) {
      gone = true;
      if (on) node.stop(at);
    },
  };
}
