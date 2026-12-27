// Watching the breath: two still points, where the breath turns, and the breath flowing between them. Slowly the two come
// together, until there is one (Vijnana Bhairava 24 to 26). It keeps no time: it is a picture of a breath, not a count.
import { EMBER, G, GOLD, LIGHT, N, PALE, TAU, blend, clamp, ease, few, mix, sky, tools } from './grains.js';

const BREATH = 10.4;
const GO = 0.4; // of one breath: in, a turn, out, a turn
const TURN = 0.1;
// Where a grain is at this part of the breath: how high, on which side it goes, and if it rests in a turn.
function at(v) {
  const x = ((v % 1) + 1) % 1;
  if (x < GO) return [ease(x / GO), 1, 0];
  if (x < GO + TURN) return [1, 1, 1];
  if (x < 2 * GO + TURN) return [1 - ease((x - GO - TURN) / GO), -1, 0];
  return [0, -1, 1];
}
export function tide(g, box, { t, u }) {
  const { X, Y, R } = box;
  const { glow, dot } = tools(g);
  const x = (t % BREATH) / BREATH;
  const apart = R * mix(1.02, 0, ease((u - 0.25) / 0.72));
  const seen = mix(0.45, 1, ease(u / 0.6)); // the turns are noticed more and more
  const one = ease((u - 0.8) / 0.2);
  const shine = at(x)[2] ? Math.sin(Math.PI * clamp(((x % 0.5) - GO) / TURN)) : 0;
  sky(g, box, t, () => shine * 0.12 * seen, 1.2);
  glow(X, Y, R * 2, EMBER, 0.12 + 0.2 * u);
  for (const [first, y] of [[true, Y + apart], [false, Y - apart]]) {
    const on = (x < 0.5 === first ? shine : 0) + one * 0.5;
    glow(X, y, R * (0.3 + 0.55 * on * seen), GOLD, 0.16 + 0.5 * on * seen);
    glow(X, y, R * (0.09 + 0.12 * on * seen), LIGHT, 0.45 + 0.55 * on);
  }
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < few(N); i++) {
    const q = G[i];
    const [v, dir, rests] = at(x - q.a * 0.1 - q.d * q.d * 0.05);
    const w = Math.sin(Math.PI * v);
    const side = dir * (0.34 + 0.1 * (q.b - 0.5)) * apart;
    const swirl = q.c * TAU + t * (0.3 + q.e * 0.4);
    const cloud = R * (0.004 + 0.17 * q.b ** 1.3 + 0.07 * w);
    dot(X + side * w * 1.25 + Math.cos(swirl) * cloud, Y + mix(-apart, apart, v) + Math.sin(swirl) * cloud, 0.9 + q.c * 1.5, blend(blend(PALE, GOLD, v), LIGHT, rests * 0.8 + q.d * 0.3), (0.22 + 0.6 * q.e) * (1 - 0.25 * one));
  }
  for (let i = 0; i < few(240); i++) { // the way it goes
    const q = G[(i * 5) % N];
    dot(X + (i % 2 ? 1 : -1) * Math.sin(Math.PI * q.a) * 0.42 * apart + (q.b - 0.5) * 5, Y + mix(-apart, apart, q.a), 0.8 + q.c * 0.7, PALE, 0.1 + 0.12 * q.d);
  }
  g.globalCompositeOperation = 'source-over';
}
