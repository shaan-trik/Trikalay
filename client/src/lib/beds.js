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
import { making } from './making.js';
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

const MAKE = { tanpura: 9.6, hum: 20, wind: 24 }; // seconds

// Worked out once, however often it plays.
function makeBed(kind) {
  if (!made.has(kind)) {
    const rate = soundRate();
    made.set(kind, making('bed', kind, Math.round(rate * MAKE[kind]), rate).then((data) => {
      const buffer = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate: rate });
      buffer.copyToChannel(data, 0);
      return buffer;
    }));
  }
  return made.get(kind);
}
// Opened up at the rate of the sound card. Two at a time: all of them at once would leave a phone no strength for the screen.
const TOGETHER = 2;
const line = [];
let busy = 0;
let opener = null;
function next() {
  while (busy < TOGETHER && line.length) {
    busy += 1;
    line.shift()().finally(() => {
      busy -= 1;
      next();
    });
  }
}
const inLine = (work) => new Promise((go, no) => {
  line.push(() => work().then(go, no));
  next();
});
export const decode = (link) => fetch(link).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
  .then((data) => inLine(() => (opener ||= new OfflineAudioContext(1, 1, soundRate())).decodeAudioData(data)));
// Brought to the phone and left there, one after the other, behind all that the page itself still needs.
export async function fetchOnly(links) {
  for (const link of links) await fetch(link, { priority: 'low' }).then((r) => r.arrayBuffer()).catch(() => {});
}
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
  if (FILES[kind]) {
    node.loopStart = 0.5;
    node.loopEnd = 0.5 + lengthOf(kind);
  }
  let on = false;
  let gone = false;
  (FILES[kind] ? bring(FILES[kind]) : makeBed(kind)).then((buffer) => {
    if (gone || ctx.state === 'closed') return;
    node.buffer = buffer;
    node.start(rise(ctx, lift.gain, FILES[kind] ? liftOf(kind) : 1), FILES[kind] ? 0.5 : 0);
    on = true;
  }, () => {});
  return {
    stop(at) {
      gone = true;
      if (on) node.stop(at);
    },
  };
}
