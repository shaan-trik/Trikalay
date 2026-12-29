// The second and the third sound design of every practice. The first ones are written out in score.js.
// 1 is strings and air. 2 is the voice: singers, bows, halls. 3 is the hand: piano, veena, glass and skin drums.
import { DARK, DAWN, DUSK, UP, breatheIn, four, octave, puff, sing, w } from './voices.js';

/* ---- calm breath ---- */
// form   steps: the notes climb like a ladder.  glide: one voice climbs, without steps.  phrase: a slow tune over a drum, a beat to a second
// strings, voice: [left or both, right]
const men = ['men1', 'men2', 'men3', 'men1'];
const women = ['women1', 'women2', 'women3', 'women1'];
const glassy = ['halo1', 'halo1', 'halo4', 'halo1'];
const base = { form: 'steps', strings: ['harp', 'santoor'], beat: 'beat' };
export const CALM = {
  turn: [
    { ...base, low: four('open'), high: four('crown'), halo: four('halo'), walk: UP, side: true },
    { ...base, form: 'glide', voice: ['singer', 'bow'], strings: ['glass', 'veena'], touch: [0.8, 0.8], low: four('dusk'), high: women, halo: glassy, walk: DUSK, side: true, deep: true, on: 0.72, reed: 'cello' },
    { ...base, form: 'phrase', strings: ['piano', 'veena'], touch: [1, 0.85], beat: 'frame', low: four('dawn'), high: ['fifthshi', 'fifthshi', 'fifthshi', 'fifthshi'], halo: glassy, walk: DAWN, side: true, on: 0.9, deep: true },
  ],
  matrika: [
    { ...base, low: men, high: women, halo: glassy, walk: DARK, on: 1.15, deep: true },
    { ...base, form: 'glide', voice: ['singer', 'singer'], strings: ['glass', 'glass'], low: ['om_a', 'om_a', 'om_a', 'om_a'], high: ['om_u', 'om_u', 'om_u', 'om_u'], halo: ['om_m', 'om_m', 'om_m', 'om_m'], walk: Array(4).fill(w("S P S' P' S''")), on: 0.95, flat: true, bell: 'bowlhi' },
    { ...base, form: 'phrase', strings: ['veena', 'veena'], touch: [0.9, 0.9], beat: 'frame', low: four('dusk'), high: women, halo: glassy, walk: DUSK, deep: true, reed: 'cello', flute: 0.24 },
  ],
  both: [
    { ...base, low: four('open'), high: four('crown'), halo: four('halo'), walk: UP, flute: 0.34 },
    { ...base, form: 'glide', voice: ['bow', 'bow'], strings: ['harp', 'harp'], low: four('dusk'), high: men, halo: glassy, walk: DUSK, deep: true, on: 0.75, flute: 0.4, reed: 'cello' },
    { ...base, strings: ['piano', 'piano'], low: four('dawn'), high: four('crown'), halo: four('halo'), walk: UP, on: 0.8 },
  ],
  own: [
    { ...base, low: four('open'), high: four('crown'), halo: four('halo'), walk: UP, flute: 0.34 },
    { ...base, form: 'glide', voice: ['singer', 'singer'], strings: ['harp', 'harp'], low: four('open'), high: four('crown'), halo: four('halo'), walk: UP, on: 0.8 },
    { ...base, form: 'phrase', strings: ['glass', 'glass'], touch: [0.9, 0.9], low: four('dawn'), high: ['fifths', 'fifths', 'fifths', 'fifths'], halo: glassy, walk: DAWN, on: 0.9, deep: true },
  ],
};

/* ---- fast breath ---- */
// When the breath goes in and when it goes out within one stroke.
const timesOf = (s, t) => (s.way === 'pranoday' ? { out: t, in: t + s.out } : s.in ? { in: t, out: t + s.in } : { out: t, in: null });
const lead = (V, names, on, t, v, sec = 0.8) => names.forEach((x, i) => V.to(x, t, t + sec, i === on ? v : 0));
const ROOTS = [1, 4 / 5, 2 / 3, 3 / 4];
// A crowd breathes with the person: each breath out is a shout without a word, over one great drum.
const crowd = ({ low, high, walk, hit = 'boom', rate = 1, bell = 'glass', per = 8, voice = 'singer' }) => (V, s, t, n, k) => {
  const at = timesOf(s, t);
  const slow = Math.max(s.in, s.out) > 1.4;
  const c = Math.floor(n / (slow ? 1 : per)) % low.length;
  const [a, b] = [low[c], high[c % high.length]];
  low.forEach((x, i) => i !== c && x !== a && V.to(x, t, t + 0.3, 0));
  high.forEach((x) => x !== b && V.to(x, t, t + 0.3, 0));
  if (at.in != null && s.in) {
    puff(V, at.in, s.in, 0.3 + 0.2 * k);
    V.note(bell, walk[c % 4][slow ? 2 : n % 5], at.in, 0.3 + 0.1 * k, n % 2 ? 0.4 : -0.4);
    if (slow) { V.glide(voice, at.in, at.in + s.in, 2); V.to(voice, at.in, at.in + s.in * 0.8, 0.6); V.to(b, at.in, at.in + s.in, 0.3 + 0.35 * k); }
  }
  puff(V, at.out, s.out, 0.75 + 0.35 * k);
  V.shot(hit, at.out, 0.44 + 0.16 * k, { rate });
  V.to(a, at.out, at.out + Math.min(0.12, s.out * 0.25), 0.75 + 0.3 * k);
  V.to(a, at.out + s.out * 0.4, at.out + s.out * 0.96, 0.16 + 0.12 * k);
  if (slow) {
    V.glide(voice, at.out, at.out + s.out * 0.95, 1);
    V.to(voice, at.out + s.out * 0.1, at.out + s.out * 0.95, 0.08);
    V.to(b, at.out, at.out + s.out * 0.7, 0.05);
  } else if (k > 0.35) { V.to(b, at.out, at.out + 0.12, 0.55 * k); V.to(b, at.out + s.out * 0.45, at.out + s.out * 0.96, 0.12); }
};
// Hands: a riff on strings and a pair of drums, which adds one more player as the round grows.
const hands = ({ on, walk, pad, row = [0, 2, 1, 3, 2, 4, 3, 1], big = 'dha', small = 'tin', per = 8 }) => (V, s, t, n, k) => {
  const at = timesOf(s, t);
  const slow = Math.max(s.in, s.out) > 1.4;
  const c = Math.floor(n / (slow ? 1 : per)) % 4;
  if (slow || n % per === 0) lead(V, four(pad), c, t, 0.4 + 0.3 * k);
  if (s.in) puff(V, at.in, s.in, 0.3 + 0.2 * k);
  puff(V, at.out, s.out, 0.75 + 0.3 * k);
  V.shot(big, at.out, 0.46 + 0.14 * k);
  if (slow || n % 4 === 0) V.shot('bass', at.out, 0.34 + 0.1 * k, { rate: ROOTS[c] });
  if (slow) { // a run up with the breath in, a run down with the breath out
    const up = [...walk[c], octave(walk[c][2], 1)];
    up.forEach((x, i) => V.note(on, x, at.in + (s.in * i) / 6, 0.34 + 0.05 * i, -0.4 + 0.16 * i));
    up.toReversed().forEach((x, i) => V.note(on, x, at.out + (s.out * i) / 6, 0.5 - 0.03 * i, 0.4 - 0.16 * i));
    for (let i = 1; i < s.out; i++) V.shot(small, at.out + i, 0.2);
    return;
  }
  const x = walk[c][row[n % 8]];
  V.note(on, x, at.out, 0.4 + 0.12 * k, n % 2 ? 0.35 : -0.35, 1.3);
  if (s.in) { V.shot(small, at.in, 0.22 + 0.1 * k, { side: 0.25 }); V.note(on, walk[c][row[(n + 3) % 8]], at.in, 0.28 + 0.1 * k, n % 2 ? -0.35 : 0.35, 1.3); }
  if (k > 0.4) { const half = (s.in ? at.out + s.out / 2 : t + s.out / 2); V.shot(small, half, 0.16 * k, { side: -0.25, rate: 1.12 }); if (k > 0.65) V.note(on, octave(x, 1), half, 0.24 * k, 0, 1.3); }
};
export const FAST = {
  bhastrika: [crowd({ low: men.slice(0, 3), high: women.slice(0, 3), walk: DARK }), hands({ on: 'veena', walk: DUSK, pad: 'dusk', row: [0, 0, 2, 0, 3, 2, 1, 2] })],
  kapalbhati: [crowd({ low: four('open'), high: four('crown'), walk: UP, hit: 'thud', rate: 1.05 }), hands({ on: 'piano', walk: DAWN, pad: 'dawn', big: 'frame', small: 'brush' })],
  naag: [crowd({ low: four('dusk'), high: women, walk: DUSK, voice: 'bow', hit: 'frame', bell: 'veena' }), hands({ on: 'santoor', walk: DARK, pad: 'dusk' })],
  pranoday: [crowd({ low: four('dawn'), high: four('crown'), walk: DAWN, voice: 'singer', hit: 'boom' }), hands({ on: 'piano', walk: UP, pad: 'open', big: 'frame', small: 'brush' })],
  own: [crowd({ low: four('dusk'), high: women, walk: DUSK, per: 4 }), hands({ on: 'veena', walk: UP, pad: 'open', per: 4 })],
};

/* ---- sitting ---- */
// A piece in slow bars. Each bar has one chord; what sounds in it is written in beats.
// still: voices that never stop [name, loudness].  tune: one line for each chord.  pat: a turning figure.  hits: drums and bowls.  far: notes that come when they like
const piece = ({ pads, high, order = [0, 2, 1, 3], bar, pv = 0.6, hv = 0.35, swell = true, still = [], walk = UP, tune, pat, hits = [], far, inward = 0 }) => (V, t0, sec) => {
  still.forEach(([n, v], i) => V.to(n, t0, t0 + 5 + 2 * i, v));
  const end = t0 + sec - 0.8;
  let i = 0;
  const go = [];
  if (pads || tune || pat || hits.length) go.push((t, u) => {
    const c = order[i % order.length];
    const less = 1 - inward * u;
    const put = (at, f) => at < end && f(at);
    if (pads) {
      if (swell) breatheIn(V, pads[c], t, bar * 1.12, pv * less, pv * 0.12);
      else pads.forEach((x, j) => (j === c || x !== pads[c]) && V.to(x, t, t + Math.min(1.6, bar / 3), j === c ? pv * less : 0));
    }
    if (high) { if (swell) breatheIn(V, high[c % high.length], t + bar * 0.2, bar * 0.8, hv); else if (u > 0.3) high.forEach((x, j) => V.to(x, t, t + 2, j === c ? hv : 0)); }
    if (tune && i % (tune.every || 1) === (tune.from || 0)) tune.lines[c].forEach(([b, k, l = 1], j) => put(t + b * tune.beat, (at) => { V.note(tune.on, k, at, tune.v * l * less, j % 2 ? 0.14 : -0.14); if (tune.echo) V.note(tune.on, k, at + tune.echo, tune.v * l * 0.25, j % 2 ? -0.6 : 0.6); }));
    if (pat && u >= (pat.from || 0)) for (let b = 0; b * pat.beat < bar - 0.01; b++) { const k = pat.row[b % pat.row.length]; if (k != null) put(t + b * pat.beat, (at) => V.note(pat.on, k > 4 ? octave(walk[c][k - 3], 1) : walk[c][k], at, pat.v * (b % pat.row.length ? 0.75 : 1) * less, [-0.4, 0.2, 0.4, -0.2][b % 4])); }
    for (const { on, at: beats, beat, v, rate, root, from = 0 } of hits) if (u >= from) beats.forEach((b, j) => put(t + b * beat, (at) => V.shot(on, at, v * (j ? 0.7 : 1), { rate: root ? ROOTS[c] : rate || 1, side: j % 2 ? 0.2 : 0 })));
    i += 1;
    return t + bar;
  });
  if (far) { let j = 0; go.push((t) => { const p = V.rnd() * 1.5 - 0.75; if (j) { const k = far.keys[(j * 7 + Math.floor(V.rnd() * 3)) % far.keys.length]; V.note(far.on, k, t, far.v, p); V.note(far.on, k, t + 0.5, far.v * 0.35, -p); } j += 1; return t + far.gap[0] + V.rnd() * (far.gap[1] - far.gap[0]); }); }
  return go;
};
const tune = (on, beat, v, lines, more = {}) => ({ on, beat, v, lines, ...more });
const [open, crown, halo, dusk, dawn, reed] = ['open', 'crown', 'halo', 'dusk', 'dawn', 'reed'].map(four);
const EVENING = [[[0, 'P'], [2, "g'"], [4, "R'"]], [[0, "S'"], [3, 'd']], [[0, "m'"], [2, "g'"], [4, "S'"]], [[0, "R'"], [2, 'n'], [4, 'P']]];
const MORNING = [[[0, "R'"], [3, 'P']], [[0, "S'"], [2, "m'"]], [[0, "P'"], [2, "R'"]], [[0, "S'"], [3, 'm']]];
const LULLABY = [[[0, "P'"], [2, "G'"], [3, "S'"]], [[0, "G'"], [2, "S'"], [3, 'D']], [[0, "D"], [2, "S'"], [3, "m'"]], [[0, "R'"], [2, 'P'], [3, "R'"]]];
export const PIECES = {
  tide: [
    piece({ pads: dusk, high: women, order: [0, 2, 1, 0], bar: 14, pv: 0.62, hv: 0.2, inward: 0.35, walk: DUSK, tune: tune('cello', 1.5, 0.34, EVENING), far: { on: 'glass', keys: w("S' P' g'"), v: 0.2, gap: [9, 14] } }),
    piece({ pads: dawn, high: halo, order: [0, 1, 0, 3], bar: 12, pv: 0.7, hv: 0.26, inward: 0.35, walk: DAWN, tune: tune('piano', 1.6, 0.42, MORNING, { echo: 0.8 }) }),
  ],
  jyoti: [
    piece({ still: [['flame', 0.3], ['singer', 0.2]], pads: open, bar: 12, pv: 0.42, tune: tune('glass', 1.2, 0.34, LULLABY, { echo: 0.6 }), hits: [{ on: 'bowlhi', at: [0], beat: 1, v: 0.14 }] }),
    piece({ still: [['flame', 0.34]], pads: dusk, bar: 9, pv: 0.4, order: [0, 1, 2, 3], walk: DUSK, pat: { on: 'piano', row: [0, 2, 3, 4, 3, 2], beat: 0.75, v: 0.34 }, tune: tune('cello', 0.75, 0.26, EVENING, { every: 2, from: 1 }) }),
  ],
  sky: [
    piece({ still: [['fifthshi', 0.42], ['fifths', 0.42]], pads: dawn, bar: 16, pv: 0.4, far: { on: 'glass', keys: w("P' R' S'' P S' R''"), v: 0.32, gap: [2.5, 6] } }),
    piece({ still: [['fifths', 0.6]], high: crown, bar: 15, hv: 0.4, order: [0, 2, 0, 3], tune: tune('cello', 2.2, 0.36, [[[0, 'P'], [2, "S'"]], [[0, "D"], [2, 'S']], [[0, "S'"], [2, 'D']], [[0, "R'"], [2, 'P']]]), far: { on: 'veena', keys: w("S P S' R' P' D"), v: 0.22, gap: [6, 11] } }),
  ],
  sumiran: [
    piece({ still: [['near', 0.9], ['flame', 0.5], ['fifths', 0.4], ['naam3', 0.6]] }),
    piece({ still: [['om_m', 0.9], ['warm', 0.5], ['naam2', 0.9], ['fifthshi', 0.25]] }),
  ],
  light: [
    piece({ pads: ['om_u', 'men2', 'om_u', 'men3'], high: women, bar: 14, order: [0, 1, 2, 3], pv: 0.6, hv: 0.36, tune: tune('glass', 1.4, 0.34, EVENING, { echo: 0.7 }), hits: [{ on: 'gong', at: [0], beat: 1, v: 0.22 }] }),
    piece({ pads: open, high: crown, bar: 10, pv: 0.5, hv: 0.35, pat: { on: 'piano', row: [0, 2, 3, null, 4, 3, null, null], beat: 1.25, v: 0.4 }, tune: tune('flute', 1.25, 0.2, LULLABY, { every: 2, from: 1 }) }),
  ],
  within: [
    piece({ still: [['fifths', 0.5]], pads: dusk, bar: 17, pv: 0.5, order: [0, 1, 2, 0], hits: [{ on: 'gong', at: [0], beat: 1, v: 0.26 }], far: { on: 'veena', keys: w("S g P S' g' P' R'"), v: 0.34, gap: [2.8, 7] }, tune: tune('cello', 2.4, 0.26, EVENING, { every: 2, from: 1 }) }),
    piece({ still: [['pow', 0.18]], pads: ['om_a', 'om_u', 'om_a', 'om_u'], high: women.slice(0, 1).concat('women1', 'women1', 'women1'), bar: 15, pv: 0.6, hv: 0.3, far: { on: 'glass', keys: w("P' g' S'' R' g'' S' P''"), v: 0.24, gap: [0.8, 3.2] }, hits: [{ on: 'heart', at: [0, 0.4], beat: 1, v: 0.4 }] }),
  ],
  yoga: [
    piece({ swell: false, pads: dusk, high: women, bar: 4.8, order: [0, 1, 2, 3], pv: 0.46, hv: 0.22, walk: DUSK, pat: { on: 'veena', row: [0, 2, 3, 2, 4, 3, 1, 2], beat: 0.6, v: 0.36 }, tune: tune('flute', 0.6, 0.28, [[[0, "g'"], [4, 'P']], [[0, "S'"], [4, "g'"]], [[0, "d'"], [4, "m'"]], [[0, "R'"], [4, 'n']]], { every: 2 }), hits: [{ on: 'frame', at: [0, 3, 4, 6], beat: 0.6, v: 0.34, from: 0.08 }, { on: 'brush', at: [2, 5, 7], beat: 0.6, v: 0.12, from: 0.3 }, { on: 'bass', at: [0], beat: 1, v: 0.32, root: true }] }),
    piece({ swell: false, pads: open, high: crown, bar: 4, pv: 0.4, hv: 0.26, pat: { on: 'piano', row: [0, 2, 3, 4, 5, 4, 3, 2], beat: 0.5, v: 0.36 }, tune: tune('cello', 1, 0.3, [[[0, 'P'], [2, "S'"]], [[0, "D"], [2, 'G']], [[0, "D"], [2, "m"]], [[0, "R'"], [2, 'P']]], { every: 2, from: 1 }), hits: [{ on: 'brush', at: [1, 3], beat: 1, v: 0.14, from: 0.25 }, { on: 'bass', at: [0], beat: 1, v: 0.34, root: true }] }),
  ],
  ritual: [
    piece({ still: [['ground', 0.4]], pads: ['men1', 'men2', 'men3', 'men1'], high: women, bar: 12, order: [0, 1, 2, 0], pv: 0.78, hv: 0.3, hits: [{ on: 'bowl', at: [0], beat: 1, v: 0.4 }, { on: 'bowlhi', at: [6], beat: 1, v: 0.2 }, { on: 'frame', at: [0, 3, 6, 9], beat: 1, v: 0.3, from: 0.2 }], far: { on: 'glass', keys: w("S' P' g'"), v: 0.18, gap: [4, 8] } }),
    piece({ still: [['pow', 0.26]], pads: dusk, bar: 11, order: [0, 2, 1, 3], pv: 0.45, walk: DUSK, tune: tune('veena', 0.9, 0.42, [[[0, 'S'], [1, 'g'], [2, 'P'], [4, "S'"], [7, 'P']], [[0, "S'"], [1, 'd'], [2, 'g'], [5, 'S']], [[0, 'm'], [1, 'd'], [2, "S'"], [4, "m'"], [7, "S'"]], [[0, "R'"], [2, 'n'], [3, 'P'], [6, 'R']]]), hits: [{ on: 'gong', at: [0], beat: 1, v: 0.24 }, { on: 'heart', at: [4, 4.4], beat: 1, v: 0.4 }] }),
  ],
  bhajan: [
    piece({ swell: false, pads: open, high: crown, bar: 5.6, pv: 0.44, hv: 0.34, pat: { on: 'piano', row: [0, null, 2, 3, 1, null, 3, 2], beat: 0.7, v: 0.4 }, tune: tune('cello', 0.7, 0.4, [[[0, "G'"], [3, "R'"], [4, "S'"]], [[0, "S'"], [3, 'D'], [4, 'G']], [[0, "D"], [3, "S'"], [4, "m'"]], [[0, "R'"], [3, "S'"], [4, 'P']]]), hits: [{ on: 'frame', at: [0, 4], beat: 0.7, v: 0.26, from: 0.15 }, { on: 'brush', at: [2, 6], beat: 0.7, v: 0.12, from: 0.35 }, { on: 'bass', at: [0], beat: 1, v: 0.32, root: true }] }),
    piece({ swell: false, pads: reed, high: crown, bar: 3.2, pv: 0.5, hv: 0.3, pat: { on: 'veena', row: [0, 2, 3, 2, 4, 2, 3, 1], beat: 0.4, v: 0.26 }, tune: tune('flute', 0.4, 0.38, [[[0, "S'"], [2, "R'"], [4, "G'"]], [[0, "G'"], [3, "R'"], [4, "S'"]], [[0, "m'"], [3, "G'"], [4, "D"]], [[0, "R'"], [2, "G'"], [4, "R'"]]]), hits: [{ on: 'dha', at: [0, 3, 4, 6], beat: 0.4, v: 0.36, from: 0.12 }, { on: 'tin', at: [2, 5, 7], beat: 0.4, v: 0.13, from: 0.2 }, { on: 'bass', at: [0], beat: 1, v: 0.3, root: true }] }),
  ],
  timer: [
    piece({ pads: dawn, bar: 10, pv: 0.42, pat: { on: 'piano', row: [0, 3, 2, 4, null, 3, null, null], beat: 1.25, v: 0.42 }, walk: DAWN }),
    piece({ swell: false, pads: open, bar: 4.8, pv: 0.34, pat: { on: 'veena', row: [0, 2, 1, 3, 2, 4, null, 2], beat: 0.6, v: 0.28 }, hits: [{ on: 'brush', at: [2, 6], beat: 0.6, v: 0.12 }, { on: 'heart', at: [0], beat: 1, v: 0.32 }] }),
  ],
};

// Evened by measure, so that no design wins only by being louder.
export const LEVEL = {"bhajan": [0.99, 1.16, 1.0], "bhastrika": [1.04, 1.0, 0.81], "custom": [0.94, 1.12, 1.0], "even": [0.92, 1.15, 1.0], "jyoti": [1.0, 1.12, 0.93], "kapalbhati": [1.0, 1.02, 0.64], "light": [0.9, 1.0, 1.01], "matrika": [0.97, 0.91, 1.0], "naag": [1.0, 1.12, 0.95], "nadi": [0.84, 0.89, 0.83], "own": [1.0, 1.08, 0.94], "pranoday": [0.89, 1.24, 0.87], "ritual": [0.99, 1.0, 1.2], "sky": [1.0, 0.98, 1.0], "sumiran": [0.76, 1.0, 1.12], "tide": [1.02, 0.95, 1.0], "timer": [1.0, 1.02, 0.95], "within": [0.97, 1.0, 1.06], "yoga": [0.85, 1.0, 1.07]};
