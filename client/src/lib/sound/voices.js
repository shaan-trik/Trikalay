// The sound of a practice. A few long voices sound all the time, and the breath only opens and closes them, so the sound
// is the person's own breath and has no seam in it. Everything is in one key, and every breath is one musical phrase.
const JUST = { S: 1, r: 16 / 15, R: 9 / 8, g: 6 / 5, G: 5 / 4, m: 4 / 3, M: 45 / 32, P: 3 / 2, d: 8 / 5, D: 5 / 3, n: 9 / 5, b: 16 / 9, N: 15 / 8 };
const SA = 130.81;
export const hz = (k) => SA * JUST[k[0]] * 2 ** ((k.split("'").length - 1) - (k.split(',').length - 1));
const BASES = [98.11, 130.81, 163.5, 207.6, 261.62, 329.6, 415.3, 523.2, 659.3, 830.6];
const LONG = { fifths: 17, fifthshi: 19, near: 13, warm: 15, flame: 11, naam1: 45, naam2: 59, naam3: 71, b_low: 7, b_hi: 7, moonline: 6, sunline: 6, chant: 6, ...Object.fromEntries(['b_mid', 'moonpad', 'sunpad', 'silver', 'gold', 'nada1', 'nada2', 'crown', 'aapad', 'mmpad', 'haapad'].map((n) => [n, 8])) };
const CELL = { moonstr: 2.8, sunstr: 2.6, kansa: 2.8, vowels: 3 }; // seconds of each sound in a row of them // seconds in a loop, else 12
const w = (s) => s.split(' ');
// Four chords that share their Sa and always want to go on, so one breath leads to the next. The last one is home.
const UP = [w("S G P S' G'"), w("D, S G D S'"), w("m, S m D S'"), w("P, R P S' R'")];
const DUSK = [w("S g P S' g'"), w("d, S g d S'"), w("m, S m d S'"), w("P, R P n R'")]; // a minor evening
const DAWN = [w("S P S' R' P'"), w("m, S m S' m'"), w("P, R P R' P'"), w("b, m b S' m'")]; // open fifths, neither glad nor sad
const DARK = [w("S g P S' g'"), w("d, S g d S'"), w("b, R m b R'"), w("S g P S' g'")];
const four = (n) => [1, 2, 3, 4].map((i) => n + i);

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, x) => a + (b - a) * x;
const soft = (x) => x * x * (3 - 2 * x);

// A tune: the notes and the beat on which each one begins.
const sing = (V, on, t, beat, tune, v) => tune.forEach(([b, k, l = 1], i) => V.note(on, k, t + b * beat, v * l, 0.12 * (i % 2 ? 1 : -1)));

// `buffers`: the decoded files by name. One that is missing is simply not heard.
export function voices(ctx, out, buffers) {
  const loops = new Map();
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // The clock of a mix made ahead begins at 0, and a part that begins there prepares its voices a moment before it.
  const ramp = (param, t0, t1, from, to) => {
    t0 = Math.max(0, t0);
    t1 = Math.max(t0, t1);
    param.setValueAtTime(from, t0);
    const n = Math.max(1, Math.min(10, Math.ceil((t1 - t0) * 8)));
    for (let i = 1; i <= n; i++) param.linearRampToValueAtTime(mix(from, to, soft(i / n)), mix(t0, t1, i / n));
  };
  const loop = (name) => {
    if (!loops.has(name)) {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      const pan = ctx.createStereoPanner();
      Object.assign(src, { buffer: buffers[name] || null, loop: true, loopStart: 0.5, loopEnd: 0.5 + (LONG[name] || 12) });
      g.gain.value = 0;
      src.connect(g).connect(pan).connect(out);
      src.start(ctx.currentTime, 0.5 + Math.floor(rnd() * Math.min(9, (LONG[name] || 12) - 1)));
      loops.set(name, { src, g, pan, v: 0, side: 0, rate: 1, free: 0 });
    }
    return loops.get(name);
  };
  const play = (buffer, t, v, side = 0, rate = 1, offset = 0, len = 0) => {
    if (!buffer) return;
    const o = ctx.createBufferSource();
    const g = ctx.createGain();
    const pan = ctx.createStereoPanner();
    o.buffer = buffer;
    o.playbackRate.value = rate;
    g.gain.value = v;
    pan.pan.value = side;
    o.connect(g).connect(pan).connect(out);
    if (len) { // cut from a row of notes, so both edges are softened
      const over = t + len / rate;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.004);
      g.gain.setValueAtTime(v, over - 0.3);
      g.gain.linearRampToValueAtTime(0, over - 0.02);
      o.start(t, offset, len);
    } else o.start(t);
    o.onended = () => pan.disconnect();
  };
  const V = {
    rnd,
    // Bring a voice to `v` between two moments.
    to(name, t0, t1, v) {
      const l = loop(name);
      if (Math.abs(l.v - v) < 0.001) return;
      const from = Math.max(t0, l.free);
      const till = Math.max(from + 0.02, t1);
      ramp(l.g.gain, from, till, l.v, v);
      l.v = v;
      l.free = till;
    },
    all(names, t0, t1, v) { names.forEach((n) => V.to(n, t0, t1, v)); },
    side(name, t0, t1, v) { const l = loop(name); ramp(l.pan.pan, t0, t1, l.side, v); l.side = v; },
    glide(name, t0, t1, v) { const l = loop(name); t0 = Math.max(0, t0); t1 = Math.max(t0, t1); l.src.playbackRate.setValueAtTime(l.rate, t0); l.src.playbackRate.exponentialRampToValueAtTime(v, t1); l.rate = v; },
    level: (name) => loops.get(name)?.v || 0,
    hush(t0, t1, keep = []) { for (const n of loops.keys()) if (!keep.includes(n)) V.to(n, t0, t1, 0); },
    // One note of the harp or the santoor. The nearest of its strings is stretched a little.
    note(on, key, t, v, side = 0, most = 9) {
      const f = hz(key);
      let i = 0;
      BASES.forEach((b, j) => { if (Math.abs(Math.log(b / f)) < Math.abs(Math.log(BASES[i] / f))) i = j; });
      const len = { harp: 6, santoor: 4 }[on] || 5;
      play(buffers[on], t, v, side, f / BASES[i], i * len, Math.min(len, (most * f) / BASES[i]));
    },
    // The sound at place `i` of a row, just as it was made.
    pick(row, i, t, v, side = 0) { play(buffers[row], t, v, side, 1, i * CELL[row], CELL[row]); },
    shot(name, t, v, { side = 0, rate = 1, sec = 0 } = {}) { play(buffers[name], t, v, side, rate, 0, sec * rate); }, // `sec`: a hand is laid on it then
    stop(t) { loops.forEach((l) => l.src.stop(t)); },
  };
  return V;
}

const octave = (k, n) => (n > 0 ? k + "'".repeat(n) : k);
// The chord as a ladder of eight steps, and `n` steps taken evenly from it.
const ladder = (walk) => walk.length > 5 ? walk : [...walk, octave(walk[2], 1), octave(walk[3], 1), octave(walk[4], 1)];
const climb = (walk, n) => { const all = ladder(walk); return Array.from({ length: n }, (_, i) => all[Math.round((i * (all.length - 1)) / Math.max(1, n - 1))]); };
// The air of one stroke: it leaps, and is over with the stroke.
const puff = (V, t, len, v) => { V.to('air', t, t + Math.min(0.09, len * 0.25), v); V.to('air', t + len * 0.35, t + len * 0.95, v * 0.12); };
const breatheIn = (V, name, t, sec, v, low = 0) => { V.to(name, t, t + sec * 0.45, v); V.to(name, t + sec * 0.5, t + sec, low); };

export { DARK, DAWN, DUSK, UP, breatheIn, clamp, climb, four, mix, octave, puff, sing, w };
