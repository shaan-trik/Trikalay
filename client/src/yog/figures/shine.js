// Kapalbhati: kapal is the forehead, and bhati is to shine (Hatha Yoga Pradipika 2.35). Only the breath out is work. It is one
// sharp blow, down and out by both nostrils, and the breath in comes back by itself, softly. With every blow the light
// above grows, and it stays.
import { calmFor, push, roundOf } from './force.js';
import { G, N, TAU, EMBER, LIGHT, GOLD, mix, clamp, ease, blend, rgba, few, bump, tools } from './grains.js';

const CLEAR = [255, 247, 236];
export function shine(g) {
  const { glow, dot } = tools(g);
  const lights = roundOf(g);
  let size = 0.7, glory = 0, blow = 9, was = 'idle', count = -1, kick = 0, fell = 9, reps = 1;
  return (box, look, dt, t) => {
    const { X, Y, R } = box;
    const { k, f, n = 0, fast, round = 1, of = 1, paused } = look;
    const near = (rate) => 1 - Math.exp(-dt * rate);
    if (fast) reps = fast.reps;
    if (k === 'out' && (was !== 'out' || n !== count)) { blow = 0; kick = 1; }
    if (k === 'rest' && was !== 'rest' && was !== 'idle') fell = 0;
    was = k; count = n;
    if (!paused) blow += dt;
    fell += dt;
    kick *= Math.exp(-dt * 9);
    const moving = k === 'in' || k === 'out';
    const to = k === 'out' ? mix(0.82, 0.46, push(f, 4)) : k === 'in' ? mix(0.46, 0.82, ease(f)) : 0.72 + 0.03 * Math.sin(t * 1.4);
    size = mix(size, to, near(moving ? 40 : 3));
    const inRound = moving ? (n + (k === 'in' ? 1 : f)) / reps : k === 'rest' ? mix(1, 0.45, f) : 0;
    glory = mix(glory, k === 'idle' ? 0.35 : clamp(((round - 1) / of) * 0.45 + inRound * (0.4 + 0.6 / of)), near(3));
    const quiet = calmFor(box);
    const r = R * size, y0 = Y + R * 0.05 * kick;
    const tone = blend(blend(EMBER, GOLD, 0.3 + glory * 0.7), CLEAR, glory * 0.35);

    glow(X, Y - R * 0.2, R * (1.5 + 1.1 * glory + 0.25 * kick), blend(EMBER, GOLD, glory), 0.14 + 0.36 * glory + 0.12 * kick);
    glow(X, y0, r * 1.6, tone, 0.36 + 0.16 * glory);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    // The shining: rays above, a few at first, and with every blow more of them and longer.
    const rays = few(130);
    for (let i = 0; i < rays; i++) {
      const p = G[(i * 7 + 5) % N];
      const has = clamp(glory * 1.25 - p.a * 0.9 + 0.1) * (0.75 + 0.5 * kick);
      if (has <= 0) continue;
      const an = -TAU / 4 + (((i + 0.5) / rays) * 2 - 1) * TAU * 0.29;
      const from = r * 1.06, long = R * (0.14 + 0.72 * has * (0.5 + 0.5 * p.b)) * (0.94 + 0.06 * Math.sin(t * 2 + p.c * 30));
      const bits = 9;
      for (let q = 0; q < bits; q++) {
        const v = (q + ((p.d + t * 0.5) % 1)) / bits, d = from + long * v;
        dot(X + Math.cos(an) * d, y0 + Math.sin(an) * d, 1.5 + 2.1 * p.e * (1 - v), blend(CLEAR, GOLD, v), has * (1 - v * 0.9) * 1.1);
      }
    }
    // The blow: two jets, all at once.
    const last = Math.min(0.45, fast ? Math.max(0.2, fast.out * 0.9) : 0.45);
    if (blow < last) {
      const v = blow / last;
      for (const side of [-1, 1]) {
        for (let i = 0; i < few(150); i++) {
          const p = G[(i * 3 + (side > 0 ? 400 : 0)) % N];
          const go = push(v * (0.75 + 0.5 * p.a), 2.2);
          const an = TAU / 4 - side * (0.62 + (p.b - 0.5) * 0.62), d = r * 0.6 + R * 2.5 * go * (0.35 + 0.65 * p.c);
          const tail = R * 0.34 * (1 - v) * (0.4 + p.d);
          const x = X + Math.cos(an) * d, y = y0 + Math.sin(an) * d;
          const a = (1 - v) ** 1.1 * (0.25 + 0.7 * p.e) * quiet(x, y);
          if (a < 0.02) continue;
          g.strokeStyle = rgba(blend(CLEAR, EMBER, v * 0.7 + p.d * 0.5), a);
          g.lineWidth = 0.9 + 2 * p.e;
          g.beginPath();
          g.moveTo(x - Math.cos(an) * tail, y - Math.sin(an) * tail);
          g.lineTo(x, y);
          g.stroke();
        }
      }
    }
    // The ball: pressed in at once by the blow, and round again by itself.
    const wide = r * (1 + 0.1 * kick), tall = r * (1 - 0.16 * kick), total = few(900);
    for (let i = 0; i < total; i++) {
      const h = 1 - (2 * (i + 0.5)) / total, e = Math.sqrt(1 - h * h), an = i * 2.39996 + t * 0.25, q = G[i];
      const deep = 0.55 + 0.45 * Math.sin(an) * e, top = clamp(0.5 - h * -0.5);
      dot(X + Math.cos(an) * e * wide, y0 - h * tall, 0.8 + 1.8 * q.b * deep, blend(tone, CLEAR, q.c * 0.35 + glory * top * 0.65), (0.16 + 0.7 * deep * q.d) * (0.7 + 0.3 * top + 0.3 * glory * top));
    }
    lights(box, look, dt, kick);
    if (k === 'rest' && fell < 2.6) glow(X, Y - R * 0.3, R * 2.3, GOLD, 0.45 * bump((fell - 0.7) / 1.9));
    g.globalCompositeOperation = 'source-over';
    glow(X, y0 - r * 0.55, R * (0.35 + 0.55 * glory), CLEAR, (0.12 + 0.5 * glory) * (0.75 + 0.35 * kick));
  };
}
