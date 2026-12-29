// The grains of light that every figure of a sitting is made of, and the single figures of meditation, bhakti and a timed task.
import { detail } from '../../ui/steady.js';

export const TAU = Math.PI * 2;
export const EMBER = [255, 138, 76], LIGHT = [255, 240, 222], ROSE = [236, 104, 158], GOLD = [255, 190, 92], PALE = [214, 226, 255];
export const mix = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = (t) => { const x = clamp(t); return x * x * (3 - 2 * x); };
export const blend = (a, b, t) => a.map((v, i) => Math.round(mix(v, b[i], clamp(t))));
export const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
// Thousands of grains a second share a few thousand colours, so each colour is written out once.
const INKS = new Map();
const ink = (c, a) => {
  const k = Math.round(a * 63);
  const key = ((c[0] << 16) | (c[1] << 8) | c[2]) * 64 + k;
  let s = INKS.get(key);
  if (!s) {
    if (INKS.size > 6000) INKS.clear();
    INKS.set(key, (s = rgba(c, k / 63)));
  }
  return s;
};
export const N = 1100;
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const G = Array.from({ length: N }, () => ({ a: rnd(), b: rnd(), c: rnd(), d: rnd(), e: rnd() }));

// A slower device draws the same figure with fewer grains, never with less motion.
export const few = (n) => Math.ceil(n * detail().share);
let grain = 1;
export const grainSize = (v) => { grain = v; };
const SOFT = [[0, 1], [0.15, 0.78], [0.3, 0.5], [0.45, 0.27], [0.6, 0.12], [0.75, 0.045], [0.88, 0.012], [1, 0]];
export function tools(g) {
  return {
    glow(x, y, r, c, a) {
      if (a <= 0 || r <= 0) return;
      const d = g.createRadialGradient(x, y, 0, x, y, r);
      for (const [at, k] of SOFT) d.addColorStop(at, rgba(c, a * k)); // fades like mist, so that no edge can be seen
      g.fillStyle = d; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    },
    dot(x, y, s0, c, a) { if (a > 0.01) { const s = s0 * grain; g.fillStyle = ink(c, clamp(a)); g.fillRect(x - s / 2, y - s / 2, s, s); } },
  };
}

// How strongly the light going out touches a place at this distance. It has no edge and leaves the screen.
export const wave = (over, d, far) => {
  if (!over) return 0;
  const w = clamp(over / 0.95);
  const at = far * 1.15 * (1 - (1 - w) ** 1.7);
  return Math.exp(-(((d - at) / (far * 0.13)) ** 2)) * (1 - w * 0.75) * Math.min(1, w * 8);
};

export function flame(g, x, y, H, W, t, alpha, from, count, k) {
  const { dot } = tools(g);
  for (let i = 0; i < few(count); i++) {
    const p = G[(from + i) % N];
    const u = (p.a + t * (0.34 + p.b * 0.3)) % 1;
    const width = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.55)), 1.2) * W;
    const sway = (Math.sin(t * 1.7 + u * 3 + k) * 0.35 + Math.sin(t * 3.1 + k * 2) * 0.14) * W * u;
    const px = x + (p.c * 2 - 1) * width * (0.35 + 0.65 * p.d) + sway;
    dot(px, y - u * H, (0.9 + p.e * 1.7) * (H > 60 ? 1 : 0.75), blend(blend(LIGHT, GOLD, u * 1.6), EMBER, u * 1.5 - 0.5), alpha * Math.min(1, u * 7) * (1 - u * u) * (0.35 + 0.65 * p.d));
  }
}

// What is over gives one soft pulse of light.
const pulseOf = (over) => Math.sin(Math.PI * clamp(over / 0.6));

// Each of these draws one practice around 0, 0. `f`: how much of it is done, `over`: how far into the moment after it.
// Meditation: restless grains come to rest in one point, without any border.
export function rest(g, R, { t, f, over = 0, share = 1 }) {
  const { glow, dot } = tools(g);
  const pulse = pulseOf(over);
  const calm = over ? 1 : ease(f * 1.04);
  const breath = 0.5 + 0.5 * Math.sin(t * 0.62);
  const wide = R * 2.08;
  glow(0, 0, R * mix(0.7, 1.9, calm), EMBER, mix(0.16, 0.42, calm) + pulse * 0.2);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < few(N * share); i++) {
    const p = G[i];
    const come = ease(calm * 1.5 - p.d * 0.5); // some settle early, some late, as thoughts do
    const far = R * 0.16 + wide * (0.75 * p.a + 0.55 * p.a ** 5); // thinner and thinner outwards, never a rim
    const near = R * (0.05 + 0.27 * p.a ** 0.6) * (1 + 0.05 * breath);
    const r0 = mix(far, near, come);
    const lit = wave(over, r0, R * 2.83);
    const r = r0 + lit * R * 0.07;
    const wild = (1 - come) * R * 0.1;
    const an = p.b * TAU + t * mix(0.1 + p.c * 0.12, 0.05, come) * (p.e > 0.5 ? 1 : mix(-1, 1, come));
    const x = Math.cos(an) * r + Math.sin(t * (0.5 + p.c) + p.d * 40) * wild;
    const y = Math.sin(an) * r * mix(0.86, 1, come) + Math.cos(t * (0.4 + p.e) + p.c * 40) * wild;
    dot(x, y, 0.8 + p.c * 1.6 + lit, blend(PALE, LIGHT, come + lit), (0.16 + 0.6 * p.e) * mix(0.75, 1, come) + lit * 0.6);
  }
  g.globalCompositeOperation = 'source-over';
  glow(0, 0, R * (mix(0.1, 0.3, calm) + pulse * 0.2), LIGHT, Math.min(1, mix(0.5, 0.95, calm) + pulse * 0.3));
}

// Bhakti: a flower opens with the song, and its petals tremble with it. The person may choose the flower and its colour.
const WHITE = [238, 240, 252];
export const COLOURS = {
  rose: ['Pink', [236, 104, 158]], red: ['Red', [244, 52, 62]], saffron: ['Saffron', [255, 122, 40]], gold: ['Yellow', [255, 200, 64]],
  white: ['White', WHITE], blue: ['Blue', [84, 142, 255]], violet: ['Violet', [168, 116, 255]],
};
// A layer: n petals, from radius `from` out to `to`, `w` how wide against its length, `wide` where along it is widest,
// `curl` how far it bends round, `rim` for petals seen only by their folded edge.
export const FLOWERS = {
  lotus: { name: 'Lotus', colour: 'rose' },
  rose: { name: 'Rose', colour: 'red', heart: [120, 10, 40], reach: 0.5, layers: [
    { n: 2, to: 0.16, rim: 1.9 }, { n: 3, to: 0.3, rim: 1.35 }, { n: 3, to: 0.46, rim: 1.3 }, { n: 4, to: 0.64, rim: 1.05 }, { n: 5, to: 0.84, rim: 0.86 }, { n: 5, to: 1.04, rim: 0.82 }] },
  hibiscus: { name: 'Hibiscus', colour: 'red', heart: [120, 0, 30], reach: 0.45, pistil: true, layers: [
    { n: 5, from: 0.06, to: 1.12, w: 0.46, wide: 1.7, curl: 0.12, frill: 0.05 }] },
  marigold: { name: 'Marigold', colour: 'saffron', heart: [255, 214, 90], reach: 0.6, layers: [
    { n: 7, from: 0.02, to: 0.24, w: 0.5, wide: 1.6 }, { n: 10, from: 0.14, to: 0.42, w: 0.42, wide: 1.7 }, { n: 13, from: 0.28, to: 0.6, w: 0.4, wide: 1.8 },
    { n: 16, from: 0.44, to: 0.8, w: 0.38, wide: 1.8, frill: 0.05 }, { n: 18, from: 0.62, to: 1.02, w: 0.38, wide: 1.8, frill: 0.05 }] },
  jasmine: { name: 'Jasmine', colour: 'white', heart: [190, 230, 150], reach: 0.35, layers: [
    { n: 7, from: 0.05, to: 1.08, w: 0.2, wide: 1.25 }, { n: 6, from: 0.03, to: 0.66, w: 0.24, wide: 1.2 }] },
  champa: { name: 'Champa', colour: 'white', heart: [255, 190, 40], reach: 0.62, layers: [
    { n: 5, from: 0.03, to: 1.08, w: 0.31, wide: 1.5, curl: 0.3 }] },
  parijat: { name: 'Parijat', colour: 'white', heart: [255, 96, 20], reach: 0.26, layers: [
    { n: 7, from: 0.12, to: 1.05, w: 0.24, wide: 2.1, curl: 0.24, notch: 0.2 }] },
};
function petals(g, { X, Y, R, share }, { t, open, level, c, spec }) {
  const { dot } = tools(g);
  const all = spec.layers;
  const size = all.map((l) => (l.rim ? l.to * 1.3 : (l.to - l.from) * l.n * 0.3 + 0.3));
  const sum = size.reduce((a, b) => a + b, 0);
  all.forEach((l, j) => {
    const grow = ease(open * 1.5 - (j / all.length) * 0.5); // the inner petals open first
    const count = Math.round((2300 * share * size[j]) / sum);
    for (let i = 0; i < count; i++) {
      const p = G[(i * 7 + j * 193) % N];
      const m = i % l.n;
      const beat = Math.sin(t * 5 + m * 2.1 + j) * level * 0.022 + Math.sin(t * 0.9 + m * 1.7 + j) * 0.012;
      const mid = (m / l.n) * TAU + j * 2.4 + t * 0.02;
      const side = p.b * 2 - 1;
      let an, r, v, edge;
      if (l.rim) {
        const back = p.a ** 4;
        edge = 1 - back; v = l.to;
        an = mid + side * l.rim * mix(0.75, 1, grow);
        r = R * l.to * mix(0.62, 1, grow) * (1 - 0.24 * side * side + 0.07 * side - back * 0.16 + beat);
      } else {
        const rim = p.e < 0.68;
        const s = rim ? Math.sign(side) * (1 - 0.14 * p.d * p.d) : side;
        v = rim ? 1 - (1 - p.a) ** 1.35 : Math.sqrt(p.a);
        edge = rim ? 1 : 0;
        const long = (l.to - l.from) * R * mix(0.45, 1, grow);
        const shape = Math.pow(Math.sin(Math.PI * clamp(v ** l.wide)), 0.62) * l.w * long * mix(0.35, 1, grow);
        const x = l.from * R * mix(0.7, 1, grow) + v * long * (1 + beat * v * 2 - (l.notch || 0) * (1 - s * s) * v ** 7) + (l.frill || 0) * long * v ** 3 * Math.sin(s * 13 + m);
        const y = s * shape + (l.curl || 0) * long * v * v;
        an = mid + Math.atan2(y, x); r = Math.hypot(x, y);
        v = r / (R * all[all.length - 1].to);
      }
      const tone = blend(blend(spec.heart, c, v / spec.reach), LIGHT, edge * 0.28 * p.c);
      dot(X + Math.cos(an) * r, Y + Math.sin(an) * r, 0.8 + p.c * 1.5, tone, (edge > 0.5 ? 0.4 + 0.6 * p.d : 0.14 + 0.4 * p.d) * mix(0.45, 1, grow) * (0.85 + 0.4 * level));
    }
  });
  if (spec.pistil) for (let i = 0; i < 150 * share; i++) { // the long thread of the hibiscus, with its gold dust
    const p = G[(i * 5) % N];
    const v = p.a * ease(open * 1.2);
    const an = -0.95 + v * 0.35 + Math.sin(t * 1.1) * 0.02;
    const off = (p.b - 0.5) * R * (v > 0.55 ? 0.17 : 0.03);
    dot(X + Math.cos(an) * v * R * 0.9 - Math.sin(an) * off, Y + Math.sin(an) * v * R * 0.9 + Math.cos(an) * off, 1.2 + p.c * 1.7, v > 0.55 ? GOLD : LIGHT, 0.5 + 0.5 * p.d);
  }
}
function lotus(g, { X, Y, R, share }, { t, open, level, c: hue }) {
  const { dot } = tools(g);
  const rings = 5;
  const per = Math.round(300 * share);
  const deepest = hue === COLOURS.rose[1] ? EMBER : blend(hue, [0, 0, 0], 0.25);
  for (let k = 0; k < rings; k++) {
    const u = (k + 1) / rings;
    const grow = ease(open * 1.5 - u * 0.5);
    const base = R * 0.2 + R * 0.92 * u * mix(0.42, 1, grow);
    const deep = mix(0.12, 0.42, grow);
    const c = blend(blend(LIGHT, hue, u * 1.2), deepest, u * 0.55);
    for (let i = 0; i < per; i++) {
      const p = G[(i + k * 211) % N];
      const an = ((i + p.a * 0.8) / per) * TAU;
      const leaf = Math.pow(Math.abs(Math.cos(an * 4 + (k % 2 ? Math.PI / 2 : 0))), 0.62);
      const shake = Math.sin(an * 24 - t * 5 + k) * level * 0.028 + Math.sin(an * 5 + t * 0.9 + k * 2) * 0.012;
      const r = base * (1 - deep + deep * leaf + shake) - p.b * p.b * R * 0.06;
      const spin = an + t * 0.025 * (k % 2 ? 1 : -1);
      dot(X + Math.cos(spin) * r, Y + Math.sin(spin) * r, 0.8 + p.c * 1.5, c, (0.22 + 0.7 * p.d) * mix(0.25, 1, grow) * (0.8 + 0.4 * level));
    }
  }
}
export const colourOf = (flower, colour) => COLOURS[colour || FLOWERS[flower].colour][1];
export function flowerOf(g, R, { t, f, over = 0, level = 0.3, flower = 'lotus', colour, share = 1 }) {
  const { glow, dot } = tools(g);
  const spec = FLOWERS[flower];
  const c = colourOf(flower, colour);
  const pulse = pulseOf(over);
  const open = mix(0.35, 1, ease((over ? 1 : f) * 1.05));
  const loud = level + pulse * 0.5;
  glow(0, 0, R * (0.95 + 0.25 * loud), c, c === WHITE ? 0.14 + 0.12 * loud : 0.24 + 0.2 * loud);
  g.globalCompositeOperation = 'lighter';
  const box = { X: 0, Y: 0, R: R * 1.08 * (1 + 0.03 * pulse), share: share * detail().share };
  (spec.layers ? petals : lotus)(g, box, { t, open, level: loud, c, spec });
  for (let i = 0; i < 90 * share; i++) { // the song going out
    const p = G[700 + i];
    const v = (p.a + t * (0.05 + 0.04 * p.b)) % 1;
    const an = p.c * TAU + v * 0.5;
    const r = R * (0.9 + v * 1.3);
    dot(Math.cos(an) * r, Math.sin(an) * r, 1 + p.d * 1.4, c, (1 - v) * Math.min(1, v * 5) * (0.25 + loud) * open);
  }
  if (over) for (let i = 0; i < few(260 * share); i++) { // when it is over, its fragrance fills the space
    const p = G[(i * 4 + 2) % N];
    const an = p.a * TAU + over * 0.5;
    const v = clamp(over * 1.15 - p.b * 0.2);
    const r = R * (0.5 + 2.53 * (1 - (1 - v) ** 2) * (0.35 + 0.65 * p.c));
    dot(Math.cos(an) * r, Math.sin(an) * r, 1.2 + p.d * 1.9, blend(c, LIGHT, p.e * 0.5), 0.95 * Math.min(1, v * 7) * (1 - v));
  }
  g.globalCompositeOperation = 'source-over';
  if (!spec.pistil) glow(0, 0, R * ((spec.layers ? 0.13 : 0.24) + 0.08 * loud + 0.14 * pulse), spec.layers ? blend(spec.heart, LIGHT, 0.45) : LIGHT, 0.8);
}

// A timed task: the grains run through, and what is below is what is done.
export const LAYERS = [EMBER, [255, 200, 110], [240, 116, 150], [255, 236, 214]];
const WAIST = 0.035;
const glass = (v) => mix(WAIST, 0.62, Math.pow(Math.sin(clamp(v) * Math.PI * 0.5), 0.9)); // half its width, at v from waist to end
const SAND = G.slice(0, 900).map((p) => {
  const v = Math.pow(p.a, 0.62) * 0.8; // fuller where the glass is wide
  return { ...p, v, x: p.b * 2 - 1 };
}).sort((a, b) => b.v - a.v);
export function hourglass(g, R, { t, f: done, over = 0, share = 1 }) {
  const f = over ? 1 : done;
  const pulse = pulseOf(over);
  const { glow, dot } = tools(g);
  const H = R * 1.12;
  g.lineWidth = 1.6; g.strokeStyle = rgba(LIGHT, 0.24);
  for (const side of [-1, 1]) {
    g.beginPath();
    for (let i = -40; i <= 40; i++) { const v = Math.abs(i) / 40; const x = side * glass(v) * R * 1.02; const y = (i / 40) * H; if (i === -40) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  }
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(-R * 0.68, s * H); g.lineTo(R * 0.68, s * H); g.stroke(); }
  glow(0, H * mix(0.95, 0.6, f), R * mix(0.3, 0.8, f), EMBER, 0.12 + 0.3 * f + 0.35 * pulse);
  glow(0, -H * mix(0.45, 0.1, f), R * mix(0.8, 0.2, f), EMBER, 0.32 * (1 - f));
  g.globalCompositeOperation = 'lighter';
  const n = SAND.length;
  const step = share * detail().share < 1 ? 2 : 1;
  for (let i = 0; i < n; i += step) {
    const p = SAND[i];
    const gone = f * 1.03 * n - i; // the top goes first, and lands first
    const fall = 26; // how many grains are in the air
    const tx = p.x * glass(p.v) * R * 0.95;
    const ty = -p.v * H;
    const hill = 1 - 0.12 * p.x * p.x;
    const bv = 1 - (0.8 - p.v) * hill; // below, the lowest place fills first
    const bx = p.x * glass(Math.max(0.05, bv)) * R * 0.93;
    const by = Math.min(0.985, bv) * H;
    const c = blend(EMBER, LIGHT, p.d * 0.8 + pulse * 0.6);
    const s = 1.1 + p.c * 1.8 + pulse * 0.8;
    const a = 0.35 + 0.6 * p.e;
    if (gone <= 0) dot(tx, ty, s, c, a);
    else if (gone < fall) { const u = gone / fall; dot(mix(tx, (p.x * WAIST * R) / 2, ease(u * 1.6)), mix(ty, 0, ease(u)), s, c, a * (1 - 0.6 * u)); }
    else dot(bx, by, s, c, a * ease((gone - fall) / 14));
  }
  if (!over && f > 0.001 && f < 0.995) for (let i = 0; i < 60; i++) { // the thread of sand
    const p = G[i];
    const u = (p.a + t * 0.9) % 1;
    dot((p.b - 0.5) * 3.4, u * u * H * mix(0.93, 0.32, f), 1.4, LIGHT, 0.7);
  }
  g.globalCompositeOperation = 'source-over';
}

// What the bigger pictures share.
export const bump = (x) => Math.sin(Math.PI * clamp(x));
export const softly = (all) => { const max = Math.max(...all.map((x) => x.amount)); return all.map((x) => mix(0.42, 1, Math.sqrt(x.amount / max))); };
export function sky(g, { X, Y, W, H }, t, lit = () => 0, a = 1) {
  const { dot } = tools(g);
  for (let i = 0; i < few(260); i++) {
    const p = G[(i * 3 + 1) % N];
    const x = p.a * W, y = p.b * H, l = lit(Math.hypot(x - X, y - Y));
    dot(x, y, 0.8 + p.c * 1.1 + l * 1.4, blend(PALE, LIGHT, l), (0.05 + 0.17 * p.d) * a * (0.7 + 0.3 * Math.sin(t * (0.3 + p.e) + p.c * 40)) + l * 0.75);
  }
}
export const farOf = ({ X, Y, W, H }) => Math.hypot(W / 2, Math.max(Y, H - Y));
