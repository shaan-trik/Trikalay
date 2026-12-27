// Naam Sumiran: one name, always there. Nobody says it and nobody counts it, and it has no beat: nothing here arises or
// leaves, and no two names move alike. Every motion is made of slow waves whose lengths never meet again. The one who
// listens sits in the middle of it, and slowly it draws in, until there is no middle left, only the name.
import { NAAMS } from '../../../../shared/ready.js';
import { detail } from '../../ui/steady.js';
import { EMBER, G, GOLD, LIGHT, N, PALE, TAU, blend, clamp, ease, few, mix, sky, tools } from './grains.js';
import { SKIN, seat } from './seated.js';

const drift = (t, p, v = 1) => (Math.sin(t * 0.31 * v + p * 17.3) + Math.sin(t * 0.187 * v + p * 41.9) + Math.sin(t * 0.1131 * v + p * 73.7)) / 3;
// How clearly each name is heard now. It wanders by itself, never together with another.
const heard = (t, c, d, a) => (0.5 + 0.5 * drift(t, d * 9 + c, 2.1 + a)) ** 2;

const TINT = [[255, 240, 222], [255, 196, 112], [255, 146, 88]];
const BLUR = [0, 4, 11]; // in focus, a little out of it, and far out of it
const SIZE = 84;
const PAD = 90;
const AWAY = 3000; // the letters are drawn outside, and only their blurred light falls on the picture
const made = new Map();
function lightOf(text, font, w, h, tint, blur) {
  const c = document.createElement('canvas');
  const k = blur > 6 ? 0.5 : 1;
  c.width = w * k;
  c.height = h * k;
  const g = c.getContext('2d');
  g.scale(k, k);
  Object.assign(g, { font, textAlign: 'center', textBaseline: 'middle' });
  if (blur) {
    Object.assign(g, { shadowColor: `rgb(${tint})`, shadowBlur: blur * k * 2, shadowOffsetX: AWAY, fillStyle: '#000' });
    for (let i = 0; i < 2; i++) g.fillText(text, w / 2 - AWAY / k, h / 2);
  } else {
    Object.assign(g, { shadowColor: `rgba(${tint},.75)`, shadowBlur: 17, fillStyle: `rgb(${tint})` });
    g.fillText(text, w / 2, h / 2);
  }
  return c;
}
function nameOf(text) {
  if (made.has(text)) return made.get(text);
  const font = `${/[\u0900-\u097f]/.test(text) ? 400 : 500} ${SIZE}px "Newsreader Variable", "Tiro Devanagari Sanskrit", serif`;
  // The letters may still be on their way. Until they are here it is drawn with what the device has.
  if (!document.fonts.check(font, text)) document.fonts.load(font, text).then((got) => got.length && made.delete(text), () => {});
  const g = document.createElement('canvas').getContext('2d');
  g.font = font;
  const wide = g.measureText(text).width;
  const w = Math.ceil(wide) + PAD;
  const h = SIZE * 2.1;
  const o = { wide: wide / SIZE, w: w / SIZE, h: h / SIZE, look: TINT.map((c) => BLUR.map((b) => lightOf(text, font, w, h, c, b))) };
  if (made.size > 12) made.clear();
  made.set(text, o);
  return o;
}

// The one who listens, who slowly becomes the light of the name.
function listener(g, box, t, melt) {
  const { dot } = tools(g);
  const { X, Y, S } = seat(box);
  for (let i = 0; i < few(SKIN.length); i++) {
    const q = SKIN[i];
    const k = clamp((melt * 1.35 - q.e) * 2.6);
    if (k >= 1) continue;
    const an = q.a * TAU + t * 0.22;
    const l = 0.012 + 0.04 * q.b * q.b + k * 0.35;
    dot(X + (q.x + Math.cos(an) * l) * S, Y + (q.y + Math.sin(an) * l) * S, 0.8 + q.c * 1.2, blend(PALE, GOLD, k), (q.inn ? 0.16 : 0.2 + 0.42 * q.b) * (1 - k));
  }
}

// Bands of the name around one axis. Each has its own width, height, size and speed, and its names have uneven gaps.
const r = Math.random;
const band = (o) => ({ p: r(), turn: r() * TAU, gaps: Array.from({ length: 90 }, () => [r(), r(), r()]), ...o });
const NEAR = Array.from({ length: 19 }, (_, i) => {
  const h = (i / 18) * 2 - 1;
  return band({ h: h + (r() - 0.5) * 0.09, wide: 0.86 + 0.95 * Math.abs(h + 0.12) ** 1.5 + 0.55 * r(), size: 0.068 + 0.075 * r() ** 2.2, v: 0.055 + 0.06 * r(), lean: (r() - 0.5) * 0.3 });
});
const OUTER = Array.from({ length: 9 }, (_, i) => band({ out: true, h: ((i / 8) * 2 - 1) * 1.5, wide: 2.5 + 1.5 * r(), size: 0.11 + 0.12 * r(), v: 0.03 + 0.03 * r(), lean: (r() - 0.5) * 0.24 }));
const BANDS = [...OUTER, ...NEAR];
const closer = (z) => 1 / (1 - clamp(z / 4.6, -0.9, 0.62) * 0.72); // what is nearer is larger

export function sumiran(g, box, { t, u, naam }) {
  const { X, Y, R } = box;
  const { glow, dot } = tools(g);
  const o = nameOf(naam || NAAMS[0]);
  const near = ease(u / 0.92);
  const mid = Y - R * 0.02;
  const keep = g.globalAlpha;
  sky(g, box, t, () => 0, 0.8);
  glow(X, mid, R * mix(1.5, 2.6, near), EMBER, mix(0.18, 0.34, near));
  glow(X, mid, R * mix(0.3, 1, near), GOLD, 0.08 + 0.3 * near);
  glow(X, mid, R * mix(0.05, 0.42, near), LIGHT, 0.6 * ease((u - 0.45) / 0.5));
  g.globalCompositeOperation = 'lighter';

  const least = detail().share < 0.6 ? 0.62 : 0.34; // on a slower device there are fewer names, never less motion
  const names = [];
  for (const b of BANDS) {
    const r0 = b.wide * mix(1, b.out ? 0.72 : 0.2 + 0.5 * b.p, near) * (1 + 0.05 * drift(t, b.p * 9));
    const high = b.h * mix(1.22, b.out ? 1.1 : 0.86, near) + 0.05 * drift(t, b.p * 5);
    const tilt = 0.23 + 0.1 * b.lean;
    const size = b.size * mix(1, 0.86, near);
    const n = Math.min(b.gaps.length, Math.floor((TAU * r0) / (size * (o.wide * 1.22 + 0.42))));
    const go = b.turn + (t * b.v * 1.5) / r0 ** 0.5 + 0.5 * drift(t, b.p * 13, 0.7);
    for (let i = 0; i < n; i++) {
      const [a, c, d] = b.gaps[i];
      if (a < least) continue;
      const an = go + ((i + (c - 0.5) * 0.5) / n) * TAU;
      const z = Math.sin(an) * r0;
      const x = Math.cos(an) * r0;
      const h = heard(t, c, d, a);
      const side = Math.abs(Math.sin(an)); // seen from its edge it is thin and faint
      const light = (0.12 + 0.88 * h) * (z > 0 ? 1 : 0.5) * (0.25 + 0.75 * side) * (b.out ? (z > 1.2 ? 0.2 : 0.34) : 1);
      if (light < 0.02) continue;
      const blur = b.out ? (z > 1.2 ? 2 : 1) : z > 1.25 || z < -1.3 ? 1 : 0;
      const slope = (Math.cos(an) * tilt - Math.sin(an) * b.lean) * (z > 0 ? -1 : 1);
      names.push({ z, light, slope, face: Math.max(0.1, side), x: X + x * R * closer(z), y: mid + (high + z * tilt + x * b.lean) * R * closer(z), s: size * R * closer(z), look: o.look[h > 0.5 ? 0 : d < 0.72 ? 1 : 2][blur] });
    }
  }
  const put = (front) => {
    for (const q of names) {
      if (q.z > 0 !== front) continue;
      g.save();
      g.globalAlpha = keep * q.light;
      g.transform(q.face, q.slope, 0, 1, q.x, q.y);
      g.drawImage(q.look, (-o.w * q.s) / 2, (-o.h * q.s) / 2, o.w * q.s, o.h * q.s);
      g.restore();
    }
  };
  put(false);
  listener(g, box, t, ease((u - 0.28) / 0.6));
  for (let i = 0; i < few(900); i++) { // fine dust in the same current
    const q = G[i % N];
    const far = mix(0.7 + 2.4 * q.a, 0.06 + 2.3 * q.a, near);
    const an = q.b * TAU + i + (t * 0.13 * (0.6 + q.c)) / far ** 0.5 + 0.5 * drift(t, q.d * 5);
    const z = Math.sin(an) * far;
    const p = closer(z);
    dot(X + Math.cos(an) * far * R * p, mid + ((q.e * 2 - 1) * mix(1.25, 0.8, near) + z * 0.24) * R * p, 0.6 + q.c * p * 0.8, blend(EMBER, LIGHT, q.d), 0.08 + 0.42 * q.e * q.d);
  }
  put(true);
  g.globalCompositeOperation = 'source-over';
}
