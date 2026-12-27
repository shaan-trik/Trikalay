// Naag Swas: a person of light who does it with you. The fists wait beside the shoulders. With the breath in the hands go
// straight up and open, and the lungs are filled to the top. With the breath out they come down again and close, and the
// lungs are emptied. All of it with force. Between the rounds the hands rest on the knees.
import { DEEP, calmFor, push, roundOf } from './force.js';
import { G, N, TAU, EMBER, LIGHT, GOLD, mix, clamp, ease, blend, rgba, few, bump, tools } from './grains.js';

const AIR = [255, 226, 178];
const UPPER = 0.4, FORE = 0.42; // the arm, in parts of R
const SHOULDER = [0.33, 0.12];
// The body, once: grains inside a head, a neck, a trunk and folded legs. x is to the side, y goes down.
const inside = (n, from, make) => Array.from({ length: n }, (_, i) => ({ ...make(G[(i + from) % N], i), q: G[(i * 3 + from) % N] }));
const BODY = [
  ...inside(170, 0, (p) => { const an = p.a * TAU, r = Math.sqrt(0.25 + 0.75 * p.b); return { x: Math.cos(an) * 0.135 * r, y: -0.2 + Math.sin(an) * 0.175 * r }; }),
  ...inside(40, 200, (p) => ({ x: (p.a * 2 - 1) * 0.06, y: -0.03 + p.b * 0.12 })),
  ...inside(420, 260, (p) => { const v = p.a, w = v < 0.12 ? mix(0.12, 0.34, ease(v / 0.12)) : mix(0.34, 0.23, ease((v - 0.12) / 0.7)); const side = p.c < 0.6 ? Math.sign(p.b - 0.5) * (0.78 + 0.22 * p.d) : p.b * 2 - 1; return { x: side * w, y: 0.06 + v * 0.8, chest: bump(v / 0.8) }; }),
  ...inside(330, 700, (p) => { const u = p.a * 2 - 1; return { x: u * 0.72, y: 0.98 + 0.05 * Math.cos(u * 3) + (p.b * 2 - 1) * 0.1 * Math.sqrt(1 - u * u * 0.85) }; }),
];
const LUNGS = inside(420, 90, (p) => { const an = p.a * TAU, r = Math.sqrt(p.b), side = p.c < 0.5 ? -1 : 1; const y = Math.sin(an) * r; return { x: side * (0.135 + Math.cos(an) * r * 0.095 * (1 + y * 0.35)), y: 0.4 + y * 0.24, up: 0.5 - y / 2 }; });

export function naag(g) {
  const { glow, dot } = tools(g);
  const lights = roundOf(g);
  let up = 0, knees = 0, wind = 0, out = 0, heat = 0, reps = 1, speed = 0, fell = 9, was = 'idle';
  const trail = Array.from({ length: 9 }, () => 0); // where the hands were a moment ago
  let step = 0;
  return (box, look, dt, t) => {
    const { X, Y, R, W, H } = box;
    const { k, f, n = 0, fast, round = 1, of = 1, paused } = look;
    const near = (rate) => 1 - Math.exp(-dt * rate);
    if (fast) reps = fast.reps;
    if (k !== was) { if (k === 'rest' && was !== 'idle') fell = 0; was = k; }
    fell += dt;
    const moving = k === 'in' || k === 'out';
    const old = up;
    up = mix(up, k === 'in' ? push(f, 1.9) : k === 'out' ? 1 - push(f, 1.9) : 0, near(moving ? 30 : 4));
    speed = mix(speed, clamp(Math.abs(up - old) / Math.max(dt, 0.004) / 2), near(12));
    knees = mix(knees, k === 'rest' && f < 0.62 ? 1 : 0, near(2.6)); // and ready again before the next round
    wind = mix(wind, moving && !paused ? 1 : 0, near(moving && !paused ? 22 : 8));
    out = mix(out, k === 'out' ? 1 : 0, near(24));
    const inRound = moving ? (n + f / 2 + (k === 'out' ? 0.5 : 0)) / reps : k === 'rest' ? mix(1, 0.5, f) : 0;
    heat = mix(heat, k === 'idle' ? 0.3 : clamp(((round - 1) / of) * 0.45 + inRound * (0.4 + 0.6 / of)), near(2.4));
    step += dt;
    if (step > 0.022) { step = 0; trail.unshift(up); trail.pop(); }
    const quiet = calmFor(box);
    const air = moving ? up : 0.18 + 0.12 * Math.sin(t * 1.5);
    const strain = wind * (0.004 + 0.006 * ease((f - 0.5) * 2)) * R;
    const x0 = X + Math.sin(t * 67) * strain, y0 = Y + Math.cos(t * 79) * strain - 0.03 * R * air;
    const at = (x, y) => [x0 + x * R, y0 + y * R];

    // An arm from the shoulder to the hand. The elbow finds its own place, outward.
    const arm = (side, u, rest) => {
      const s = [SHOULDER[0], SHOULDER[1] - 0.05 * u];
      const hx = mix(mix(0.44, 0.4, u) + 0.12 * bump(u), 0.56, rest), hy = mix(mix(0.07, -0.75, u), 0.88, rest);
      let dx = hx - s[0], dy = hy - s[1];
      const far = Math.hypot(dx, dy), d = clamp(far, 0.05, UPPER + FORE - 0.004);
      dx /= far; dy /= far;
      const a = (UPPER ** 2 - FORE ** 2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UPPER ** 2 - a * a));
      const e = [s[0] + dx * a - dy * h, s[1] + dy * a + dx * h];
      const hand = [s[0] + dx * d, s[1] + dy * d];
      return [s, e, hand].map(([x, y]) => [x * side, y]);
    };
    const tone = blend(blend(DEEP, EMBER, 0.5 + heat * 0.5), GOLD, 0.25 + heat * 0.5);

    glow(X, Y + R * 0.1, R * (1.8 + 0.5 * heat), blend(DEEP, EMBER, heat), 0.12 + 0.2 * heat + 0.1 * wind);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';

    // The air. Coming in, it is pulled down into the chest from all above. Going out, it is thrown from it, down and away.
    if (wind > 0.02) {
      const reach = Math.min(Math.hypot(W, H) * 0.4, R * 3);
      const [nx, ny] = at(0, -0.14);
      for (let i = 0; i < few(170); i++) {
        const p = G[(i * 5 + 2) % N];
        const u = (p.a + t * (1.7 + p.b * 1.3)) % 1, going = k === 'out';
        const an = going ? TAU / 4 + (p.c * 2 - 1) * TAU * 0.36 : -TAU / 4 + (p.c * 2 - 1) * TAU * 0.33;
        const way = (v) => R * 0.2 + reach * (going ? 1 - (1 - v) ** 1.7 : (1 - v) ** 1.7);
        const a = way(u), b = way(Math.max(0, u - 0.09 - 0.07 * p.e));
        const x = nx + Math.cos(an) * a, y = ny + Math.sin(an) * a;
        const shown = wind * (1 - 0.8 * ease((f - 0.88) / 0.12)) * Math.sin(Math.PI * u) * (0.2 + 0.6 * p.e) * quiet(x, y) * ease((a / R - 0.3) / 0.7);
        if (shown < 0.02) continue;
        g.strokeStyle = rgba(going ? blend(DEEP, GOLD, p.d * 0.8) : blend(AIR, LIGHT, p.d), shown);
        g.lineWidth = 0.8 + 1.6 * p.e;
        g.beginPath();
        g.moveTo(nx + Math.cos(an) * b, ny + Math.sin(an) * b);
        g.lineTo(x, y);
        g.stroke();
      }
    }
    // The body.
    const share = few(100) / 100;
    for (let i = 0; i < BODY.length; i++) {
      const p = BODY[i], q = p.q;
      if (q.a > share) continue;
      const [x, y] = at(p.x * (1 + 0.13 * air * (p.chest || 0)), p.y);
      dot(x, y, 0.9 + 1.7 * q.b, blend(tone, LIGHT, q.c * 0.5), 0.2 + 0.55 * q.d);
    }
    // The lungs fill from below to the top, and are emptied again.
    for (const p of LUNGS) {
      if (p.q.a > share) continue;
      const full = ease((air * 1.25 - p.up) / 0.22);
      const [x, y] = at(p.x * (1 + 0.2 * air), p.y - 0.02 * air);
      dot(x, y, 1 + 1.9 * p.q.b, blend(blend(GOLD, LIGHT, p.q.c), DEEP, out * 0.5), (0.06 + 0.8 * full * (0.4 + 0.6 * p.q.d)));
    }
    for (const side of [-1, 1]) {
      const [s, e, hand] = arm(side, up, knees);
      const bone = (a, b, w0, w1, from, count) => {
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, px = -(b[1] - a[1]) / len, py = (b[0] - a[0]) / len;
        for (let i = 0; i < few(count); i++) {
          const p = G[(i * 3 + from) % N], v = p.a, w = (p.b * 2 - 1) * mix(w0, w1, v);
          const [x, y] = at(mix(a[0], b[0], v) + px * w, mix(a[1], b[1], v) + py * w);
          dot(x, y, 0.9 + 1.7 * p.c, blend(tone, LIGHT, p.d * 0.55 + 0.25 * up), 0.28 + 0.6 * p.e);
        }
      };
      bone(s, e, 0.07, 0.05, 30, 130);
      bone(e, hand, 0.05, 0.035, 400, 130);
      // The hand: a fist, that opens as it rises.
      const open = ease((up - 0.25) / 0.55) * (1 - knees) + 0.35 * knees;
      const along = Math.atan2(hand[1] - e[1], hand[0] - e[0]);
      const [hx, hy] = at(hand[0], hand[1]);
      glow(hx, hy, R * (0.2 + 0.2 * up + 0.12 * speed), blend(EMBER, GOLD, up), 0.4 + 0.35 * up);
      const palm = R * mix(0.075, 0.06, open);
      for (let i = 0; i < few(90); i++) {
        const p = G[(i * 5 + 77) % N], an = p.a * TAU, d = palm * Math.sqrt(p.b);
        dot(hx + Math.cos(along) * palm * 0.7 + Math.cos(an) * d, hy + Math.sin(along) * palm * 0.7 + Math.sin(an) * d, 1 + 1.7 * p.c, blend(GOLD, LIGHT, p.d), 0.45 + 0.5 * p.e);
      }
      for (let j = 0; j < 5; j++) {
        const an = along + side * (j - 1.6) * 0.3 * open, long = R * (j === 4 ? 0.12 : 0.18 - 0.015 * Math.abs(j - 1.5)) * open;
        for (let i = 0; i < few(20); i++) {
          const p = G[(i * 7 + j * 31) % N], d = palm * 0.9 + long * p.a;
          dot(hx + Math.cos(an) * d + (p.b - 0.5) * 3, hy + Math.sin(an) * d + (p.c - 0.5) * 3, 1 + 1.4 * p.d, blend(GOLD, LIGHT, 0.4 + 0.6 * p.e), 0.85 * open);
        }
      }
      // What the hands leave behind them shows how fast they go.
      if (speed > 0.03 && !knees.toFixed(1).startsWith('1')) trail.forEach((v, i) => {
        if (!i) return;
        const [, , h] = arm(side, v, knees), fade = (1 - i / trail.length) * speed;
        for (let q = 0; q < few(16); q++) {
          const p = G[(q * 11 + i * 17) % N], [x, y] = at(h[0] + (p.a - 0.5) * 0.17, h[1] + (p.b - 0.5) * 0.12);
          dot(x, y, 1 + 1.8 * p.c, blend(GOLD, k === 'out' ? DEEP : LIGHT, p.d), fade * (0.3 + 0.6 * p.e));
        }
      });
    }
    lights(box, look, dt, wind);
    if (k === 'rest' && fell < 2.6) glow(...at(0, 0.38), R * 2, GOLD, 0.45 * bump((fell - 0.7) / 1.9));
    g.globalCompositeOperation = 'source-over';
    glow(...at(0, 0.38), R * (0.32 + 0.3 * air), GOLD, 0.18 + 0.3 * air * (0.5 + 0.5 * heat));
  };
}
