// Bhastrika: the bellows. Bhastra is the pair of bellows of a blacksmith, and this breath fans the fire within
// (Hatha Yoga Pradipika 2.59 to 2.65). The air is torn in from all around, as much and as fast as it can, and thrown out
// again, and with every breath the fire in the middle grows.
// `look`: { k, f, soft, n, fast: { in, out, reps }, round, of }. `n` breaths of this round are over, and `soft` is a breath
// that comes in by itself.
import { DEEP, calmFor, push, roundOf } from './force.js';
import { G, N, TAU, EMBER, LIGHT, GOLD, mix, clamp, ease, blend, rgba, few, bump, tools } from './grains.js';

const AIR = [255, 226, 178]; // the air on its way in is light, and it leaves as fire
const LOW = 0.36, FULL = 1.06;
const BALL = Array.from({ length: 900 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 900, r = Math.sqrt(1 - y * y);
  return { x: Math.cos(i * 2.39996) * r, y, z: Math.sin(i * 2.39996) * r };
});

export function bellows(g) {
  const { glow, dot } = tools(g);
  const lights = roundOf(g);
  let size = LOW, heat = 0, turn = 0, was = 'idle', since = 9, wind = 0, out = 0, hot = 0, squeeze = 0;
  let sent = 9; // seconds since the last push out began
  let fell = 9; // seconds since a round ended
  let last = { reps: 1 };
  return (box, look, dt, t) => {
    const { X, Y, R, W, H } = box;
    const { k, f, soft, n = 0, round = 1, of = 1 } = look;
    const fast = look.fast || last; // it may still be melting into the calm ball
    last = fast;
    const near = (rate) => 1 - Math.exp(-dt * rate);
    const moving = k === 'in' || k === 'out';
    if (k !== was) {
      if (k === 'out') sent = 0;
      if (k === 'rest' && was !== 'idle') fell = 0;
      since = 0;
      was = k;
    }
    since += dt; sent += dt; fell += dt;
    const force = moving && !look.paused ? (soft && k === 'in' ? 0.22 : 1) : 0;
    const to = k === 'in' ? mix(LOW, FULL, soft ? ease(f) : push(f)) : k === 'out' ? mix(FULL, LOW, push(f)) : k === 'idle' ? 0.8 + 0.05 * Math.sin(t * 1.4) : LOW + 0.03 * Math.sin(t * 1.6);
    const old = size;
    size = mix(size, to, near(moving ? 34 : 3));
    squeeze = mix(squeeze, clamp((size - old) / Math.max(dt, 0.004) / 9, -1, 1), near(18));
    wind = mix(wind, force, near(force ? 26 : 9));
    out = mix(out, k === 'out' ? 1 : 0, near(24));
    // The fire: it grows with each breath of a round, and every round that is over has left it larger.
    const inRound = moving ? (n + f) / fast.reps : k === 'rest' ? 1 : 0;
    heat = mix(heat, k === 'idle' ? 0.35 : clamp(((round - 1) / of) * 0.45 + inRound * (0.4 + 0.6 / of) * (k === 'rest' ? mix(1, 0.5, f) : 1)), near(2.4));
    hot = mix(hot, moving ? 1 : 0.25, near(4));
    turn += dt * (0.25 + 1.1 * wind);

    const held = k === 'in' && !soft ? ease((f - 0.35) / 0.65) : 0; // full, and still pulling
    const shake = (wind * 0.008 + held * 0.012) * R;
    const x0 = X + Math.sin(t * 71) * shake, y0 = Y + Math.cos(t * 83) * shake;
    const r = R * size;
    const wide = r * (1 - 0.13 * squeeze), tall = r * (1 + 0.13 * squeeze);
    const tone = blend(blend(DEEP, EMBER, 0.35 + heat), GOLD, heat * 0.45 * (1 - out) + 0.15);
    const reach = Math.min(Math.hypot(W, H) * 0.42, R * 3.4);

    glow(x0, y0, R * (1.7 + 0.9 * heat + 0.5 * out * wind), blend(DEEP, EMBER, heat), 0.16 + 0.3 * heat * hot + 0.16 * wind);
    glow(x0, y0, r * 1.7, tone, 0.42 + 0.2 * heat);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';

    const quiet = calmFor(box);
    // The wind. Each streak crosses the whole way in a moment, however long the breath is.
    if (wind > 0.02) {
      const pull = 1 - out, fade = moving ? 1 - ease((f - 0.86) / 0.14) * 0.8 : 1;
      for (let i = 0; i < few(210); i++) {
        const p = G[(i * 5 + 2) % N];
        const u = (p.a + t * (2.1 + p.b * 1.5)) % 1;
        const an = p.c * TAU + (p.d - 0.5) * 0.3;
        const at = (v) => r * 0.72 + reach * (k === 'out' ? 1 - (1 - v) ** 1.7 : (1 - v) ** 1.7);
        const a = at(u), b = at(Math.max(0, u - 0.1 - 0.08 * p.e));
        const bend = pull * 0.5 * (a / reach);
        let shine = wind * fade * Math.sin(Math.PI * clamp(u)) * (0.25 + 0.7 * p.e) * (k === 'out' ? 1 - u * 0.5 : 1);
        const px = X + Math.cos(an + bend * 0.86) * a, py = Y + Math.sin(an + bend * 0.86) * a;
        shine *= quiet(px, py);
        if (shine < 0.02) continue;
        g.strokeStyle = rgba(k === 'out' ? blend(DEEP, GOLD, p.d * 0.8) : blend(AIR, LIGHT, p.d), shine);
        g.lineWidth = 0.9 + 1.9 * p.e;
        g.beginPath();
        g.moveTo(X + Math.cos(an + bend) * b, Y + Math.sin(an + bend) * b);
        g.lineTo(px, py);
        g.stroke();
      }
    }
    // The blow itself: grains thrown off at once, all together.
    if (sent < 0.7) {
      const v = sent / 0.7, go = 1 - (1 - v) ** 3;
      for (let i = 0; i < few(260); i++) {
        const p = G[(i * 3 + 7) % N], an = p.a * TAU;
        const d = R * FULL * 0.8 + reach * 0.8 * go * (0.45 + 0.55 * p.b);
        const px = X + Math.cos(an) * d, py = Y + Math.sin(an) * d;
        dot(px, py, 1.2 + p.c * 2.6 * (1 - v), blend(GOLD, DEEP, v + p.d * 0.3), (1 - v) ** 1.6 * (0.4 + 0.6 * p.e) * quiet(px, py));
      }
    }
    // The bellows: a ball of grains, stretched as it draws in and pressed flat as it is emptied.
    const cos = Math.cos(turn), sin = Math.sin(turn), count = few(900);
    for (let i = 0; i < count; i++) {
      const p = BALL[Math.floor((i / count) * 900)], q = G[i];
      const deep = 0.55 + 0.45 * (p.z * cos - p.x * sin);
      const rough = 1 + (0.03 + 0.07 * wind) * Math.sin(t * (9 + 14 * wind) + q.a * 60);
      dot(x0 + (p.x * cos + p.z * sin) * wide * rough, y0 + p.y * tall * rough, 0.8 + 1.8 * q.b * deep, blend(tone, LIGHT, q.c * 0.4 + heat * 0.18), (0.16 + 0.74 * deep * q.d) * (k === 'rest' ? 0.7 : 1));
    }
    // The fire it fans.
    const high = R * (0.35 + 1.05 * heat) * (0.75 + 0.45 * wind);
    for (let i = 0; i < few(90 + 330 * heat); i++) {
      const p = G[(i * 7 + 13) % N];
      const u = (p.a + t * (0.7 + p.b * 0.8) * (0.6 + 0.8 * hot)) % 1;
      const w = Math.sin(Math.PI * u ** 0.5) ** 1.2 * R * (0.2 + 0.26 * heat);
      dot(x0 + (p.c * 2 - 1) * w + Math.sin(t * 5 + u * 5) * 5 * u, y0 + R * 0.24 - u * high, 1 + p.e * 2.1, blend(blend(LIGHT, GOLD, u * 1.7), DEEP, u * 1.6 - 0.5), (1 - u * u) * Math.min(1, u * 8) * (0.25 + 0.6 * p.d) * (0.35 + 0.65 * heat));
    }

    lights(box, look, dt, wind);
    if (k === 'rest' && fell < 2.6) glow(X, Y, R * 2.4, GOLD, 0.5 * bump((fell - 0.7) / 1.9));
    g.globalCompositeOperation = 'source-over';
    glow(x0, y0, R * (0.3 + 0.5 * heat) * (0.8 + 0.3 * wind), LIGHT, (0.12 + 0.55 * heat) * hot * (k === 'rest' ? 0.5 : 1));
  };
}
