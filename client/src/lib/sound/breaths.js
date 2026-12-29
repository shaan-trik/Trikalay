// Nadi Shodhan and Matrika-baddha, each a world of its own. Every part of the breath is another place, and one always knows
// with closed eyes where the breath is, how much of it is left, and what comes next. All echo is inside the files.
import { mix } from './voices.js';

const SIDE = { left: -0.75, right: 0.75 };
// Where the steps of the ladder go in the breaths that follow one another, so that no two of them climb alike.
const PATHS = [[0, 1, 2, 3, 4, 5, 6, 7], [0, 2, 1, 3, 5, 4, 6, 7], [0, 1, 3, 2, 4, 6, 5, 7], [0, 2, 4, 3, 5, 4, 6, 7]];
const AIR = ['b_low', 'b_mid', 'b_hi'];

// The air of a breath in: from low in the nose to high behind the eyes. `cool` is the moon's colour.
function airIn(V, at, sec, side, cool) {
  const x = (f) => at + sec * f;
  AIR.forEach((n) => { V.side(n, at - 0.04, at - 0.01, side); V.side(n, x(0.45), x(0.95), 0); V.glide(n, at - 0.03, at - 0.01, 0.84); V.glide(n, at, x(1), 1.3); });
  V.to('b_low', at, x(0.16), cool ? 1.25 : 1.6); V.to('b_low', x(0.4), x(0.85), 0.3); V.to('b_low', x(0.93), x(1) + 0.12, 0);
  V.to('b_mid', at, x(0.55), cool ? 1.55 : 1.4); V.to('b_mid', x(0.6), x(0.9), 1.7); V.to('b_mid', x(0.93), x(1) + 0.12, 0);
  V.to('b_hi', x(0.2), x(0.9), cool ? 1.15 : 0.75); V.to('b_hi', x(0.93), x(1) + 0.12, 0);
}
// And of a breath out: let go at once, then long, warm and low. It stays full to its last moment, so the end is heard.
function airOut(V, at, sec, side, cool) {
  const x = (f) => at + sec * f;
  const last = x(1) - Math.min(0.5, sec * 0.09);
  AIR.forEach((n) => { V.side(n, at - 0.04, at - 0.01, 0); V.side(n, at, x(0.2), side); V.glide(n, at - 0.03, at - 0.01, 1.16); V.glide(n, at, x(1), 0.76); });
  V.to('b_hi', at, at + 0.22, cool ? 0.85 : 0.65); V.to('b_hi', at + 0.3, x(0.5), 0.12); V.to('b_hi', last, x(1), 0);
  V.to('b_mid', at, at + 0.3, 1.35); V.to('b_mid', at + 0.4, x(0.7), 0.8); V.to('b_mid', last, x(1), 0);
  V.to('b_low', at, x(0.14), 1.7); V.to('b_low', x(0.3), x(0.9), 1.6); V.to('b_low', last, x(1), 0);
}
// One string on each second, a light one between two of them, and an echo from the other side.
function steps(V, row, s, at, { up, v, side, path }) {
  const c = Math.max(2, Math.round(s.sec));
  const each = s.sec / c;
  for (let i = 0; i < c; i++) {
    const f = i / (c - 1);
    const k = path[Math.round((up ? f : 1 - f) * 7)];
    const p = up ? side * (1 - f) : side * Math.min(1, f * 3);
    V.pick(row, 2 + k, at + i * each, v * (up ? mix(0.8, 1.1, f) : mix(1, 0.72, f)), p);
    V.pick(row, 2 + Math.min(7, k + 2), at + (i + 0.5) * each, v * 0.3, -p * 0.7 + 0.15);
    V.pick(row, 2 + k, at + (i + 0.75) * each, v * 0.14, -p);
  }
}
const heart = (V, at, end, v0, v1) => {
  const n = Math.max(1, Math.floor((end - at) / 2 - 0.01));
  for (let i = 0; i <= n; i++) if (at + i * 2 < end - 0.8) V.shot('pulse', at + i * 2, mix(v0, v1, i / n));
};
const fade = (V, names, t0, t1) => names.forEach((n) => V.to(n, t0, t1, 0));

/* ---- Nadi Shodhan: the moon, the sun, and the still point between them ---- */
//   left    the moon: a midnight raga, silver strings, light on water
//   right   the sun: a morning raga, warm strings, small sparks
//   hold    neither of them, only Sa and Pa. What Hatha Yoga Pradipika (4.84 to 86) says is heard within, one after another
//           in four quarters: the sea and the drum, the conch, small bells, and then a hum that opens at the top of the head
//   empty   the heart, once, in silence
const MOON = { pad: 'moonpad', line: 'moonline', far: 'silver', row: 'moonstr', cool: true };
const SUN = { pad: 'sunpad', line: 'sunline', far: 'gold', row: 'sunstr', cool: false };
function nadi(V, s, at, { then, plain }) {
  const end = at + s.sec;
  const x = (f) => at + s.sec * f;
  const grown = s.of > 1 ? (s.n - 1) / (s.of - 1) : 0.5;
  const path = PATHS[(s.n - 1) % 4];
  const side = SIDE[s.side] || 0;
  const A = (side ? side < 0 : s.n % 2) ? MOON : SUN;
  if (s.k === 'in') {
    airIn(V, at, s.sec, side, A.cool);
    V.to('ground', at, x(0.6), 0.42);
    V.side(A.pad, at - 0.04, at - 0.01, side * 0.8); V.side(A.pad, x(0.4), x(1), 0);
    V.to(A.pad, at, x(0.35), 1.15); V.to(A.pad, x(0.35), x(0.95), 1.6 + 0.2 * grown);
    V.side(A.line, at - 0.04, at - 0.01, side); V.side(A.line, x(0.3), x(1), 0);
    V.glide(A.line, at - 0.03, at - 0.01, 1); V.glide(A.line, at + 0.05, end - 0.05, 2);
    V.to(A.line, at, at + 0.5, 0.6); V.to(A.line, at + 0.5, x(0.95), 1);
    V.glide(A.far, at - 0.03, at - 0.01, 1);
    V.side(A.far, at - 0.04, at - 0.01, side * 0.5); V.side(A.far, x(0.4), x(1), 0);
    V.to(A.far, x(0.2), x(1), 1.1 + 0.3 * grown);
    V.pick(A.row, 0, at, 1.1, side * 0.6); // now, in
    if (!plain) steps(V, A.row, s, at, { up: true, v: 1.05, side, path });
    if (s.sec >= 3) V.shot('draw', end - 2.6, 0.5);
    if (!then || then.k !== 'hold') fade(V, [A.pad, A.line, A.far], end, end + 1.2);
  }
  if (s.k === 'hold') {
    const q = s.sec / 4;
    fade(V, ['moonline', 'sunline'], at, at + 0.9);
    fade(V, ['moonpad', 'sunpad', 'gold'], at, at + Math.min(2.2, q * 0.8));
    V.shot('seal', at, 0.62);
    V.to('ground', at, at + 1.5, 0.3);
    V.to('nada1', at + 0.1, x(0.2), 1.3); V.to('nada1', x(0.25), x(0.45), 0.7); V.to('nada1', x(0.6), x(0.95), 0.22);
    V.to('nada2', x(0.24), x(0.42), 1.15); V.to('nada2', x(0.5), x(0.74), 0.55); V.to('nada2', x(0.78), x(0.98), 0.2);
    V.to('silver', at, at + 0.8, 0); V.side('silver', at + 0.9, at + 0.95, 0); V.glide('silver', at + 0.9, at + 0.95, 1);
    V.to('silver', x(0.48), x(0.66), 1.7); V.to('silver', x(0.76), x(0.95), 1);
    V.to('crown', x(0.72), x(0.97), 1.15 + 0.35 * grown);
    [1, 2, 3].forEach((i) => V.pick('moonstr', [0, 2, 7, 8][i], x(i / 4), 1, [0, -0.5, 0.5, 0][i])); // a quarter is over
    heart(V, at + 2, s.sec > 7 ? end - 3 : end, 0.6, 0.34);
    if (s.sec > 5) { // three bells climb to where the breath will go out
      const to = SIDE[then?.side] || 0;
      const row = to > 0 ? 'sunstr' : 'moonstr';
      [2, to > 0 ? 5 : 5, 7].forEach((k, i) => V.pick(row, k, end - 3 + i, 0.8 + 0.15 * i, (to * (i + 1)) / 3));
      V.shot('draw', end - 2.6, 0.34);
    }
  }
  if (s.k === 'out') {
    airOut(V, at, s.sec, side, A.cool);
    fade(V, ['crown', 'nada1', 'nada2'], at + 0.05, at + 1.3);
    if (A !== MOON) fade(V, ['silver'], at, at + 1);
    V.shot('release', at, 0.66, { side: side * 0.35 });
    V.to('ground', at, at + 0.8, 0.5); V.to('ground', x(0.8), end, 0.14);
    V.side(A.pad, at - 0.04, at - 0.01, 0); V.side(A.pad, at, x(0.25), side * 0.8);
    V.to(A.pad, at, at + Math.min(1.2, s.sec * 0.15), 1.5); V.to(A.pad, x(0.3), x(0.88), 0.85); V.to(A.pad, x(0.9), end, 0);
    V.side(A.line, at - 0.04, at - 0.01, 0); V.side(A.line, at, x(0.25), side);
    V.glide(A.line, at - 0.03, at - 0.01, 2); V.glide(A.line, at, x(0.96), 1);
    V.to(A.line, at, at + 0.4, 0.9); V.to(A.line, x(0.2), x(0.92), 0.65); V.to(A.line, x(0.93), end, 0);
    V.to(A.far, at + 0.1, x(0.3), 0.9); V.to(A.far, x(0.35), x(0.85), 0);
    V.pick(A.row, 1, at, 1, side * 0.3);
    if (!plain) steps(V, A.row, s, at, { up: false, v: 1, side, path });
    V.shot('close', end - 0.02, 0.85, { side: side * 0.5 });
  }
  if (s.k === 'empty' && s.sec > 0.8) V.shot('pulse', x(0.5), 0.36);
}

/* ---- Matrika-baddha: the body is made of letters ---- */
//   in     Aa: the first letter opens, wider and wider
//   hold   the lips close. The sixteen vowels wake one after another and climb the body, each for one sixteenth of the hold
//   out    Haa: the last letter. From A to Ha is aham, I
//   empty  the point after it, where no letter is left
function matrika(V, s, at, { plain }) {
  const end = at + s.sec;
  const x = (f) => at + s.sec * f;
  const grown = s.of > 1 ? (s.n - 1) / (s.of - 1) : 0.5;
  const path = PATHS[(s.n - 1) % 4];
  if (s.k === 'in') {
    airIn(V, at, s.sec, 0, false);
    V.to('ground', at, x(0.6), 0.42);
    V.to('aapad', at, x(0.35), 1.1); V.to('aapad', x(0.35), x(0.95), 1.6);
    V.to('crown', x(0.4), x(1), 0.6 + 0.3 * grown);
    V.glide('chant', at - 0.03, at - 0.01, 1); V.glide('chant', at + 0.05, end - 0.05, 2);
    V.to('chant', at, at + 0.5, 0.6); V.to('chant', at + 0.5, x(0.95), 0.95);
    V.pick('kansa', 0, at, 1, 0);
    if (!plain) steps(V, 'kansa', s, at, { up: true, v: 0.85, side: s.n % 2 ? -0.5 : 0.5, path });
    if (s.sec >= 3) V.shot('draw', end - 2.6, 0.5);
  }
  if (s.k === 'hold') {
    fade(V, ['aapad', 'crown'], at, at + 1.6);
    fade(V, ['chant'], at, at + 0.7);
    V.shot('seal', at, 0.55, { rate: 0.75 });
    V.to('ground', at, at + 1.5, 0.34);
    V.to('mmpad', at + 0.1, x(0.15), 0.6); V.to('mmpad', x(0.2), x(0.95), 0.85);
    V.to('nada1', at + 0.1, x(0.2), 0.75); V.to('nada1', x(0.4), x(0.9), 0.25);
    const each = s.sec / 16;
    for (let i = 0; i < 16; i++) { // they turn round the body as they climb
      const t = at + i * each;
      const turn = 0.62 * Math.sin((i * Math.PI) / 2 + 0.6);
      if (!plain) V.pick('vowels', i, t, (i % 2 ? 0.8 : 0.7) * mix(0.8, 1.1, i / 15), turn);
      if (!plain) V.pick('vowels', i, t + Math.min(0.5, each / 2), 0.13, -turn);
      if (i % 4 === 0 && i) V.pick('kansa', [2, 6, 8, 9][i / 4], t, 0.6, 0); // a quarter is over
    }
    V.to('crown', x(0.72), x(0.97), 0.85 + 0.3 * grown);
    heart(V, at + 2, s.sec > 7 ? end - 3 : end, 0.62, 0.38);
    if (s.sec > 5) {
      [6, 8, 9].forEach((k, i) => V.pick('kansa', k, end - 3 + i, 0.6 + 0.12 * i, 0));
      V.shot('draw', end - 2.6, 0.34);
    }
  }
  if (s.k === 'out') {
    airOut(V, at, s.sec, 0, false);
    fade(V, ['crown', 'mmpad', 'nada1'], at + 0.05, at + 1.3);
    V.shot('release', at, 0.64);
    V.to('ground', at, at + 0.8, 0.5); V.to('ground', x(0.8), end, 0.14);
    V.to('haapad', at, at + Math.min(1, s.sec * 0.12), 1.4); V.to('haapad', x(0.3), x(0.88), 0.85); V.to('haapad', x(0.9), end, 0);
    V.glide('chant', at - 0.03, at - 0.01, 2); V.glide('chant', at, x(0.96), 1);
    V.to('chant', at, at + 0.4, 0.8); V.to('chant', x(0.2), x(0.92), 0.6); V.to('chant', x(0.93), end, 0);
    V.pick('kansa', 1, at, 0.9, 0);
    if (!plain) steps(V, 'kansa', s, at, { up: false, v: 0.8, side: s.n % 2 ? 0.5 : -0.5, path });
    V.shot('close', end - 0.02, 0.85);
  }
  if (s.k === 'empty' && s.sec > 0.8) V.shot('pulse', x(0.5), 0.36);
}

/* ---- the rest between two sets, and the end ---- */
// Nobody leads the breath here, so nothing moves with it: two slow swells, a few far strings, and the heart calls back.
const RESTS = {
  nadi: [['moonpad', 'sunpad'], ['moonstr', 'sunstr']],
  matrika: [['mmpad', 'aapad'], ['kansa', 'kansa']],
};
function rest(V, s, at, id) {
  const end = at + s.sec;
  const [pads, rows] = RESTS[id];
  const calls = s.sec > 5 ? 3 : 0;
  V.to('ground', at + 0.2, at + Math.min(4, s.sec * 0.4), 0.4);
  const n = Math.max(1, Math.round(s.sec / 13));
  const len = (s.sec - 0.6) / n;
  pads.forEach((p) => V.side(p, at - 0.04, at - 0.01, 0));
  for (let i = 0; i < n; i++) {
    const t = at + 0.3 + i * len;
    V.to(pads[i % 2], t, t + len * 0.45, 0.62);
    V.to(pads[i % 2], t + len * 0.55, t + len, 0);
    if (s.sec > 9) [4, 6, 3].forEach((k, j) => t + len * (0.2 + 0.22 * j) < end - 4 && V.pick(rows[i % 2], k, t + len * (0.2 + 0.22 * j), 0.36, [-0.5, 0.45, 0][j]));
  }
  for (let i = calls; i; i--) V.shot('pulse', end - i, 0.62 - i * 0.08);
}
// All of it comes home: a hall of voices, four strings that come down to Sa, and then it thins into silence.
const FLOOR = { nadi: 'sunpad', matrika: 'aapad' };
function home(V, end, id) {
  V.hush(end, end + 2, ['ground', FLOOR[id]]);
  V.shot('home', end + 0.25, 0.85);
  V.side(FLOOR[id], end - 0.02, end, 0);
  V.to(FLOOR[id], end + 0.2, end + 2, 0.5);
  V.to('ground', end, end + 1.4, 0.5);
  fade(V, [FLOOR[id]], end + 3, end + 11);
  fade(V, ['ground'], end + 4, end + 12);
}

const part = { nadi, matrika };
// The sound of one step, or false where it has none of its own here.
export function breathing(V, id, s, at, { then, plain }) {
  if (['in', 'hold', 'out', 'empty'].includes(s.k)) part[id](V, s, at, { then, plain });
  else if (s.k === 'rest') rest(V, s, at, id);
  else return false;
  return true;
}
export { home };
