// The body as open sky: a person filled with stars. The edge grows thin, and the sky within and the sky outside are one
// (Vijnana Bhairava 43).
import { TAU, clamp, ease, few, mix, tools } from './grains.js';
import { SKIN, bodyAt, seat } from './seated.js';

const r = Math.random;
const STARS = Array.from({ length: 1500 }, (_, i) => {
  const [x, y] = bodyAt(r());
  return { x: (i % 2 ? x : -x) * r() * 0.96, y, X: r() * 2 - 1, Y: r() * 2 - 1, e: r(), c: r(), d: r(), hue: r() };
});
const NIGHT = [[196, 212, 255], [255, 236, 214], [170, 190, 255], [255, 206, 170]];
const EDGE = [190, 205, 255];
export function opensky(g, box, { t, u }) {
  const { X, R, W, H } = box;
  const { glow, dot } = tools(g);
  const { S, Y } = seat(box);
  const open = ease((u - 0.2) / 0.72);
  glow(X, Y, R * mix(1.2, 3.2, open), [70, 90, 190], 0.3);
  glow(X + R * 0.5 * open, Y - R * 0.4, R * mix(0.7, 2.2, open), [150, 90, 200], 0.2);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < few(STARS.length); i++) { // the stars within, on their way to everywhere
    const q = STARS[i];
    const k = ease(open * 1.5 - q.e * 0.5);
    const sway = Math.sin(t * 0.1 + q.d * 9) * 0.01;
    const x = mix(X + (q.x + sway) * S, X + q.X * W * 0.52, k);
    const y = mix(Y + (q.y + sway) * S, box.Y + q.Y * H * 0.56, k);
    const twinkle = 0.55 + 0.45 * Math.sin(t * (0.5 + q.c * 1.5) + q.d * 50);
    const c = NIGHT[Math.floor(q.hue * NIGHT.length)];
    const big = q.d > 0.965;
    if (big) glow(x, y, 9 + 6 * twinkle, c, 0.5 * twinkle);
    dot(x, y, 0.7 + q.c * 1.2 + (big ? 1.4 : 0), c, (0.16 + 0.7 * q.hue * q.hue) * twinkle);
  }
  for (let i = 0; i < few(SKIN.length); i++) { // the edge between in and out
    const q = SKIN[i];
    const k = clamp((open * 1.4 - q.e) * 2.5);
    if (q.inn || k >= 1) continue;
    const an = q.a * TAU + t * 0.2;
    const l = 0.012 + 0.05 * q.b * q.b + k * 0.5;
    dot(X + (q.x * (1 + k * 0.3) + Math.cos(an) * l) * S, Y + (q.y * (1 + k * 0.2) + Math.sin(an) * l) * S, 0.8 + q.c, EDGE, (0.2 + 0.4 * q.b) * (1 - k));
  }
  g.globalCompositeOperation = 'source-over';
}
