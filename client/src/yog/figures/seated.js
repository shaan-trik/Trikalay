// The seated person that the figures of a single meditation or visualisation begin with, made of grains.
import { G, N } from './grains.js';

// Half of the outline, which is mirrored.
const BODY = [[0, -1.12], [0.14, -1.06], [0.195, -0.9], [0.16, -0.74], [0.085, -0.65], [0.1, -0.56], [0.3, -0.49], [0.45, -0.38], [0.51, -0.12], [0.53, 0.14], [0.62, 0.36], [0.9, 0.5], [1.1, 0.64], [1.12, 0.78], [0.94, 0.88], [0.5, 0.93], [0, 0.94]];
const LEN = BODY.map((q, i) => (i ? Math.hypot(q[0] - BODY[i - 1][0], q[1] - BODY[i - 1][1]) : 0));
const ALL = LEN.reduce((a, b) => a + b, 0);
export function bodyAt(v) {
  let d = v * ALL;
  let i = 1;
  while (i < BODY.length - 1 && d > LEN[i]) d -= LEN[i++];
  const u = d / LEN[i];
  const [a, b, c, e] = [BODY[Math.max(0, i - 2)], BODY[i - 1], BODY[i], BODY[Math.min(BODY.length - 1, i + 1)]];
  const cr = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * u ** 3);
  return [cr(0), cr(1)];
}
// The lines inside it: the side of the chest beside the arm, and the crossed legs.
const FOLDS = [[[0.33, -0.2], [0.27, 0.12], [0.3, 0.4], [0.5, 0.55]], [[1.04, 0.72], [0.66, 0.62], [0.3, 0.68], [-0.12, 0.82]]];
const foldAt = ([a, b, c, d], v) => {
  const w = 1 - v;
  return [0, 1].map((k) => w ** 3 * a[k] + 3 * w * w * v * b[k] + 3 * w * v * v * c[k] + v ** 3 * d[k]);
};
export const HEART = -0.2;
// More grains on the edge, and some inside.
export const SKIN = Array.from({ length: 1700 }, (_, i) => {
  const q = G[i % N];
  const at = { e: Math.random(), a: Math.random(), b: Math.random(), c: Math.random() };
  if (i % 5 === 4) {
    const [x, y] = foldAt(FOLDS[((i / 5) | 0) % 2], Math.random());
    return { ...at, x: ((i / 10) | 0) % 2 ? x : -x, y, inn: true };
  }
  const [x, y] = bodyAt((i * 0.61803) % 1);
  return { ...at, x: (i % 2 ? x : -x) * (1 - 0.07 * q.b * q.b), y, inn: false };
});
export const seat = (box) => ({ X: box.X, Y: box.Y + box.R * 0.08, S: box.R * 0.9 });
