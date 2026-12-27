// Pranoday: a person of light who stands, seen from the side, with the hands on the waist. The breath out is the work: they
// lean forward with a straight back, the belly is drawn in, and all the air is thrown out. Then they rise, and the breath
// comes in by itself.
import { DEEP, calmFor, push, roundOf } from './force.js';
import { G, N, TAU, EMBER, LIGHT, GOLD, mix, clamp, ease, blend, rgba, few, bump, tools } from './grains.js';

const AIR = [255, 226, 178];
const TRUNK = 0.62, LEAN = 1.12; // parts of R, and how far they lean
const HIP = 0.28, KNEE = 0.7, FOOT = 1.1;
const some = (n, from) => Array.from({ length: n }, (_, i) => G[(i * 3 + from) % N]);
const SKIN = some(430, 0), WITHIN = some(330, 1), HEAD = some(170, 2), LEGS = some(420, 5), GROUND = some(150, 7);
// How far the front of the body stands out, from the hip at 0 to the shoulder at 1. The belly is round, or drawn in.
const front = (u, belly) => 0.1 + 0.055 * bump((u - 0.45) / 0.6) + mix(-0.125, 0.085, belly) * bump(u / 0.62) ** 1.1;
const behind = (u) => -0.1 - 0.025 * bump((u - 0.4) / 0.6) + 0.025 * bump(u / 0.45);

export function pranoday(g) {
  const { glow, dot } = tools(g);
  const lights = roundOf(g);
  let lean = 0, wind = 0, soft = 0, heat = 0, reps = 1, sent = 9, fell = 9, was = 'idle';
  return (box, look, dt, t) => {
    const { X, Y, R } = box;
    const { k, f, n = 0, fast, round = 1, of = 1, paused } = look;
    const near = (rate) => 1 - Math.exp(-dt * rate);
    if (fast) reps = fast.reps;
    if (k !== was) { if (k === 'out') sent = 0; if (k === 'rest' && was !== 'idle') fell = 0; was = k; }
    if (!paused) sent += dt;
    fell += dt;
    const moving = k === 'in' || k === 'out';
    lean = mix(lean, k === 'out' ? push(f, 1.9) : k === 'in' ? 1 - ease(f) : 0, near(moving ? 30 : 4));
    wind = mix(wind, k === 'out' && !paused ? 1 : 0, near(k === 'out' && !paused ? 24 : 8));
    soft = mix(soft, k === 'in' && !paused ? 1 : 0, near(5));
    const inRound = moving ? (n + (k === 'in' ? 0.6 + 0.4 * f : 0.6 * f)) / reps : k === 'rest' ? mix(1, 0.5, f) : 0;
    heat = mix(heat, k === 'idle' ? 0.3 : clamp(((round - 1) / of) * 0.45 + inRound * (0.4 + 0.6 / of)), near(2.4));
    const air = moving ? 1 - lean : 0.72 + 0.1 * Math.sin(t * 1.5);
    const quiet = calmFor(box);
    const press = wind * (0.004 + 0.009 * ease((f - 0.45) * 2)) * R; // the last of the air is pressed out
    const x0 = X + Math.sin(t * 69) * press, y0 = Y + Math.cos(t * 81) * press;
    const hip = [-0.1 - 0.15 * lean, HIP + 0.015 * lean];
    const an = lean * LEAN, si = Math.sin(an), co = Math.cos(an);
    // A place on the upper body: `u` along the back, `w` to the front of it.
    const up = (u, w) => [x0 + (hip[0] + u * TRUNK * si + w * co) * R, y0 + (hip[1] - u * TRUNK * co + w * si) * R];
    const tone = blend(blend(DEEP, EMBER, 0.5 + heat * 0.5), GOLD, 0.25 + heat * 0.5);
    const share = few(100) / 100;

    glow(X, Y + R * 0.1, R * (1.8 + 0.5 * heat), blend(DEEP, EMBER, heat), 0.12 + 0.2 * heat + 0.12 * wind);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';

    // The breath out: one long blast from the face, wherever it looks.
    const [mx, my] = up(1.36, 0.17);
    const way = an + 0.12;
    if (wind > 0.02) {
      const reach = R * 2.7;
      for (let i = 0; i < few(210); i++) {
        const p = G[(i * 5 + 2) % N], v = (p.a + t * (1.9 + p.b * 1.4)) % 1;
        const turn = way + (p.c + p.d - 1) * 0.62;
        const at = (q) => R * 0.04 + reach * (1 - (1 - q) ** 1.7);
        const a = at(v), b = at(Math.max(0, v - 0.09 - 0.07 * p.e));
        const x = mx + Math.cos(turn) * a, y = my + Math.sin(turn) * a;
        const shown = wind * (1 - 0.8 * ease((f - 0.88) / 0.12)) * Math.sin(Math.PI * clamp(v * 0.9 + 0.1)) * (0.25 + 0.7 * p.e) * quiet(x, y);
        if (shown < 0.02) continue;
        g.strokeStyle = rgba(blend(blend(LIGHT, GOLD, p.d), DEEP, v), shown);
        g.lineWidth = 0.9 + 1.9 * p.e;
        g.beginPath();
        g.moveTo(mx + Math.cos(turn) * b, my + Math.sin(turn) * b);
        g.lineTo(x, y);
        g.stroke();
      }
    }
    if (sent < 0.7) {
      const v = sent / 0.7, go = 1 - (1 - v) ** 3;
      for (let i = 0; i < few(140); i++) {
        const p = G[(i * 3 + 7) % N], turn = way + (p.a + p.b - 1) * 0.8, d = R * 2 * go * (0.3 + 0.7 * p.c);
        const x = mx + Math.cos(turn) * d, y = my + Math.sin(turn) * d;
        dot(x, y, 1.2 + p.d * 2.4 * (1 - v), blend(GOLD, DEEP, v), (1 - v) ** 1.5 * (0.4 + 0.6 * p.e) * quiet(x, y));
      }
    }
    // The breath in comes back by itself, as soft dust from all around.
    if (soft > 0.02) for (let i = 0; i < few(150); i++) {
      const p = G[(i * 7 + 9) % N], v = (p.a + t * (0.32 + p.b * 0.25)) % 1;
      const turn = p.c * TAU, d = R * (0.05 + 1.5 * (1 - v) ** 1.4);
      const x = mx + Math.cos(turn + (1 - v) * 0.7) * d, y = my + Math.sin(turn + (1 - v) * 0.7) * d;
      dot(x, y, 1 + 1.5 * p.d, blend(AIR, LIGHT, p.e), soft * Math.sin(Math.PI * v) * (0.2 + 0.5 * p.e) * quiet(x, y));
    }

    // The legs stand firm.
    for (const p of LEGS) {
      if (p.b > share) continue;
      const far = p.c < 0.4, v = p.a, side = far ? 0.1 : -0.035;
      const [kx, fx] = [-0.075 + side * 0.8, -0.1 + side * 1.2];
      const mid = v < 0.5, q = mid ? v * 2 : v * 2 - 1;
      const x = mid ? mix(hip[0] + side * 0.3, kx, q) : mix(kx, fx, q), y = mid ? mix(hip[1] + 0.02, KNEE, q) : mix(KNEE, FOOT, q);
      const thick = mid ? mix(0.105, 0.062, q) : mix(0.062, 0.035, q);
      const edge = p.d < 0.65 ? Math.sign(p.e - 0.5) * (0.8 + 0.2 * p.d) : p.e * 2 - 1;
      dot(x0 + (x + edge * thick) * R, y0 + y * R, 0.9 + 1.6 * p.e, blend(tone, LIGHT, p.d * 0.4), (far ? 0.4 : 0.8) * (0.25 + 0.55 * p.d));
    }
    for (const p of GROUND) {
      const foot = p.c < 0.6, x = foot ? (p.d < 0.5 ? -0.14 : 0.02) + p.a * 0.19 : (p.a * 2 - 1) * 0.62, y = foot ? FOOT + p.b * 0.045 : FOOT + 0.07 + p.b * 0.03;
      dot(X + x * R, Y + y * R, 0.9 + 1.4 * p.e, blend(tone, LIGHT, p.d * 0.4), foot ? 0.7 : 0.28 * (1 - Math.abs(p.a * 2 - 1)) + 0.05);
    }
    // The upper body. Its front is where one sees the belly go in.
    for (const p of SKIN) {
      if (p.b > share) continue;
      const u = p.a, face = p.c < 0.62, w = face ? front(u, air) - 0.02 * p.d : behind(u) + 0.02 * p.d;
      const [x, y] = up(u, w);
      const pull = face ? bump(u / 0.62) * lean : 0;
      dot(x, y, 0.9 + 1.7 * p.e + pull * 0.7, blend(blend(tone, LIGHT, p.d * 0.5), LIGHT, pull * 0.5), 0.35 + 0.55 * p.d + pull * 0.25);
    }
    // The air in it: it goes from the belly first, and comes back down to the belly last.
    for (const p of WITHIN) {
      if (p.b > share) continue;
      const u = 0.05 + p.a * 0.87, a = behind(u) + 0.03, b = front(u, air) - 0.03;
      if (b <= a) continue;
      const has = ease((air * 1.2 - (1 - u)) / 0.2), [x, y] = up(u, mix(a, b, p.c));
      dot(x, y, 1 + 1.8 * p.e, blend(GOLD, LIGHT, p.d), 0.05 + 0.75 * has * (0.35 + 0.65 * p.d));
    }
    // The belly is drawn to the back.
    if (wind > 0.02) for (let i = 0; i < few(70); i++) {
      const p = G[(i * 11 + 4) % N], v = (p.a + t * 2.2) % 1, u = 0.3 + (p.b - 0.5) * 0.34;
      const [x, y] = up(u, mix(0.42, front(u, air), v));
      dot(x, y, 1 + 1.7 * p.c, LIGHT, wind * Math.sin(Math.PI * v) * 0.75);
    }
    // The neck and the head go on in the line of the back.
    for (const p of HEAD) {
      if (p.b > share) continue;
      if (p.e < 0.16) { const [x, y] = up(1 + p.a * 0.16, 0.01 + (p.c - 0.5) * 0.11); dot(x, y, 1 + 1.3 * p.d, tone, 0.5); continue; }
      const q = p.a * TAU, r = p.c < 0.72 ? 0.9 + 0.1 * p.d : Math.sqrt(p.d);
      const [x, y] = up(1.36 + Math.sin(q) * 0.255 * r, 0.035 + Math.cos(q) * 0.13 * r);
      dot(x, y, 0.9 + 1.6 * p.e, blend(tone, LIGHT, p.d * 0.5), 0.3 + 0.55 * p.d);
    }
    // The arms: the hands press on the waist and the elbows point back.
    for (const [far, dim] of [[0.05, 0.4], [0, 1]]) {
      const s = [0.92, far], e = [0.5, -0.3 + far], h = [0.2, 0.05 + far];
      for (const [a, b, from] of [[s, e, 60], [e, h, 420]]) for (let i = 0; i < few(120); i++) {
        const p = G[(i * 3 + from) % N], w = (p.b * 2 - 1) * 0.045;
        const [x, y] = up(mix(a[0], b[0], p.a) + w * 0.9, mix(a[1], b[1], p.a) + w * 0.6);
        dot(x, y, 0.9 + 1.6 * p.c, blend(tone, LIGHT, 0.2 + p.d * 0.6), dim * (0.35 + 0.6 * p.e));
      }
      const [hx, hy] = up(...h);
      if (dim === 1) glow(hx, hy, R * (0.13 + 0.07 * wind), GOLD, 0.45);
      for (let i = 0; i < few(46); i++) { const p = G[(i * 5 + 90) % N], q = p.a * TAU, r = R * 0.055 * Math.sqrt(p.b); dot(hx + Math.cos(q) * r * 1.3, hy + Math.sin(q) * r, 1 + 1.5 * p.c, blend(GOLD, LIGHT, p.d), dim * 0.85); }
    }
    lights(box, look, dt, wind);
    if (k === 'rest' && fell < 2.6) glow(...up(0.5, 0.03), R * 2, GOLD, 0.45 * bump((fell - 0.7) / 1.9));
    g.globalCompositeOperation = 'source-over';
    glow(...up(0.55, 0.03), R * (0.3 + 0.22 * air), GOLD, 0.14 + 0.26 * air * (0.5 + 0.5 * heat));
  };
}
