// Light in the heart: a steady flame in a seated person. Its light reaches further and further, and at the end the flame
// is let go and only the light is left.
import { EMBER, G, GOLD, LIGHT, N, PALE, TAU, blend, clamp, ease, few, flame, mix, sky, tools } from './grains.js';
import { HEART, SKIN, seat } from './seated.js';

export function jyoti(g, box, { t, u }) {
  const { X, R } = box;
  const { glow, dot } = tools(g);
  const { S, Y } = seat(box);
  const hy = Y + S * (HEART + 0.12);
  const grow = ease(u / 0.7);
  const free = ease((u - 0.84) / 0.14);
  const far = S * mix(0.32, 2.3, ease(u)); // how far its light reaches
  sky(g, box, t, () => 0, 1.1);
  glow(X, hy - S * 0.1, far * 1.25, EMBER, mix(0.2, 0.42, grow));
  glow(X, hy - S * 0.12, S * mix(0.2, 0.55, grow) * (1.025 + 0.025 * Math.sin(t * 0.62) + 0.8 * free), GOLD, 0.5);
  glow(X, hy - S * 0.12, S * (0.1 + 0.12 * grow + 0.35 * free), LIGHT, 0.55 + 0.35 * free);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < few(SKIN.length); i++) {
    const q = SKIN[i];
    const an = q.a * TAU + t * 0.25;
    const l = 0.01 + 0.045 * q.b * q.b;
    const lit = clamp(1.25 - Math.hypot(q.x * S, Y + q.y * S - hy) / far);
    dot(X + (q.x + Math.cos(an) * l) * S, Y + (q.y + Math.sin(an) * l) * S, 0.8 + q.c * 1.3 + lit * 0.5, blend(PALE, blend(GOLD, LIGHT, q.c), lit * 1.3), (q.inn ? 0.1 : 0.16 + 0.3 * q.b) + lit * 0.5 * q.b);
  }
  if (free < 1) flame(g, X, hy, S * mix(0.3, 0.52, grow), S * mix(0.09, 0.15, grow), t * 0.8, 0.95 * (1 - free), 0, 620, 1);
  for (let i = 0; i < few(260); i++) {
    const q = G[(i * 3) % N];
    const v = (q.a + t * 0.05) % 1;
    const an = q.b * TAU;
    dot(X + Math.cos(an) * v * far, hy + Math.sin(an) * v * far, 0.8 + q.c, GOLD, 0.4 * (1 - v) * Math.min(1, v * 5) * grow);
  }
  g.globalCompositeOperation = 'source-over';
}
