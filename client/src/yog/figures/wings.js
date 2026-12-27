// Pranayam: the wings of the breath. It is called hamsa, the swan: ham as it goes, sa as it comes. While a person breathes there is only the live
// ball, exactly as it is on our site. When a practice ends the ball rests in the heart, and one row of feathers opens on
// both sides, the moon on the left and the sun on the right: a feather for every breath. At the end the wings fly.
import { G, N, EMBER, GOLD, LIGHT, PALE, bump, softly, sky, farOf, mix, clamp, ease, blend, wave, few, tools } from './grains.js';

const MOON = [190, 172, 255], SUN = [255, 178, 56];
const cubic = (a, b, c, d, v) => (1 - v) ** 3 * a + 3 * (1 - v) ** 2 * v * b + 3 * (1 - v) * v * v * c + v ** 3 * d;
export function wings(g, box, kind, m, live) { // `live` is the ball
  const { X, Y, R } = box;
  const { t, k, n, phase, p } = m;
  const { glow, dot } = tools(g);
  const last = k === n - 1;
  if (phase === 'run') { live(box, m.look, m.dt, t); return; }
  const whole = phase === 'whole' ? p : 0;
  const go = phase === 'whole' ? 1 : ease(p / 0.3);
  const back = phase === 'place' && !last ? ease((p - 0.78) / 0.22) : 0;
  const keep = g.globalAlpha;
  const reach = farOf(box);
  sky(g, box, t, (d) => wave(clamp((whole - 0.4) / 0.6), d, reach) + (phase === 'place' ? 0.4 * wave(p, d, reach) : 0));
  g.globalAlpha = keep * go * (1 - back);

  const fly = ease((whole - 0.12) / 0.4);
  const beat = Math.sin(t * 1.05) * mix(0.035, 0.12, fly) - 0.1 * fly; // the wings are never quite still
  const lift = -0.12 * fly + 0.03 * fly * Math.sin(t * 1.05 + 1.2);
  const cy = 0.34 + lift;
  const sweep = whole ? mix(-0.2, 1.7, ease(whole / 0.6)) : 9; // light runs from the heart to the tips
  let done = 0; for (let i = 0; i < n; i++) done += (i < k || whole ? 1 : i === k ? ease((p - 0.2) / 0.4) : 0) / n;
  for (const [side, c] of [[-1, MOON], [1, SUN]]) glow(X + side * R * 0.75, Y + (cy - 0.42) * R, R * 1.5, c, (0.1 + 0.2 * done) + 0.14 * fly);
  g.globalCompositeOperation = 'lighter';
  const z = softly(m.all), sum = z.reduce((a, b) => a + b, 0);
  let edge = 0;
  const bands = z.map((v) => { const a = edge; edge += v / sum; return [a, edge]; });
  for (const side of [-1, 1]) {
    const c = side < 0 ? MOON : SUN;
    const place = (x, y) => { // the whole wing turns a little at the shoulder, more towards its tip
      const turn = beat * (0.35 + 0.65 * Math.min(1.4, x)), co = Math.cos(turn), sn = Math.sin(turn);
      return [X + side * (x * co - y * sn) * R, Y + (cy + x * sn + y * co) * R];
    };
    const bone = (v) => [cubic(0.1, 0.22, 0.56, 0.73, v), cubic(0.02, -0.62, -0.78, -0.6, v)];
    for (let i = n - 1; i >= 0; i--) {
      const own = m.all[i].fast ? (side < 0 ? EMBER : GOLD) : c; // fast breath leaves feathers of fire
      const has = i < k || whole ? 1 : i > k ? 0 : clamp((p - 0.22) / 0.42);
      const lit = i === k && phase === 'place' ? bump((p - 0.25) / 0.5) : 0;
      const breaths = m.all[i].amount;
      const count = clamp(breaths, 13, 26); // a feather for every breath, and never a bare wing
      const [a0, a1] = bands[i];
      const grains = few(clamp(2100 / count / n ** 0.4, 44, 150));
      for (let f = 0; f < count; f++) {
        const v = (f + 0.5) / count;
        const out = ease(has * 1.9 - v * 0.9); // they open one after another, from the body to the tip
        if (!out && has) continue;
        const [bx, by] = bone(v);
        const long = mix(0.52, 0.96, v ** 0.8) * (1 + 0.05 * Math.sin(f * 2.4));
        const from = a0 * 0.62 * long, to = a1 * long * mix(0.4, 1, out || 0.6);
        const dir = mix(1.7, -0.62, v ** 0.9) + i * 0.035 + (1 - (out || 1)) * 0.5; // the inner ones fall, the outer ones reach
        const curl = 0.34 * (1 - v * 0.6);
        const wide = Math.min(0.062, (0.8 / count) * mix(0.8, 1.2, v)) * (0.55 + 0.45 * to);
        for (let q = 0; q < (has ? grains : 9); q++) {
          const e = G[(q * 5 + f * 47 + i * 211) % N];
          const shaft = e.e < 0.2, rim = e.e > 0.52;
          const u = rim ? 1 - (1 - e.a) ** 1.6 : e.a;
          const d = mix(from, to, u);
          const body = Math.sin(Math.PI * clamp(0.06 + 0.94 * u ** 1.25)) ** 0.85 * wide;
          const w = shaft ? 0 : rim ? Math.sign(e.b - 0.5) * body : (e.b * 2 - 1) * body;
          const an = dir + curl * d;
          const x = bx + Math.cos(an) * d - Math.sin(an) * w, y = by + Math.sin(an) * d + Math.cos(an) * w;
          const [px, py] = place(x, y);
          const at = Math.hypot(x, y);
          const near = Math.exp(-(((at - sweep) / 0.17) ** 2));
          const shine = clamp(lit * 0.5 + near);
          const tone = blend(blend(own, LIGHT, 0.55 - 0.5 * u + e.d * 0.25), LIGHT, shine * 0.7);
          dot(px, py, 0.75 + e.c * 1.25 + shine * 0.7, has ? tone : PALE, has ? ((shaft ? 0.55 : rim ? 0.34 + 0.55 * e.d : 0.1 + 0.3 * e.d) * out * (0.82 + 0.18 * Math.sin(t * 1.4 + v * 5 + i)) + shine * 0.3) : 0.08);
        }
      }
    }
    for (let q = 0; q < few(240); q++) { // the leading edge that carries them
      const e = G[(q * 3 + 40) % N], v = e.a, [bx, by] = bone(v);
      const w = 0.03 * (1 - v * 0.6);
      const [px, py] = place(bx + (e.b - 0.5) * w, by + (e.c - 0.5) * w);
      dot(px, py, 0.9 + e.d * 1.3, blend(c, LIGHT, 0.5), (0.3 + 0.6 * e.e) * Math.min(1, done * 3));
    }
  }
  if (whole > 0.25) for (let q = 0; q < 170; q++) { // down that comes loose and rises
    const e = G[(q * 4 + 3) % N], v = (e.a + t * 0.05 * (0.6 + e.b)) % 1, side = e.c < 0.5 ? -1 : 1;
    dot(X + side * (0.2 + e.d * 1.25) * R + Math.sin(t * 0.8 + e.e * 30) * 12, Y + (0.6 - v * 2.1) * R, 1 + e.b * 1.7, blend(side < 0 ? MOON : SUN, LIGHT, 0.5), 0.75 * fly * bump(v));
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = keep;

  // The live ball rests in the heart, and comes back large for the next practice.
  const rest = { ...m.look, k: 'idle', f: 0, side: null, heart: true };
  const small = 0.26 * (1 + 0.12 * fly), y0 = Y + cy * R;
  if (fly) glow(X, y0, R * 1.3 * fly, LIGHT, 0.6 * fly);
  if (!back) live({ ...box, Y: mix(Y, y0, go), R: R * mix(1, small, go) }, rest, m.dt, t);
  else live({ ...box, Y: mix(y0, Y, back), R: R * mix(small, 1, back) }, back > 0.5 ? { ...rest, k: 'settle', f: m.look.f, heart: false } : rest, m.dt, t);
}
