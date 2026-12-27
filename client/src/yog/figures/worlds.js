// Small animations that add up to a bigger one. Rounds make a practice, practices of one kind make a row, rows make the
// sitting. Every level has its own ending, and every ending is a piece of the next.
// Each kind has a world of its own. A practice is a complete figure seen close; when it ends we step back and see it take
// its place: arches over water, lights in a seated body, flowers of a garden, diyas, layers of a mountain.
// Numbers are never even in life: in the bigger picture the size of each follows its amount, softly (by the root), so
// that 20 is grander than 4, and 4 is never small enough to feel like nothing.
// `m`, the moment, is made in shared/figure.js.
import { G, N, TAU, EMBER, LIGHT, ROSE, GOLD, PALE, LAYERS, bump, softly, sky, farOf, mix, clamp, ease, blend, rgba, wave, few, grainSize, tools, flame, rest, flowerOf, hourglass, colourOf } from './grains.js';

const bend = (a, b, c, v) => (1 - v) * (1 - v) * a + 2 * (1 - v) * v * b + v * v * c;
const doneOf = (m, i) => (i < m.k ? 1 : i > m.k ? 0 : m.phase === 'run' ? m.u : 1);

const HILL = Array.from({ length: 2200 }, () => ({ a: Math.random(), b: Math.random(), c: Math.random() }));
// Side by side, each with the room it needs. `half`: half the width of a figure of size 1.
function row(all, half, cap, y) {
  const z = softly(all);
  const S = Math.min(cap, 2.94 / (2 * half * z.reduce((a, b) => a + b, 0)));
  let x = -half * S * z.reduce((a, b) => a + b, 0);
  return z.map((v) => { const s = S * v; x += half * s; const o = { x, y: y(x, s), s }; x += half * s; return o; });
}
function spine(all) { // lights along the body, from the root up to the crown; a single one sits in the heart
  const z = softly(all), n = all.length;
  if (n === 1) return [{ x: 0, y: -0.22, s: 0.36 }];
  const S = Math.min(0.32, 1.5 / z.reduce((a, b) => a + b, 0) / 1.5);
  return z.map((v, i) => ({ x: 0, y: mix(0.55, -0.8, i / (n - 1)), s: S * v }));
}
// A seated body, only suggested: half of its outline, which is mirrored.
const BODY = [[0, -1.08], [0.13, -1.03], [0.185, -0.88], [0.15, -0.72], [0.085, -0.62], [0.1, -0.53], [0.3, -0.45], [0.43, -0.33], [0.49, -0.08], [0.56, 0.2], [0.72, 0.44], [0.98, 0.62], [1.1, 0.76], [1.0, 0.88], [0.6, 0.94], [0, 0.96]];
const LEN = BODY.map((q, i) => (i ? Math.hypot(q[0] - BODY[i - 1][0], q[1] - BODY[i - 1][1]) : 0));
const ALL_LEN = LEN.reduce((a, b) => a + b, 0);
function bodyAt(v) {
  let d = v * ALL_LEN, i = 1;
  while (i < BODY.length - 1 && d > LEN[i]) d -= LEN[i++];
  const u = d / LEN[i], [a, b, c, e] = [BODY[Math.max(0, i - 2)], BODY[i - 1], BODY[i], BODY[Math.min(BODY.length - 1, i + 1)]];
  const cr = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * u ** 3);
  return [cr(0), cr(1)];
}
// Flowers on their stems, some tall and some low, as in any garden. More verses, a larger flower.
function garden(all) {
  const n = all.length, z = softly(all);
  if (n === 1) return [{ x: 0, y: -0.38, s: 0.62 }];
  const S = Math.min(0.5, 0.25 + 0.6 / n), wide = n === 2 ? 0.62 : 0.98;
  const level = n === 2 ? [-0.2, -0.62] : n === 3 ? [-0.12, -0.72, -0.2] : n < 6 ? [0.02, -0.66, -0.02, -0.74, -0.06] : [-0.2, -0.82, 0.22, -0.52, -0.95, 0.1, -0.45, -0.86, 0.24, -0.3];
  return z.map((v, i) => ({ x: mix(-wide, wide, i / (n - 1)), y: level[i % level.length], s: S * mix(0.72, 1, (v - 0.42) / 0.58) }));
}
const WORLD = {
  dhyan: spine,
  yoga: (all) => row(all, 1.17, 0.56, (x, s) => 0.62 - SEA * s),
  ritual: (all) => row(all, 0.95, 0.5, (x) => 0.55 - 0.16 * x * x),
  bhajan: garden,
  timer: (all) => row(all, 0.8, 0.38, () => -0.76),
};

// Yoga: every round the sun draws one arc, the arcs make an arch, the arches stand under one great arch.
const SEA = 0.5;
function arch(g, R, { t, rounds, at, fresh, sun = 0 }) { // at: how many rounds are drawn, as 1.4
  const { glow, dot } = tools(g);
  const sea = SEA * R;
  const arcs = Math.min(rounds, 24); // past 24, one arc holds several rounds and brightens with each
  const each = rounds / arcs;
  const per = few(clamp(1900 / arcs, 80, 230));
  const now = Math.min(arcs - 1, Math.floor(Math.min(at, rounds - 1e-6) / each));
  const band = 0.045 * Math.min(1, 5 / arcs + 0.15);
  for (let j = 0; j <= now; j++) {
    const held = clamp((at - j * each) / each); // how much of this arc is earned
    const round = at - Math.floor(at);
    const live = sun && j === now;
    const part = live ? (each > 1 && held * each > 1 ? 1 : round) : 1;
    if (!part) continue;
    const rad = R * (arcs > 1 ? mix(arcs > 6 ? 0.32 : 0.5, 1.12, j / (arcs - 1)) : 1);
    const lit = fresh > 0 && j === (sun ? now - (each > 1 ? 0 : 1) : now) ? fresh : 0;
    const c = blend(EMBER, GOLD, (j + 1) / arcs);
    const full = live && each > 1 ? 0.35 + 0.65 * held : 1;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < per; i++) {
      const p = G[(i + j * 131) % N];
      const v = (i + p.a) / per;
      if (v > part) break;
      const an = Math.PI * v;
      const r = rad * (1 + (p.b - 0.5) * band + 0.006 * Math.sin(t * 1.3 + p.c * 30));
      dot(-Math.cos(an) * r, sea - Math.sin(an) * r * 1.12, (0.9 + p.c * 1.5) * (arcs > 10 ? 0.8 : 1) + lit, blend(c, LIGHT, p.d * 0.5 + lit * 0.6), (0.3 + 0.55 * p.e) * full + lit * 0.4);
    }
    if (live && round > 0) {
      const an = Math.PI * round;
      const x = -Math.cos(an) * rad, y = sea - Math.sin(an) * rad * 1.12;
      const up = ease(Math.sin(an) * 4 + 0.1);
      glow(x, y, R * 0.75, c, 0.5 * up); glow(x, y, R * 0.26, LIGHT, 0.75 * up);
      for (let i = 0; i < few(300); i++) {
        const p = G[(i * 3) % N];
        const ray = i > 220;
        const w = ray ? Math.round(p.a * 16) / 16 * TAU + t * 0.05 : p.a * TAU + t * 0.12;
        const v = (p.b + t * 0.09) % 1;
        const q = R * (ray ? 0.18 + v * 0.28 : 0.15 * Math.sqrt(p.b));
        dot(x + Math.cos(w) * q, y + Math.sin(w) * q, 0.8 + p.c * 1.6, blend(c, LIGHT, p.d), (ray ? 0.7 * (1 - v) : 0.35 + 0.6 * p.e) * up);
      }
    }
    g.globalCompositeOperation = 'source-over';
  }
}
function diya(g, R, { t, rounds, at, pulse }) {
  const { glow, dot } = tools(g);
  const f = clamp(at / rounds);
  const base = R * 0.3;
  const H = R * mix(0.22, 1, ease(f)) * (1 + 0.16 * pulse);
  const flick = 1 + 0.03 * Math.sin(t * 5.1) + 0.02 * Math.sin(t * 8.3) + 0.2 * pulse;
  glow(0, base - H * 0.42, (R * 0.5 + H * 0.9) * flick, EMBER, 0.42);
  glow(0, base - H * 0.3, H * 0.55 * flick, GOLD, 0.7);
  g.globalCompositeOperation = 'lighter';
  flame(g, 0, base - 2, H, R * mix(0.12, 0.27, f), t, 1, 0, 520, 0);
  for (let i = 0; i < few(300); i++) {
    const p = G[(i * 3) % N];
    const an = Math.PI * p.a, lip = p.c < 0.35;
    const x = Math.cos(an) * R * 0.44 * (lip ? 1 : Math.sqrt(p.b));
    dot(x, base + (lip ? 0 : Math.sin(an) * R * 0.2 * Math.sqrt(p.b)), 1 + p.d * 1.5, blend(EMBER, GOLD, 1 - Math.abs(x) / (R * 0.44)), (lip ? 0.8 : 0.42) * (0.4 + 0.6 * p.e));
  }
  const lamps = rounds > 1 ? Math.min(rounds, 28) : 0; // one small lamp for every step, in tiers of up to seven
  const tiers = Math.ceil(lamps / 7), each = rounds / Math.max(1, lamps);
  const small = mix(1, 0.72, clamp((lamps - 5) / 10));
  for (let j = 0, tier = 0, i = 0; j < lamps; j++, i++) {
    const inTier = Math.floor(lamps / tiers) + (tier >= tiers - (lamps % tiers) ? 1 : 0);
    const x = (i - (inTier - 1) / 2) * R * Math.min(0.5, 1.75 / Math.max(3, Math.ceil(lamps / tiers)));
    const y = base + R * (0.42 + tier * 0.23 + 0.08 * bump((i + 0.5) / inTier));
    const on = ease((at / each - j - 0.82) / 0.18);
    g.fillStyle = rgba(blend(PALE, EMBER, on), 0.25 + 0.45 * on);
    g.beginPath(); g.ellipse(x, y, R * 0.075 * small, R * 0.027 * small, 0, 0, Math.PI); g.fill();
    if (on > 0.01) { glow(x, y - R * 0.06, R * 0.26 * small, GOLD, 0.6 * on); flame(g, x, y, R * 0.21 * on * small, R * 0.05 * small, t * 1.2, on, 600 + j * 40, lamps > 10 ? 20 : 34, j * 1.7); }
    if (i === inTier - 1) { tier++; i = -1; }
  }
  g.globalCompositeOperation = 'source-over';
}
const SONGS = ['lotus', 'marigold', 'hibiscus', 'rose', 'champa']; // when the person has not chosen
const flowerAt = (all, i) => all[i].flower || SONGS[i % SONGS.length];

// All the songs in one flower. Each song is one ring in the colour of its own flower, a petal for every verse.
function blossom(g, { X, Y, R, W, H }, m, { sx, sy, slots, whole }) {
  const { t, n, all } = m;
  const { glow, dot } = tools(g);
  const cy = Y - R * 0.06;
  const song = 0.5 + 0.28 * Math.sin(t * 1.3) + 0.2 * Math.sin(t * 2.9); // it trembles with the sound
  const hue = (i) => colourOf(flowerAt(all, i), all[i].colour);
  const full = ease((whole - 0.4) / 0.4);
  glow(X, cy, R * 2.3 * full, ROSE, 0.34 * full); glow(X, cy, R * 1.2 * full, GOLD, 0.2 * full);
  g.globalCompositeOperation = 'lighter';
  const rings = n === 1 ? 3 : n === 2 ? 4 : Math.min(n, 5); // one or two songs still make a full flower, and many share a ring
  for (let ring = rings - 1; ring >= 0; ring--) {
    const mine = []; for (let q = ring % n; q < n; q += rings) mine.push(q); // the songs of this ring
    const count = clamp(mine.reduce((a, q) => a + all[q].amount, 0), 7 + ring * 2, 11 + ring * 3);
    const from = R * (0.08 + (ring * 0.72) / rings), to = R * (0.2 + ((ring + 1) * 1.16) / rings);
    const lay = 1500 / Math.sqrt(rings) * (0.5 + 0.7 * (ring + 1) / rings);
    const each = few(clamp(lay / count, 26, 170));
    for (let j = 0; j < count; j++) {
      const i = mine[j % mine.length], c = hue(i);
      const open = ease((whole - 0.3) * 3.1 - (ring / rings) * 0.75 - (j / count) * 0.12);
      const mid = ((j + (ring % 2) * 0.5) / count) * TAU - TAU / 4 + (ring % 2 ? -1 : 1) * t * 0.022;
      const shake = 1 + 0.028 * song * Math.sin(t * 5 + j * 2.1 + ring) + 0.012 * Math.sin(t * 0.9 + ring);
      const long = (to - from) * mix(0.5, 1, open) * shake;
      const wide = Math.min(long * 0.46, ((Math.PI * (from + long * 0.62)) / count) * 1.12) * mix(0.45, 1, open);
      for (let q = 0; q < each; q++) {
        const e = G[(q * 7 + j * 61 + ring * 211) % N];
        const rim = e.e < 0.74;
        const v = rim ? 1 - (1 - e.a) ** 1.4 : Math.sqrt(e.a);
        const w = (rim ? Math.sign(e.b - 0.5) * (1 - 0.1 * e.d ** 2) : e.b * 2 - 1) * wide * Math.sin(Math.PI * clamp(v ** 1.45)) ** 0.7;
        const d = from + v * long;
        const gx = X + Math.cos(mid) * d - Math.sin(mid) * w, gy = cy + Math.sin(mid) * d + Math.cos(mid) * w;
        const fly = ease((whole - 0.2 - e.c * 0.12 - (i / n) * 0.06) / 0.34); // it comes from its own flower, on the wind
        if (!fly) continue;
        const an = e.a * TAU, o = slots[i], r0 = o.s * R * 0.9 * Math.sqrt(e.b);
        const fx = sx(o.x) + Math.cos(an) * r0, fy = sy(o.y) + Math.sin(an) * r0;
        const turn = (1 - fly) * fly * (3.4 + e.d), dx = mix(fx - X, gx - X, fly), dy = mix(fy - cy, gy - cy, fly);
        const px = X + dx * Math.cos(turn) - dy * Math.sin(turn), py = cy + dx * Math.sin(turn) + dy * Math.cos(turn);
        const lit = bump((whole - 0.62) * 3.4 - (ring / rings) * 0.6);
        dot(px, py, 0.85 + e.c * 1.5 + lit * 0.6, blend(c, LIGHT, (rim ? 0.26 * e.d : 0.05) + 0.2 * (1 - v) * (1 - ring / rings) + lit * 0.28), (rim ? 0.42 + 0.58 * e.d : 0.1 + 0.26 * e.d) * Math.min(1, fly * 5) * mix(0.75, 1, open));
      }
    }
  }
  for (let i = 0; i < few(260); i++) { // and its fragrance goes out
    const e = G[(i * 4 + 2) % N], v = (e.a + t * 0.05 * (0.6 + e.b)) % 1, an = e.c * TAU + v * 0.7;
    const r = R * 0.9 + v * Math.hypot(W / 2, H / 2) * 0.8;
    dot(X + Math.cos(an) * r, cy + Math.sin(an) * r, 1 + e.d * 1.7, blend(hue(i % n), LIGHT, 0.35), 0.8 * full * (1 - v) * Math.min(1, v * 6));
  }
  g.globalCompositeOperation = 'source-over';
  glow(X, cy, R * (0.24 + 0.05 * song) * full, GOLD, 0.8 * full); glow(X, cy, R * (0.16 + 0.03 * song) * full, LIGHT, 0.95 * full);
}
export function stepBack(g, full, kind, m) {
  const box = kind === 'dhyan' ? { ...full, R: full.R * 0.9, Y: full.Y + full.R * 0.08 } : full; // room above the crown
  const { X, Y, R, W, H } = box;
  const { t, k, n, phase, p } = m;
  const { glow, dot } = tools(g);
  const world = WORLD[kind];
  const slots = world(m.all);
  const last = k === n - 1;
  // How close we stand: 1 is close to one practice, 0 is far enough to see them all.
  let near = 1, to = slots[k];
  if (phase === 'whole') near = 0;
  else if (phase === 'place') {
    if (last) near = 1 - ease(p / 0.5);
    else if (p < 0.5) near = 1 - ease((p - 0.04) / 0.32);
    else { near = ease((p - 0.68) / 0.32); to = slots[k + 1]; }
  }
  const zoom = Math.exp(mix(0, Math.log(1 / to.s), near));
  const cam = 1 - (1 - near) / zoom;
  const sx = (x) => X + (x - to.x * cam) * zoom * R;
  const sy = (y) => Y + (y - to.y * cam) * zoom * R;
  const whole = phase === 'whole' ? p : 0;
  const settle = phase === 'place' ? clamp((p - 0.3) / 0.38) : phase === 'whole' ? 1 : 0; // it arrives in its place
  const total = (k + (phase === 'run' ? 0 : settle)) / n;
  const reach = farOf(box);
  const far = 1 - near;
  sky(g, box, t, (d) => (kind === 'dhyan' || kind === 'bhajan' ? wave(clamp((whole - 0.55) / 0.45), d, reach) : 0) + (phase === 'place' ? wave(p, d, reach) * 0.5 : 0), kind === 'dhyan' ? 1.6 : 1);
  grainSize(zoom ** 0.5);

  if (kind === 'bhajan') slots.forEach((o, i) => { o.x += 0.022 * far * Math.sin(t * 0.7 + i * 1.3); o.y += 0.01 * far * Math.sin(t * 0.9 + i * 2.1); }); // they sway with the song

  // What lies behind: the bigger picture itself.
  if (kind === 'yoga') {
    const sea = sy(0.62);
    const great = ease(whole / 0.5), risen = ease((whole - 0.35) / 0.5);
    glow(X, sea, R * 2.4, EMBER, 0.12 + 0.12 * total + 0.26 * risen);
    if (whole) {
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < few(620); i++) { // the great arch, climbing from both sides to meet above them all
        const q = G[i];
        const v = (i + q.a) / few(620);
        if (Math.min(v, 1 - v) > great * 0.5) continue;
        const an = Math.PI * v, r = R * 1.52 * (1 + (q.b - 0.5) * 0.05);
        dot(X - Math.cos(an) * r, sea - Math.sin(an) * r * 1.12, 1 + q.c * 1.8, blend(GOLD, LIGHT, q.d * 0.7), (0.35 + 0.6 * q.e));
      }
      const y = sea - R * 1.02 * risen;
      glow(X, y, R * 1.5, GOLD, 0.6 * risen); glow(X, y, R * 0.55, LIGHT, 0.85 * risen);
      for (let i = 0; i < few(700); i++) {
        const q = G[i], ray = i > 480, v = (q.b + t * 0.08) % 1;
        const an = ray ? Math.round(q.a * 24) / 24 * TAU + t * 0.03 : q.a * TAU + t * 0.1;
        const r = R * (ray ? 0.34 + v * 0.5 : 0.29 * Math.sqrt(q.b));
        dot(X + Math.cos(an) * r, y + Math.sin(an) * r, 1 + q.c * 1.8, blend(GOLD, LIGHT, q.d), (ray ? 0.75 * (1 - v) : 0.4 + 0.6 * q.e) * risen);
      }
      g.globalCompositeOperation = 'source-over';
    }
    const span = Math.max(R * 1.8, Math.min(W * 0.5, R * 2.8));
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < few(560); i++) {
      const q = G[(i * 7) % N];
      const down = q.a ** 1.5;
      const x = X + ((((q.b * 2 - to.x * cam * zoom * R / span) % 2) + 3) % 2 - 1) * span;
      let light = 0.25 * total + 0.9 * risen * Math.exp(-(((x - X) / (R * 0.5)) ** 2)) + 0.3 * risen;
      slots.forEach((o, i2) => { const has = doneOf(m, i2); if (has) light += 0.65 * has * Math.exp(-(((x - sx(o.x)) / (R * o.s * zoom)) ** 2)); });
      const edge = 1 - (Math.abs(x - X) / span) ** 3;
      g.fillStyle = rgba(blend(PALE, GOLD, light * 1.4), clamp((0.08 + light * 0.75) * (0.5 + 0.5 * Math.sin(t * (1 + q.c * 1.4) + q.d * 50)) * (1 - down * 0.8) * edge));
      g.fillRect(x, sea + 5 + down * R * 0.55, 2 + q.e * 6, 1.3);
    }
    g.globalCompositeOperation = 'source-over';
    const line = g.createLinearGradient(X - span, 0, X + span, 0);
    line.addColorStop(0, rgba(LIGHT, 0)); line.addColorStop(0.5, rgba(LIGHT, 0.26)); line.addColorStop(1, rgba(LIGHT, 0));
    g.fillStyle = line; g.fillRect(X - span, sea, span * 2, 1);
  }
  const flown = kind === 'bhajan' ? ease((whole - 0.24) / 0.34) : 0; // the garden gives its petals to the one flower
  if (kind === 'bhajan' && far > 0.01) {
    const ground = 1.24;
    glow(X, sy(ground), R * 1.9, [96, 190, 130], 0.16 * far * (0.4 + 0.6 * total) * (1 - 0.6 * flown));
    g.globalCompositeOperation = 'lighter';
    slots.forEach((o, i) => {
      const up = i < k || whole ? 1 : i === k && phase === 'place' ? ease(settle * 1.1) : 0;
      const x0 = o.x * 0.42, bend1 = o.x * 0.38 + 0.12 * (i % 2 ? 1 : -1), mid1 = mix(ground, o.y, 0.55);
      const stem = (v) => [bend(x0, bend1, o.x, v), bend(ground, mid1, o.y, v)];
      const count = Math.round(210 / Math.max(1, n / 4));
      for (let q = 0; q < count; q++) {
        const e = G[(q + i * 97) % N], v = e.a * 0.97, [x, y] = stem(v);
        const on = v < up, w = 0.022 * (1 - v * 0.5);
        const pass = Math.exp(-(((v - (((t * 0.35 + i * 0.31) % 1.6))) / 0.09) ** 2)); // the sap that feeds the flower
        dot(sx(x + (e.b - 0.5) * w), sy(y), 0.8 + e.c * 1.2 + pass * 0.6, on ? blend([92, 176, 112], LIGHT, e.d * 0.35 + pass * 0.5) : PALE, (on ? 0.25 + 0.55 * e.e + pass * 0.3 : 0.05) * far * (1 - 0.93 * flown));
      }
      for (let l = 0; l < 3; l++) { // its leaves
        const v0 = 0.24 + l * 0.2, open = ease((up - v0) * 5);
        if (!open) continue;
        const [x, y] = stem(v0), side = (l + i) % 2 ? 1 : -1, an = -0.55 + 0.05 * Math.sin(t * 0.8 + l + i), long = (0.36 - l * 0.06) * open * Math.min(1, 2.2 / Math.sqrt(n));
        for (let q = 0; q < 46; q++) {
          const e = G[(q * 3 + l * 59 + i * 171) % N], rim = e.e > 0.45;
          const u = e.a, w = Math.sin(Math.PI * u ** 0.8) * long * 0.17 * (rim ? Math.sign(e.b - 0.5) : e.b * 2 - 1);
          const lx = Math.cos(an) * u * long - Math.sin(an) * w, ly = Math.sin(an) * u * long + Math.cos(an) * w + 0.16 * long * u * u;
          dot(sx(x + side * lx), sy(y + ly), 0.8 + e.c * 1.1, blend([92, 176, 112], GOLD, e.d * 0.45), (rim ? 0.3 + 0.5 * e.d : 0.12 + 0.25 * e.d) * open * far * (1 - 0.93 * flown));
        }
      }
    });
    g.globalCompositeOperation = 'source-over';
  }
  if (kind === 'timer') { // the hill that all the tasks build together
    const top = -0.12, foot = 1.12;
    const sum = m.all.reduce((a, x) => a + x.amount, 0);
    let add = 0; const levels = m.all.map((x, i) => (i === n - 1 ? 2 : (add += x.amount / sum)));
    const moon = ease((whole - 0.1) / 0.6); // a crescent rises over the finished peak
    if (moon) {
      const y = sy(mix(0.35, -0.62, moon)), q0 = R * 0.3;
      glow(X, y, R * 1.7, [150, 190, 255], 0.42 * moon); glow(X, y + q0 * 0.5, R * 0.5, LIGHT, 0.4 * moon);
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < few(1100); i++) {
        const q = G[i], an = q.a * TAU, r = q0 * Math.sqrt(q.b), dx = Math.cos(an) * r, dy = Math.sin(an) * r;
        if (Math.hypot(dx, dy + q0 * 0.52) < q0 * 0.92) continue;
        dot(X + dx, y + dy, 1 + q.c * 1.8, blend([200, 220, 255], LIGHT, q.d), (0.5 + 0.5 * q.e) * moon);
      }
      g.globalCompositeOperation = 'source-over';
    }
    if (far > 0.01) for (let i = 0; i < few(2200); i++) {
      const q = G[i % N], q2 = HILL[i];
      const v = 1 - Math.sqrt(q2.a); // a layer is as thick as the time it took // height, more grains where it is wide
      const band = levels.findIndex((e) => 1 - q2.a < e);
      const has = band < k ? 1 : band > k ? 0 : settle;
      const under = band ? 1 - Math.sqrt(1 - levels[band - 1]) : 0, inBand = (v - under) / (1 - Math.sqrt(Math.max(0, 1 - levels[band])) - under);
      const rough = 0.06 * Math.sin(v * 17) + 0.03 * Math.sin(v * 41);
      const x = (q2.b * 2 - 1) * (1 - v) * (1.38 + rough);
      const y = mix(foot, top, v) + 0.03 * Math.sin(x * 9);
      const land = clamp(has * 1.15 - inBand * 0.9 - 0.02) * 6;
      const snow = whole ? ease((whole - 0.35) / 0.4) * clamp((v - 0.45 + 0.1 * Math.sin(x * 23)) * 5) : 0; // and its light turns the top to snow
      const c = blend(LAYERS[band % LAYERS.length], snow ? [226, 236, 255] : LIGHT, snow * 0.9 + q.c * 0.35 + (band === k && phase !== 'run' ? 0.5 * bump(phase === 'place' ? (p - 0.5) * 2 : whole * 3) : 0));
      const a = (0.25 + 0.6 * q.d) * far;
      dot(sx(x), sy(y), 1 + q2.c * 1.7, land > 0 ? c : PALE, land > 0 ? a * Math.min(1, land) : 0.05 * far);
    }
  }
  if (kind === 'ritual' && whole) { // all the flames rise and burn as one
    const rise = ease(whole / 0.45), burn = ease((whole - 0.3) / 0.45);
    g.globalCompositeOperation = 'lighter';
    slots.forEach((o, j) => { for (let i = 0; i < few(170); i++) {
      const q = G[(i + j * 190) % N];
      const v = (q.a + t * 0.22) % 1;
      if (v > rise) continue;
      const e = ease(v);
      dot(sx(mix(o.x, 0, e)) + Math.sin(v * 6 + q.b * 9 + t) * R * 0.035, sy(mix(o.y - 0.18, -0.28, v) - 0.22 * bump(v) * Math.abs(o.x)), 1 + q.c * 1.7, blend(GOLD, LIGHT, q.d), 0.75 * bump(v) + 0.1);
    } });
    g.globalCompositeOperation = 'source-over';
    glow(X, sy(-0.75), R * 1.7 * burn, EMBER, 0.55); glow(X, sy(-0.6), R * 0.75 * burn, GOLD, 0.75);
    g.globalCompositeOperation = 'lighter';
    if (burn > 0) flame(g, X, sy(-0.22), R * 1.2 * burn, R * 0.36 * burn, t, 1, 0, 900, 0);
    g.globalCompositeOperation = 'source-over';
  }
  const join = kind === 'dhyan' ? ease((whole - 0.42) / 0.3) : 0;
  if (kind === 'dhyan') {
    const crown = sy(-1.12), full = ease((whole - 0.4) / 0.4);
    const up = whole ? mix(1.0, -1.25, ease(whole / 0.5)) : 9; // light climbs from the root to the crown
    const seen = far * (0.3 + 0.45 * total) + 0.35 * full;
    if (whole) { glow(X, sy(-0.1), R * 2.6, EMBER, 0.5 * full); glow(X, crown, R * 1.3 * full, LIGHT, 0.9 * full); }
    g.globalCompositeOperation = 'lighter';
    if (far > 0.01) for (let i = 0; i < few(1100); i++) {
      const q = G[i], side = i % 2 ? 1 : -1, [bx, by] = bodyAt(q.a);
      const loose = 0.02 + 0.05 * q.b * q.b, an = q.c * TAU + t * 0.3;
      const lit = Math.exp(-(((by - up) / 0.14) ** 2)) + full * 0.35;
      dot(sx(side * bx + Math.cos(an) * loose * (1 + 0.2 * Math.sin(t * 0.62))), sy(by + Math.sin(an) * loose), 0.8 + q.d * 1.3 + lit * 0.6, blend(PALE, LIGHT, lit), (0.2 + 0.6 * q.e) * seen + lit * 0.35);
    }
    if (far > 0.01) for (let i = 0; i < few(260); i++) { // the path between them
      const q = G[(i * 3) % N], y = mix(0.8, -1.1, q.a), lit = whole && y > up ? 1 : 0;
      dot(sx((q.b - 0.5) * 0.02), sy(y), 0.8 + q.c, blend(EMBER, LIGHT, q.d), (0.14 + 0.6 * lit) * far * (0.4 + 0.6 * q.e) * (y > slots[k].y || whole ? 1 : 0.4));
    }
    if (full) for (let i = 0; i < few(420); i++) { // and opens above the crown
      const q = G[(i * 2) % N], v = (q.a + t * 0.12) % 1, an = -TAU / 4 + (q.b - 0.5) * 2.1;
      dot(X + Math.cos(an) * v * R * 1.5, crown + Math.sin(an) * v * R * 0.9, 1 + q.c * 1.6, LIGHT, 0.75 * full * (1 - v) * Math.min(1, v * 6));
    }
    g.globalCompositeOperation = 'source-over';
  }

  // The practices, each a complete figure in its own place.
  slots.forEach((o, i) => {
    const has = doneOf(m, i);
    const x = sx(o.x), y = sy(o.y), z = zoom * o.s, rounds = m.all[i].rounds;
    if (x < -R * 1.6 * z || x > W + R * 1.6 * z) return;
    if (!has && !(i === k && phase === 'run')) { // a place that is waiting
      const w = 0.5 + 0.5 * Math.sin(t * 0.9 + i);
      if (kind !== 'timer') glow(x, y, R * 0.13, PALE, (0.22 + 0.12 * w) * far);
      return;
    }
    const mine = i === k;
    const over = mine ? (phase === 'run' ? 0 : phase === 'place' ? Math.max(0.0001, p * 1.5) : 1) : 1;
    let a = g.globalAlpha;
    const keep = a;
    if (!mine && phase !== 'whole') a *= mix(1, 0.45, near);
    if (kind === 'timer') a *= i < k || phase === 'whole' ? 0 : 1 - settle;
    if (kind === 'yoga' || kind === 'timer') a *= 1; else a *= 1 - join * 0.35;
    if (kind === 'bhajan') a *= 1 - 0.95 * flown;
    if (a < 0.01) return;
    g.save(); g.globalAlpha = a; g.translate(x, y); g.scale(z, z); grainSize(1 / Math.max(0.3, z) ** 0.62);
    const at = mine && phase === 'run' ? m.r + m.ru : rounds;
    const fresh = mine ? Math.max(m.flash, over && over < 1 ? bump(over * 1.3) : 0) : 0;
    const share = z > 0.75 ? 1 : mix(0.55, 1, clamp((z - 0.4) / 0.35));
    if (kind === 'dhyan') rest(g, R, { t: t + i * 9, f: has, over, share });
    if (kind === 'yoga') arch(g, R, { t, rounds, at, fresh, sun: mine && phase === 'run' ? 1 : 0 });
    if (kind === 'ritual') diya(g, R, { t: t + i * 3, rounds, at, pulse: fresh });
    if (kind === 'bhajan') { const v = Math.floor(at); flowerOf(g, R, { t: t + i * 5, f: Math.min(1, (v + ease((at - v) * 1.25)) / rounds), over: mine ? over : 1, level: 0.3 + 0.08 * Math.sin(t * 1.3) + 0.4 * fresh, flower: flowerAt(m.all, i), colour: m.all[i].colour, share }); }
    if (kind === 'timer') hourglass(g, R, { t, f: has, over: mine ? over : 1, share });
    g.restore(); g.globalAlpha = keep;
  });
  grainSize(1);
  if (kind === 'bhajan' && whole) blossom(g, box, m, { sx, sy, slots, whole });
  if (kind === 'timer' && phase === 'place' && settle > 0 && settle < 1) { // its sand goes down into the hill
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < few(300); i++) {
      const q = G[i], v = (q.a + t * 0.8) % 1, o = slots[k];
      const end = (q.b * 2 - 1) * (1 - k / n) * 0.9;
      dot(sx(mix(o.x, end, ease(v))), sy(mix(o.y + 0.3, mix(1.0, -0.05, k / n), v * v)), 1 + q.c * 1.5, blend(LAYERS[k % 4], LIGHT, q.d * 0.5), 0.8 * bump(settle) * Math.min(1, v * 6));
    }
    g.globalCompositeOperation = 'source-over';
  }
  grainSize(1);
}
