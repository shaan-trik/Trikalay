// A fast breath of the person's own, or any without a figure of its own: a whirlwind. It says nothing of hands or belly, so
// it fits every way of breathing fast. The air around is wound into the middle with the breath in, and flung out of it in
// long arms with the breath out. With every breath of the round it turns faster and burns brighter.
import { DEEP, calmFor, push, roundOf } from './force.js';
import { G, N, TAU, EMBER, LIGHT, GOLD, ROSE, mix, clamp, ease, blend, few, bump, tools } from './grains.js';

const AIR = [255, 226, 178];
const ARMS = 5;
export function whirl(g) {
  const { glow, dot } = tools(g);
  const lights = roundOf(g);
  let full = 0.3, turn = 0, wind = 0, out = 0, heat = 0, reps = 1, fell = 9, was = 'idle';
  return (box, look, dt, t) => {
    const { X, Y, R, W, H } = box;
    const { k, f, soft, n = 0, fast, round = 1, of = 1, paused } = look;
    const near = (rate) => 1 - Math.exp(-dt * rate);
    if (fast) reps = fast.reps;
    if (k !== was) { if (k === 'rest' && was !== 'idle') fell = 0; was = k; }
    fell += dt;
    const moving = k === 'in' || k === 'out';
    const to = k === 'in' ? (soft ? ease(f) : push(f)) : k === 'out' ? 1 - push(f) : k === 'idle' ? 0.5 : 0.12 + 0.05 * Math.sin(t * 1.5);
    full = mix(full, to, near(moving ? 32 : 3)); // how much of the air is inside
    const force = moving && !paused ? (soft && k === 'in' ? 0.3 : 1) : 0;
    wind = mix(wind, force, near(force ? 20 : 5));
    out = mix(out, k === 'out' ? 1 : 0, near(18));
    const inRound = moving ? (n + f / 2 + (k === 'out' ? 0.5 : 0)) / reps : k === 'rest' ? mix(1, 0.45, f) : 0;
    heat = mix(heat, k === 'idle' ? 0.35 : clamp(((round - 1) / of) * 0.45 + inRound * (0.4 + 0.6 / of)), near(2.4));
    turn += dt * (0.3 + wind * (4.2 + 2.6 * heat));
    const quiet = calmFor(box);
    const reach = Math.min(Math.hypot(W, H) * 0.4, R * 2.9);
    const core = R * mix(0.3, 0.92, full);
    const tone = blend(blend(DEEP, ROSE, 0.45), GOLD, 0.2 + heat * 0.6);

    glow(X, Y, R * (1.7 + 0.7 * heat), blend(ROSE, EMBER, 0.4 + heat * 0.6), 0.14 + 0.24 * heat + 0.1 * wind);
    glow(X, Y, core * 1.5, tone, 0.34 + 0.24 * full);
    g.globalCompositeOperation = 'lighter';
    // The air outside, in long arms. Each grain leaves a short tail along its turn.
    const count = few(620), tails = 4;
    for (let i = 0; i < count; i++) {
      const p = G[(i * 3 + 11) % N];
      const u = (p.a + t * (k === 'out' ? 1 : -1) * wind * (0.9 + p.b * 0.9)) % 1, v = u < 0 ? u + 1 : u; // 0 at the core, 1 far out
      const shown = (0.1 + 0.9 * wind) * Math.sin(Math.PI * clamp(v * 0.94 + 0.06)) * (0.2 + 0.75 * p.e);
      const arm = (Math.floor(p.c * ARMS) / ARMS) * TAU + (p.d - 0.5) * 0.55;
      for (let q = 0; q < tails; q++) {
        const far = v + q * 0.012 * (1 + wind);
        const d = core * 0.7 + reach * far ** 1.35, an = arm + turn - 2.7 * Math.sqrt(far) - q * 0.035 * wind;
        const x = X + Math.cos(an) * d, y = Y + Math.sin(an) * d;
        const a = shown * (1 - q / tails) * quiet(x, y);
        if (a > 0.02) dot(x, y, 1 + 1.9 * p.b, k === 'out' ? blend(blend(GOLD, ROSE, p.d), DEEP, far) : blend(AIR, LIGHT, p.d), a);
      }
    }
    // The air inside: the same whirl, wound into a ball.
    const grains = few(820);
    for (let i = 0; i < grains; i++) {
      const p = G[(i * 7 + 3) % N];
      const d = Math.sqrt(p.a) * core, arm = (Math.floor(p.b * 3) / 3) * TAU + (p.c - 0.5) * 1.3;
      const an = arm + turn * 1.35 - 2.4 * (d / R);
      dot(X + Math.cos(an) * d, Y + Math.sin(an) * d, 0.9 + 1.8 * p.d, blend(blend(tone, LIGHT, 1 - d / core), DEEP, out * 0.3), (0.2 + 0.7 * p.e) * (0.55 + 0.45 * (1 - (d / core) ** 3)));
    }
    lights(box, look, dt, wind);
    if (k === 'rest' && fell < 2.6) glow(X, Y, R * 2.2, GOLD, 0.45 * bump((fell - 0.7) / 1.9));
    g.globalCompositeOperation = 'source-over';
    glow(X, Y, core * 0.75, LIGHT, (0.14 + 0.34 * heat) * (0.5 + 0.5 * full) * (k === 'rest' ? 0.5 : 1));
  };
}
