import { breathing, home } from './breaths.js';
import { CALM, FAST, LEVEL, PIECES } from './designs.js';
import { DARK, UP, breatheIn, clamp, climb, four, mix, octave, puff, sing, w } from './voices.js';

/* ---- calm breath: rising, hanging, falling, still ---- */
// With closed eyes one always knows where the breath is, for each part is another kind of sound, and each has a clear end.
//   in     two strings call; the air and the notes climb, one step for each second
//   hold   a bell, and the air is gone; one high light stands, soft wood counts, three notes climb to the end
//   out    a deep bowl opens; the air and the notes come down, one step for each second, as full at the end as before
//   empty  a small dark bell shuts it all, and there is silence
// Left is the harp and right is the santoor, so a side is known without earphones too. The last round begins with a high bowl.
const SIDE = { left: -0.7, right: 0.7 };
const ROOT = [1, 5 / 6, 4 / 3, 3 / 4]; // of the four chords, for what is struck
const DEEP = [1, 5 / 6, 8 / 9, 1];
function calm(V, s, at, { total, L, held }) {
  const c = s.n === total ? 0 : (s.n - 1) % 4;
  const end = at + s.sec;
  const walk = L.walk[c];
  const [low, high, halo] = [L.low[c], L.high[c], L.halo[c]];
  const on = L.on || 1;
  const side = L.side ? SIDE[s.side] || 0 : 0;
  const root = L.flat ? 1 : (L.deep ? DEEP : ROOT)[c];
  const airs = ['air1', 'air2', 'air3'];
  const part = (x) => at + s.sec * x;
  const grown = total > 1 ? (s.n - 1) / (total - 1) : 0; // the music fills out, round by round
  const strings = L.strings[side > 0 ? 1 : 0];
  const voice = L.voice?.[side > 0 ? 1 : 0]; // one voice that climbs with the breath and sinks with it
  const counts = Math.max(2, Math.round(s.sec));
  // One string, and its echo from the other side. Never heard past `till`.
  const pluck = (k, t, v, where = 0, till = Infinity) => {
    v *= L.touch?.[side > 0 ? 1 : 0] ?? (side > 0 ? 0.8 : 1);
    V.note(strings, k, t, v, where, till - t);
    if (till - t > 0.8) V.note(strings, k, t + 0.375, v * (0.2 + 0.1 * grown), where ? -where : 0.6, till - t - 0.375);
  };
  if (s.k === 'in') {
    if (s.n === total && total > 1) V.shot('bowlhi', at, 0.34);
    ['air1', 'air2'].forEach((x) => V.glide(x, at, end, 1.18));
    [low, ...airs].forEach((x) => V.side(x, at - 0.03, at, side));
    // the air climbs
    V.to('air1', at, at + 0.45, 1.3); V.to('air1', part(0.4), part(0.85), 0.1);
    V.to('air2', at + 0.05, part(0.5), 1.48); V.to('air2', part(0.72), end - 0.05, 0);
    V.to('air3', part(0.4), part(0.86), 1.33); V.to('air3', part(0.88), end, 0);
    V.to('air1', part(0.86), end, 0);
    // and the voices with it
    V.to('ground', at, held ? end : part(0.8), 0.5);
    if (!held) V.to('ground', part(0.8), end, 0.2);
    V.to(low, at, part(0.75), 0.72 * on);
    V.to(high, part(0.35), held ? end : part(0.75), 0.62 * on);
    if (side) V.side(low, part(0.6), end, 0);
    if (!held) [low, high].forEach((x) => V.to(x, part(0.76), end - 0.1, 0.1)); // the top of the breath: a small gap, then it turns
    const notes = climb(walk, L.form === 'phrase' ? counts : counts * 2);
    if (voice) {
      V.side(voice, at - 0.03, at, side); V.side(voice, part(0.6), end, 0);
      V.glide(voice, at, end - 0.1, 2);
      V.to(voice, at, at + 0.7, 0.62); V.to(voice, at + 0.7, end - 0.1, 0.85);
    }
    if (L.form !== 'steps') for (let i = 0; i < counts; i++) V.shot(L.beat, at + (s.sec * i) / counts, i ? 0.24 : 0.36);
    if (L.form === 'phrase') [0, 1, 2].forEach((i) => V.note(strings, walk[i], at + 0.02 * i, 0.4, side));
    if (!voice) notes.forEach((k, i) => { // a full note on each second, a light one between
      if (!held && i === notes.length - 1) return;
      const f = i / notes.length;
      pluck(k, at + (s.sec * i) / notes.length, i % 2 ? mix(0.3, 0.5, f) : mix(0.75, 0.95, f), side * (1 - f));
    });
    pluck(octave(notes[0], 1), at + 0.09, 0.62, side); // two strings together: now, in
    if (L.flute) { V.note(L.reed || 'flute', walk[2], at + 0.05, L.flute * 0.8, 0, s.sec / 2); V.note(L.reed || 'flute', octave(walk[1], 1), at + s.sec / 2, L.flute, 0, s.sec * 0.45); }
  }
  if (s.k === 'hold') {
    V.shot(L.bell || 'open_', at, 0.62, { rate: root });
    if (voice) V.to(voice, at, at + 0.9, 0.1);
    V.to(low, at, at + Math.min(1.6, s.sec * 0.2), 0.16);
    V.to('ground', at, at + 1.2, 0.3);
    V.to(high, at, at + 0.8, 0.5 * on);
    const q = s.sec / 4;
    for (let i = 0; i < 4; i++) { // four waves of light: how much is left is always known
      const t = at + q * i;
      V.to(halo, t, t + q * 0.7, [0.36, 0.5, 0.64, 0.8][i]);
      if (i) V.note(strings, octave(walk[[0, 1, 2, 3][i]], 1), t, 0.5 + 0.07 * i, [0, -0.4, 0.4, 0][i]);
      if (i && L.form === 'phrase') V.note(strings, walk[[0, 2, 1, 2][i]], t + 0.5, 0.3, [0, 0.4, -0.4, 0][i]);
    }
    for (let i = 1; i < counts - (s.sec > 5 ? 3 : 0); i++) V.shot('beat', at + (s.sec * i) / counts, 0.2);
    for (let t = at + 2; t < end - 3.5; t += 2) V.shot('heart', t, 0.3);
    if (grown && s.sec > 7) V.shot('bowlhi', part(0.5), 0.16 * grown);
    if (s.sec > 5) [2, 3, 4].forEach((k, i) => V.note(strings, octave(walk[k], 1), end - 3 + i, 0.55 + 0.12 * i, 0));
  }
  if (s.k === 'out') {
    V.shot('let', at, s.sec < 6 ? 0.34 : 0.42, { rate: root, sec: Math.min(8, s.sec) });
    if (grown) V.shot('bass', at + 0.02, 0.3 * grown, { rate: root });
    [low, ...airs].forEach((x) => V.side(x, at - 0.03, at, 0));
    if (side) [low, ...airs].forEach((x) => V.side(x, at, part(0.3), side));
    // The air is let go at once and sinks, but it stays full: it is the end of the breath that must be heard.
    const last = end - Math.min(0.45, s.sec * 0.1);
    ['air1', 'air2'].forEach((x) => V.glide(x, at, end, 0.8));
    V.to('air3', at, at + 0.25, 1.25); V.to('air3', at + 0.3, part(0.4), 0);
    V.to('air2', at, at + 0.4, 1.33); V.to('air2', part(0.2), part(0.75), 0.4); V.to('air2', last, end, 0);
    V.to('air1', at, part(0.35), 1.61); V.to('air1', part(0.45), part(0.8), 1.5); V.to('air1', last, end, 0);
    V.to(halo, at, at + 1.1, 0);
    V.to(high, at, part(0.45), 0);
    V.to(low, at, at + 1, 0.72 * on); V.to(low, part(0.4), part(0.8), 0.5 * on); V.to(low, last, end, 0);
    V.to('ground', at, at + 0.8, 0.62); V.to('ground', last, end + 0.1, 0.08);
    if (voice) {
      V.side(voice, at - 0.03, at, 0); V.side(voice, at, part(0.3), side);
      V.glide(voice, at, end - 0.1, 1);
      V.to(voice, at, at + 0.35, 0.85); V.to(voice, at + 0.4, last, 0.7); V.to(voice, last, end, 0);
    }
    if (L.form !== 'steps') for (let i = 0; i < counts; i++) V.shot(L.beat, at + (s.sec * i) / counts, i ? 0.24 : 0.36);
    if (L.form === 'phrase') [2, 1, 0].forEach((i, j) => V.note(strings, walk[i], at + 0.02 * j, 0.4, 0, s.sec));
    const down = climb(walk, counts).reverse();
    if (!voice) down.forEach((k, i) => pluck(k, at + (s.sec * i) / counts, i > counts - 4 ? 0.85 : 0.78, side * (i / counts), end));
    const reed = L.flute || (!L.plain && grown && 0.12 + 0.1 * grown);
    if (reed) { V.note(L.reed || 'flute', walk[2], at + 0.05, reed, 0, s.sec / 2); V.note(L.reed || 'flute', walk[1], at + s.sec / 2, reed * 0.8, 0, s.sec * 0.48); }
    V.shot('shut', end, 0.62, { side: side * 0.5 });
  }
  if (s.k === 'empty') for (let i = 1; i < counts; i++) V.shot('beat', at + (s.sec * i) / counts, 0.2);
}

/* ---- fast breath: the breath is the drum ---- */
const bloom = (V, t, sec) => { // the round is over: all the force opens into one wide chord, and then it thins
  V.hush(t, t + 0.35, ['open1', 'crown1', 'halo1', 'ground']);
  V.shot('gong', t, 0.36);
  V.all(['open1', 'crown1'], t, t + 0.7, 0.8);
  V.to('halo1', t, t + 1.6, 0.45);
  V.to('ground', t, t + 0.6, 0.6);
  ["S", "P", "S'", "G'", "P'"].forEach((k, i) => V.note('harp', k, t + 0.05 + i * 0.11, 0.42, [-0.4, 0.3, -0.2, 0.4, 0][i]));
  const over = Math.max(3, Math.min(sec, 40));
  V.to('open1', t + 1, t + over * 0.8, 0.14);
  V.to('crown1', t + 1.2, t + over * 0.7, 0);
  V.to('halo1', t + 2, t + over * 0.95, 0.06);
  V.to('ground', t + 1, t + over * 0.9, 0.4);
};
const RIFF = [1, 1, 6 / 5, 1, 4 / 3, 1, 3 / 2, 9 / 5];
const FASTS = {
  // Bellows. A smith's rhythm: the breath in lifts, the breath out strikes, and the fire under it grows.
  bhastrika(V, s, t, n, k) {
    const way = s.in;
    puff(V, t, way, 0.3 + 0.25 * k);
    V.shot('tap', t, 0.2 + 0.1 * k, { side: -0.2, rate: 0.9 });
    puff(V, t + way, s.out, 0.7 + 0.35 * k);
    V.shot('boom', t + way, 0.36 + 0.16 * k);
    V.shot('bass', t + way, 0.24 + 0.08 * k, { rate: RIFF[n % 8] });
    if (k > 0.25) V.note('santoor', w("S g P S' g' S' P n")[n % 8], t, 0.12 + 0.14 * k, n % 2 ? 0.45 : -0.45);
    if (n % 4 === 0) { V.to('pow', t, t + 2, 0.26 + 0.26 * k); if (k > 0.3) V.to('powhi', t, t + 2, 0.55 * k); }
  },
  // The skull that shines: each push of the belly rings one more bright string, in chords that climb.
  kapalbhati(V, s, t, n, k) {
    const len = s.in + s.out;
    const c = Math.floor(n / 8) % 4;
    const row = [0, 1, 2, 3, 4, 3, 2, 1];
    puff(V, t, len * 0.8, 0.6 + 0.3 * k);
    V.shot('thud', t, 0.28 + 0.1 * k);
    if (len >= 0.34 || n % 2 === 0) V.note('harp', UP[c][row[n % 8]] + (k > 0.5 ? "'" : ''), t, 0.36 + 0.12 * k, 0.55 * Math.sin((n * Math.PI) / 4));
    if (n % 8 === 0) {
      V.shot('bass', t, 0.26, { rate: [1, 5 / 6, 2 / 3, 3 / 4][c] });
      four('open').forEach((x, i) => V.to(x, t, t + Math.min(1, len * 3), i === c ? 0.35 + 0.35 * k : 0));
      if (k > 0.4) four('crown').forEach((x, i) => V.to(x, t, t + 1, i === c ? 0.45 * k : 0));
    }
  },
  // The snake goes up the spine and comes down again: one long gliding reed over dark voices.
  naag(V, s, t, n, k) {
    const c = [0, 1, 2, 0][n % 4];
    const top = t + s.in;
    V.glide('serpent', t, top, 2);
    V.to('serpent', t, top, 0.5 + 0.12 * k);
    puff(V, t, s.in, 0.3);
    DARK[c].forEach((x, i) => V.note('harp', x, t + (s.in * i) / 5, 0.24 + 0.05 * i, -0.4 + 0.2 * i));
    ['men1', 'men2', 'men3'].forEach((x, i) => V.to(x, t, t + 1, i === c ? 0.72 : 0));
    V.glide('serpent', top, top + s.out * 0.96, 1);
    V.to('serpent', top + s.out * 0.2, top + s.out, 0.1);
    V.shot('boom', top, 0.55, { rate: 1.1 });
    puff(V, top, s.out, 0.6 + 0.2 * k);
    if (k > 0.3) { V.to(`women${c + 1}`, t, top, 0.5); V.to(`women${c + 1}`, top, top + s.out * 0.9, 0); }
    V.shot('fall', top + s.out - 0.06, 0.4 + 0.15 * k);
  },
  // The floor falls away with the breath, a moment of nothing, and then the sun comes up by itself.
  pranoday(V, s, t, n, k) {
    const horn = n % 2 ? 'horn2' : 'horn1';
    const other = n % 2 ? 'horn1' : 'horn2';
    const low = t + s.out;
    V.to(other, t, t + 0.4, 0);
    V.to(n % 2 ? 'crown1' : 'crown3', t, t + 0.4, 0);
    V.shot('fall', t, 0.8);
    V.glide('pow', t, t + 0.05, 1);
    V.to('pow', t, t + 0.12, 0.62);
    V.glide('pow', t + 0.1, low, 0.5);
    V.to('pow', t + s.out * 0.3, low, 0);
    puff(V, t, s.out, 0.95);
    V.to('ground', t, low, 0.3);
    const up = low + 0.12;
    V.to(horn, up, low + s.in, 0.7 + 0.2 * k);
    V.to(n % 2 ? 'crown3' : 'crown1', up + s.in * 0.4, low + s.in, 0.5);
    V.to('ground', up, low + s.in, 0.6);
    V.note('flute', n % 2 ? "m'" : "G'", up + s.in * 0.35, 0.3 + 0.1 * k);
    (n % 2 ? UP[2] : UP[0]).forEach((x, i) => V.note('harp', x, up + (s.in * 0.85 * i) / 5, 0.26 + 0.05 * i, -0.4 + 0.2 * i));
  },
  own(V, s, t, n, k) {
    const c = Math.floor(n / 4) % 4;
    if (s.in) { puff(V, t, s.in, 0.3 + 0.1 * k); V.shot('tap', t, 0.16); }
    const o = t + s.in;
    puff(V, o, s.out, 0.7 + 0.25 * k);
    V.shot('boom', o, 0.42 + 0.2 * k);
    V.note('harp', UP[c][n % 4], t, 0.34, 0.6 * Math.sin(n * 1.3));
    V.note('harp', UP[c][(n % 4) + 1], o, 0.36, -0.6 * Math.sin(n * 1.3));
    if (n % 4 === 0) four('open').forEach((x, i) => V.to(x, t, t + 1.2, i === c ? 0.45 + 0.3 * k : 0));
  },
};

/* ---- sitting: worlds that move by themselves, never by a beat of the breath ---- */
// Each gives back functions that sound one event at `t` and say when the next one is due. `u` is how far the practice has come.
const WORLDS = {
  // Watching the breath: warm swells that come when they like. Between two of them there is a gap, and the gap is the practice.
  tide(V, t0, sec) {
    V.to('ground', t0, t0 + 6, 0.34);
    let i = 0;
    return [(t, u) => {
      const c = [0, 2, 1, 2, 0, 3][i++ % 6];
      const len = 11 + V.rnd() * 6;
      breatheIn(V, `open${c + 1}`, t, len, 0.72 - 0.3 * u);
      breatheIn(V, `crown${c + 1}`, t + len * 0.18, len * 0.7, 0.34);
      sing(V, 'flute', t + len * 0.22, len * 0.1, [[[0, 'P'], [2, "S'"]], [[0, "D"], [2, 'G']], [[0, "D"], [2, "m'", 0.8]], [[0, "R'"], [2, 'P']]][c], 0.24 - 0.12 * u);
      V.note('harp', UP[c][1 + (i % 3)], t + len * 0.6, 0.26, 0.3);
      return t + len + 1.5 + 2.5 * u;
    }];
  },
  // Light in the heart: one voice that never flickers, in the very middle of the head, and a warmth around it.
  jyoti(V, t0, sec) {
    V.to('flame', t0, t0 + 9, 0.34);
    V.to('ground', t0, t0 + 6, 0.34);
    let i = 0;
    return [
      (t, u) => { V.to('flame', t, t + 8, 0.34 + 0.3 * u); breatheIn(V, 'warm', t, 17, 0.6, 0.26); V.to('halo1', t, t + 14, 0.3 * u); return t + 19; },
      (t, u) => { if (u > 0.4) return Infinity; const v = 0.42 * (1 - u / 0.4); V.shot('heart', t, v); V.shot('heart', t + 0.3, v * 0.55); return t + 1.25; }, // it is heard, and then it is only felt
      (t) => { // a lullaby of four lines
        sing(V, 'harp', t, 1.1, [[[0, 'P'], [1, "S'"], [2, "G'"], [4, "R'"], [5, "S'"]], [[0, 'D'], [1, "S'"], [2, "m'"], [4, "G'"]], [[0, 'P'], [1, "S'"], [2, "P'"], [4, "G'"], [5, "R'"]], [[0, "R'"], [1, 'D'], [2, "S'"]]][i % 4], 0.3);
        i += 1;
        return t + 9.4;
      },
    ];
  },
  // The body as open sky: it begins small and near, inside the chest, and the walls go out until there are none.
  sky(V, t0, sec) {
    V.to('near', t0, t0 + 4, 0.7);
    V.to('near', t0 + sec * 0.15, t0 + sec * 0.6, 0);
    V.to('fifths', t0 + sec * 0.1, t0 + sec * 0.6, 0.72);
    V.to('fifthshi', t0 + sec * 0.3, t0 + sec * 0.85, 0.5);
    V.to('ground', t0, t0 + sec * 0.4, 0.4);
    let i = 0;
    return [(t, u) => { if (u > 0.1) V.note('harp', ["P", "R'", "G'", "D", "N'", "M'"][i++ % 6], t, 0.26, (V.rnd() * 2 - 1) * clamp(u * 1.6)); return t + 6 + V.rnd() * 5; },
      (t, u) => { V.side('fifthshi', t, t + 12, 0.7 * u); V.side('fifthshi', t + 12, t + 24, -0.7 * u); return t + 24; }];
  },
  // The universe within: great slow voices, one world after another, and far lights.
  within(V, t0) {
    V.to('pow', t0, t0 + 8, 0.24);
    let i = 0;
    let at = 0;
    return [
      (t) => { const c = [0, 1, 2, 1][i++ % 4]; breatheIn(V, `men${c + 1}`, t, 17, 0.7); breatheIn(V, `women${c + 1}`, t + 4, 15, 0.52); V.shot('gong', t, 0.24); return t + 13; },
      (t) => { const k = w("P' g' S' R' b P' S'' g' R' S'")[at++ % 10]; const p = V.rnd() * 1.6 - 0.8; V.note('harp', k, t, 0.24, p); V.note('harp', k, t + 0.42, 0.1, -p); return t + [2.2, 2.2, 5, 2.2, 6][at % 5]; },
    ];
  },
  // The body of light: bowls that open into voices.
  light(V, t0) {
    V.to('ground', t0, t0 + 6, 0.4);
    let i = 0;
    return [(t, u) => { const c = [0, 2, 1, 3][i++ % 4]; V.shot('bowl', t, 0.42 - 0.16 * u, { rate: [1, 5 / 6, 4 / 3, 3 / 4][c] }); breatheIn(V, `crown${c + 1}`, t, 16, 0.6); breatheIn(V, `halo${c + 1}`, t + 3, 14, 0.36 + 0.1 * u); breatheIn(V, `open${c + 1}`, t, 15, 0.42 - 0.2 * u); sing(V, 'flute', t + 3, 1.7, [[[0, "G'"], [2, 'P', 0.8]], [[0, "m'"], [1, "G'"], [2, "R'", 0.8]], [[0, "D"], [2, "G'", 0.8]], [[0, "R'"], [1, 'N'], [2, "P", 0.8]]][c], 0.2); return t + 12.5; }];
  },
  // The sound that nobody strikes.
  sumiran(V, t0, sec) {
    V.to('naam1', t0, t0 + 4, 1.9);
    V.to('naam2', t0, t0 + 5, 1.8);
    V.to('naam3', t0, t0 + 6, 0.9);
    V.to('naam1', t0 + 7, t0 + sec, 1.2);
    V.to('naam2', t0 + 7, t0 + sec, 0.8);
    V.to('naam3', t0 + 7, t0 + sec, 2);
    return [];
  },
  // Surya Namaskar: a walking pulse, a harp that turns, and a round that climbs and comes home.
  yoga(V, t0, sec, { n, of }) {
    const beat = 0.5;
    let i = 0;
    return [(t, u) => {
      const bar = Math.floor(i / 8);
      const c = u > 0.86 ? 0 : [0, 2, 1, 3][bar % 4];
      if (i % 32 === 0 && i && (1 - u) * sec > 17) sing(V, 'flute', t, beat, [[0, "P"], [2, "S'"], [4, "G'"], [8, "D"], [12, "m'"], [14, "G'"], [16, "R'"], [20, "S'"], [24, "P"], [28, "R'"]], 0.3);
      const lift = Math.sin(Math.PI * clamp(u * 1.05)) * 0.7 + (0.3 * n) / of;
      if (i % 8 === 0) {
        four('open').forEach((x, j) => V.to(x, t, t + 1.4, j === c ? 0.42 + 0.24 * lift : 0));
        four('crown').forEach((x, j) => V.to(x, t, t + 2, j === c ? 0.44 * lift : 0));
        V.shot('bass', t, 0.4, { rate: [1, 5 / 6, 4 / 3, 3 / 4][c] });
      }
      if (i % 4 === 0) V.shot('heart', t, 0.3 + 0.16 * lift);
      if (i % 8 === 6 && lift > 0.5) V.shot('tap', t, 0.1, { side: 0.3 });
      V.note('harp', UP[c][[0, 2, 3, 1, 4, 2, 3, 1][i % 8]], t, i % 8 ? 0.2 + 0.1 * lift : 0.36, [-0.4, 0.2, 0.4, -0.2][i % 4]);
      i += 1;
      return t + beat;
    }];
  },
  // Ritual: a great bowl is struck and a hall sings Om from it: the mouth opens, rounds and closes, and the silence after is the fourth part.
  ritual(V, t0) {
    V.to('ground', t0, t0 + 5, 0.36);
    return [(t, u) => {
      V.shot('gong', t, 0.5);
      V.shot('bowlhi', t + 0.02, 0.16);
      V.to('om_a', t + 0.3, t + 2.6, 0.95); V.to('om_a', t + 3.2, t + 5.6, 0);
      V.to('om_u', t + 2.8, t + 5.4, 0.95); V.to('om_u', t + 6.6, t + 9, 0);
      V.to('om_m', t + 6, t + 9, 0.9); V.to('om_m', t + 9.6, t + 14, 0);
      breatheIn(V, 'women1', t + 3, 9, 0.12 + 0.22 * u);
      V.to('halo1', t + 6, t + 10, 0.2 + 0.1 * u); V.to('halo1', t + 11, t + 16, 0.04);
      return t + 16;
    }];
  },
  // Bhakti: a slow six-beat sway, harmonium and santoor, and hands that join when the heart is warm.
  bhajan(V, t0) {
    const beat = 0.4;
    let i = 0;
    const tune = [w("P S' R' G'"), w("G' R' S' D"), w("D S' m' G'"), w("R' P' m' R'")];
    return [(t, u) => {
      const bar = Math.floor(i / 6);
      const c = [0, 1, 2, 3][Math.floor(bar / 2) % 4];
      const b = i % 6;
      if (i % 12 === 0) four('reed').forEach((x, j) => V.to(x, t, t + 1, j === c ? 0.62 : 0));
      if (i % 12 === 0) V.to('ground', t, t + 2, 0.4);
      if (b === 0) V.shot('bass', t, 0.36, { rate: [1, 5 / 6, 2 / 3, 3 / 4][c] });
      if (u > 0.12) { if (b === 0) V.shot('dha', t, 0.4); if (b === 3) V.shot('dha', t, 0.24, { rate: 1.12 }); if ([2, 4, 5].includes(b)) V.shot('tin', t, 0.12, { side: 0.25 }); }
      V.note('santoor', UP[c][[0, 2, 3, 1, 3, 2][b]], t, b ? 0.17 : 0.26, [-0.35, 0.1, 0.35][b % 3]);
      if (u > 0.3 && b % 3 === 0) { V.note('flute', tune[c][(bar % 2) * 2 + b / 3], t, 0.4, -0.1); V.note('harp', tune[c][(bar % 2) * 2 + b / 3], t, 0.24, 0.15); }
      if (u > 0.45 && i % 12 === 0) four('crown').forEach((x, j) => V.to(x, t, t + 2, j === c ? 0.4 : 0));
      i += 1;
      return t + beat;
    }];
  },
  timer(V, t0) {
    let i = 0;
    let c = 0;
    let k = 0;
    return [(t) => { c = [0, 2, 1, 2][i++ % 4]; four('open').forEach((x, j) => V.to(x, t, t + 3, j === c ? 0.42 : 0)); return t + 10; },
      (t) => { V.note('harp', UP[c][[0, 2, 4, 3, 1, 3][k++ % 6]], t, 0.26, 0.4 * Math.sin(k)); return t + (k % 6 ? 1.25 : 3.75); }];
  },
};

/* ---- on the clock ---- */
// Each of these gives back `until(t)`, which hands out all that is due before `t`. Called again and again, a little ahead of time.
function queue() {
  let live = [];
  const add = (t, go) => live.push([t, go]);
  return {
    add,
    // What a world does by itself, each part of it saying when it is due next.
    events(doing, at, sec, on = () => true) {
      for (const go of doing) {
        const run = (t) => {
          if (!on() || t > at + sec - 2.5) return;
          const then = go(t, (t - at) / sec);
          if (then < at + sec) add(then, () => run(then));
        };
        run(at);
      }
    },
    until(t) {
      for (;;) {
        live.sort((a, b) => a[0] - b[0]);
        if (!live.length || live[0][0] >= t) return;
        live.shift()[1]();
      }
    },
  };
}

// A piece of music is written `world.design`, such as `tide.1`.
const split = (piece) => {
  const [key, d] = String(piece).split('.');
  return WORLDS[key] && d ? [key, Number(d)] : null;
};
export const isPiece = (bed) => !!split(bed);
export const isPieceOf = (bed, id) => split(bed)?.[0] === id;
export const levelOf = (id, design) => LEVEL[id]?.[design] ?? 1;
export const pieceLevel = (bed) => levelOf(...split(bed));
const world = ([key, d]) => (d ? PIECES[key][d - 1] : WORLDS[key]);
// One piece, alone or behind something else, for `sec` seconds.
export function playPiece(V, bed, zero, sec) {
  const q = queue();
  q.events(world(split(bed))(V, zero, sec, { n: 1, of: 1 }), zero, sec);
  return q;
}

const OWN = { 'nadi.0': 'nadi', 'matrika.1': 'matrika' }; // these two are worlds of their own (breaths.js)
const LOOK = { nadi: 'turn', matrika: 'matrika', custom: 'own', even: 'both' };
const FIFTHS = w("P, S P S' P' S''");
// Over other music the practice keeps its air, its bells, its drums and its climbing voice, and gives up its own chords.
const onlySigns = (V) => ({ rnd: V.rnd, side: (...a) => V.side(...a), glide: (...a) => V.glide(...a), note: (...a) => V.note(...a), pick: (...a) => V.pick(...a), to: (n, ...a) => /^(air|b_|moonline$|sunline$|chant$|singer|bow$|serpent|pow$)/.test(n) && V.to(n, ...a), all() {}, hush() {}, shot: (n, ...a) => n !== 'bass' && V.shot(n, ...a) });
// The whole sound of one practice. `id` and `design` say which one. `plain`: something else plays behind it, or nothing does.
// `piece`: the music a sitting is made of. `opening`: the whole sitting begins here.
export function score(own, steps, zero, { id, design = 0, plain = false, piece = null, opening = false }) {
  const V = plain ? onlySigns(own) : own;
  const starts = [];
  let sum = 0;
  for (const s of steps) { starts.push(sum); sum += s.sec; }
  let next = 0;
  let over = false;
  const q = queue();
  const quiet = plain ? { ...V, note() {} } : V;
  const held = steps.some((s) => s.k === 'hold');
  const realm = OWN[`${id}.${design}`];
  const look = CALM[LOOK[id]]?.[design];
  const L = look && { ...look, side: steps.some((s) => s.side && s.side !== 'both'), ...(plain && { walk: Array(4).fill(FIFTHS), flute: 0, reed: null, plain: true }) };
  function give(i) {
    const s = steps[i];
    const at = zero + starts[i];
    const end = at + s.sec;
    if (s.k === 'settle') {
      if (!i && opening) V.shot('bowl', at, 0.5);
      V.to('ground', at, at + Math.min(4, s.sec), 0.42);
      if (s.sec > 4) for (const n of [3, 2, 1]) { V.shot('heart', end - n, 0.5 - n * 0.09); V.shot('beat', end - n, 0.44 - n * 0.06); }
    }
    if (realm && breathing(V, realm, s, at, { then: steps[i + 1], plain })) { /* it has sounded */ } else if (['in', 'hold', 'out', 'empty'].includes(s.k)) calm(V, s, at, { total: s.of, L, held });
    if (s.k === 'fast') {
      const len = s.in + s.out;
      V.to('ground', at, at + 1, 0.5);
      for (let n = 0; n < s.reps; n++) q.add(at + n * len, () => (design ? FAST[id][design - 1] : FASTS[id])(quiet, s, at + n * len, n, s.reps > 1 ? n / (s.reps - 1) : 1));
      q.add(end, () => bloom(V, end, steps[i + 1]?.k === 'rest' ? steps[i + 1].sec : 9));
    }
    if (s.k === 'rest' && s.sec > 5 && !realm) for (const n of [3, 2, 1]) V.shot('heart', end - n, 0.5 - n * 0.09);
    if ((s.k === 'sit' || s.k === 'round') && piece) q.events(world(split(piece))(V, at, s.sec, { n: s.n || 1, of: s.of || 1 }), at, s.sec, () => !over);
    // It is over: three notes home, one chord, and that is followed down into silence.
    if (i === steps.length - 1) {
      q.add(end, () => {
        over = true;
        if (realm) return home(V, end, realm);
        if (s.k !== 'fast') {
          V.hush(end, end + 2.5, ['open1', 'ground']);
          V.to('open1', end, end + 1.4, 0.55);
          V.to('ground', end, end + 1.4, 0.55);
          ["P'", "G'", "S'"].forEach((k, j) => V.note('harp', k, end + j * 0.62, 0.42 + 0.04 * j));
          V.shot('bowl', end + 1.9, 0.44);
        }
        V.to('open1', end + 3, end + 11, 0);
        V.to('ground', end + 4, end + 12, 0);
        V.hush(end + 9, end + 12, ['open1', 'ground']);
      });
    }
  }
  return {
    until(t) {
      while (next < steps.length && zero + starts[next] < t) give(next++);
      q.until(t);
    },
  };
}

// Which files are needed, found by playing it all to nobody.
function asked(play) {
  const out = new Set();
  const take = (name) => out.add(name);
  play({ rnd: Math.random, to: take, glide: take, note: take, pick: take, shot: take, all: (names) => names.forEach(take), side() {}, hush() {} }).until(1e7);
  return [...out];
}
const LONG_ENOUGH = 240; // by then all that sounds in a long sitting has been heard once
export const needsOf = (steps, how) => asked((spy) => score(spy, steps.map((s) => (['sit', 'round'].includes(s.k) ? { ...s, sec: Math.min(s.sec, LONG_ENOUGH) } : s)), 0, how));
export const needsOfPiece = (bed) => asked((spy) => playPiece(spy, bed, 0, LONG_ENOUGH));
