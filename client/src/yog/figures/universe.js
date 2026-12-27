// Visualisation: the universe within. It must suit anything a person can see inside: the five elements, a deity, the whole universe in the body. So it never
// names a thing. Mist gathers into a living form of light; when it ends the form opens and becomes one region of a
// galaxy. At the end the whole universe is drawn into one point, the seer, and opens again without any border.
import { TAU, LIGHT, PALE, bump, softly, sky, farOf, mix, clamp, ease, blend, wave, few, tools } from './grains.js';

const SKIES = [[[150, 110, 255], [90, 220, 255]], [[255, 96, 160], [255, 196, 110]], [[40, 190, 210], [150, 255, 214]], [[255, 140, 70], [255, 226, 150]], [[96, 130, 255], [226, 150, 255]]];
const M = 2600;
const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2;
const MOTES = Array.from({ length: M }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / M, rr = Math.sqrt(1 - y * y);
  return { x: Math.cos(i * 2.39996) * rr, y, z: Math.sin(i * 2.39996) * rr, th: Math.acos(y), ph: i * 2.39996, a: Math.random(), b: Math.random(), c: Math.random(), d: Math.random(), e: Math.random(), g1: gauss(), g2: gauss(), g3: gauss(), deep: Math.random() < 0.7 ? 1 : 0.35 + 0.6 * Math.random() };
});
export function universe(g, box, kind, m) {
  const { X, Y, R, W, H } = box;
  const { t, k, n, phase, p } = m;
  const { glow, dot } = tools(g);
  const whole = phase === 'whole' ? p : 0;
  const last = k === n - 1;
  const reach = farOf(box);
  const open = phase === 'place' ? clamp((p - 0.04) / 0.5) : 0; // the form becoming a part of the galaxy
  const back = phase === 'place' && !last ? ease((p - 0.76) / 0.24) : 0;
  const wide = phase === 'run' ? 0.1 : phase === 'whole' ? 1 : mix(Math.max(0.1, ease(open * 1.2)), 0.1, back); // how clearly the galaxy is seen
  const pull = ease((whole - 0.22) / 0.26), burst = clamp((whole - 0.5) / 0.4); // drawn in, and opened
  const breath = 0.5 + 0.5 * Math.sin(t * 0.62);
  sky(g, box, t, (d) => wave(burst, d, reach) * (burst ? 0.8 : 0), 1.3);
  const z = softly(m.all), sum = z.reduce((a, b) => a + b, 0);
  let edge = 0;
  const zone = z.map((v) => { const a = edge; edge += v / sum; return [a, edge]; });
  const grand = Math.min(1.62, (W * 0.5) / R);
  const tilt = mix(0.4, 0.86, ease(whole / 0.4));
  const lean = -0.32;
  const spin = t * 0.07 + 5 * ease(whole / 0.5);
  const at = (q, i) => { // where a mote of practice i lives in the galaxy
    const [a, b] = zone[i];
    const rho = Math.sqrt(mix(a * a, b * b, q.a)) * 0.97 + 0.03;
    const arm = Math.floor(q.b * 3) * (TAU / 3) + Math.log(rho + 0.12) * 2.9 + q.g1 * mix(1.5, 0.8, rho) + (q.c < 0.12 ? q.d * TAU : 0);
    const an = arm - spin;
    const x = Math.cos(an) * rho, y = Math.sin(an) * rho * tilt + q.g2 * 0.12 * (1 - rho) * (1 - tilt) * 2;
    return [(x * Math.cos(lean) - y * Math.sin(lean)) * grand, (x * Math.sin(lean) + y * Math.cos(lean)) * grand, rho];
  };
  let done = 0; for (let i = 0; i < n; i++) done += (i < k ? 1 : i > k ? 0 : phase === 'run' ? 0 : ease(open)) / n;
  const heart = R * (0.1 + 0.16 * done) * wide;
  if (wide > 0.02) { glow(X, Y, R * 1.5 * (1 - pull * 0.6), SKIES[0][0], 0.3 * done * wide * (1 - burst)); glow(X, Y, heart * 3.2, LIGHT, 0.75 * wide * Math.min(1, done * 2)); }
  g.globalCompositeOperation = 'lighter';

  // The galaxy: what is finished shines in its own colours, what is to come is only guessed.
  const share = Math.min(1, 1.9 / n);
  for (let i = 0; i < n; i++) {
    const mine = i === k && phase === 'place';
    if (mine && open < 1) continue;
    const has = i < k || whole || mine;
    const [c1, c2] = SKIES[i % SKIES.length];
    const count = Math.round(M * (has ? share * mix(0.7, 1.25, z[i]) : 0.12));
    for (let j = 0; j < few(Math.min(M, count)); j++) {
      const q = MOTES[(j * 3 + i * 7) % M];
      let [x, y, rho] = at(q, i);
      const twinkle = 0.7 + 0.3 * Math.sin(t * (0.6 + q.c * 1.6) + q.d * 40);
      let a = (0.2 + 0.7 * q.e) * twinkle * wide, s = 0.8 + q.c * 1.5 + (q.d > 0.97 ? 1.5 : 0), c = blend(blend(c1, c2, q.d), LIGHT, 0.12 + 0.5 * (1 - rho) ** 2 + 0.25 * q.c);
      if (!has) { a *= 0.3; c = PALE; }
      let px = X + x * R, py = Y + y * R;
      if (whole) {
        const inn = ease(pull * 1.5 - rho * 0.5);
        px = mix(px, X, inn); py = mix(py, Y, inn);
        a *= 1 - 0.55 * inn * (1 - burst);
        if (burst) { // out of the one point, everywhere
          const v = 1 - (1 - clamp(burst * 1.2 - q.c * 0.2)) ** 3;
          const stays = q.c < 0.68; // most become one great galaxy, the rest goes out past every edge
          const out = stays ? 0.08 + 1.0 * rho + q.g2 * 0.07 : 0.1 + q.a ** 0.6 + q.g2 * 0.1;
          const an = Math.floor(q.b * 3) * (TAU / 3) + Math.log(out + 0.12) * 2.9 + q.g1 * (stays ? 0.85 : 3) + burst * 0.7 - t * 0.03, far = out * (stays ? grand * R * 0.98 : reach) * v;
          px = X + Math.cos(an) * far; py = Y + Math.sin(an) * far; a = (0.3 + 0.7 * q.e) * twinkle; s = stays ? s * (0.9 + 0.5 * v) : 0.7 + 1.1 * q.d; c = blend(c1, c2, q.d); if (!stays) { c = blend(c, LIGHT, 0.55); a *= 0.7; }
        }
      }
      dot(px, py, s, c, a);
    }
  }

  // The form a person sees now. It keeps changing, slowly, and is never the same.
  const form = (i, u, go, alpha) => {
    const [c1, c2] = SKIES[i % SKIES.length];
    const clear = ease(u * 1.7), kind2 = i * 1.7 + t * 0.09;
    const lobes = 3 + (i % 3) * 2;
    glow(X, Y, R * mix(1.9, 1.5, clear), c1, (0.16 + 0.26 * clear) * alpha * (1 - go)); glow(X, Y, R * 0.9 * clear, c2, 0.26 * clear * alpha * (1 - go));
    const co = Math.cos(t * 0.16 + i), si = Math.sin(t * 0.16 + i), ct = Math.cos(0.42), st = Math.sin(0.42);
    for (let j = 0; j < few(M); j++) {
      const q = MOTES[j];
      const come = ease(clear * 1.5 - q.c * 0.5);
      // Threads of light run from pole to pole and wind around each other; some are deep inside the others.
      const threads = q.deep === 1 ? 18 : 6, side = q.deep === 1 ? 1 : -1;
      const v0 = (q.a + t * 0.018 * (0.6 + (j % 5) * 0.2)) % 1, th = Math.PI * v0;
      const ph = ((j % threads) / threads) * TAU + side * (1.5 * Math.sin(kind2) + 0.9) * (th - 1.57) + side * t * 0.05 + (q.b - 0.5) * 0.03;
      const swell = 1 + 0.27 * Math.sin(lobes * ph + 2.2 * Math.sin(kind2)) * Math.sin(th) ** 2 + 0.24 * Math.sin(4 * th + kind2 * 2.1) + 0.05 * breath;
      const r0 = (q.deep === 1 ? 0.98 : 0.46) * swell + (q.c > 0.9 ? 0.16 * q.d : 0);
      const drift = 0.12 * (1 - come);
      const fx = Math.sin(th) * Math.cos(ph) * r0, fy = Math.cos(th) * r0, fz = Math.sin(th) * Math.sin(ph) * r0;
      const x = mix(q.g1 * 2.1 + Math.sin(t * 0.3 + q.a * 40) * drift, fx, come), y = mix(q.g2 * 1.7 + Math.cos(t * 0.26 + q.b * 40) * drift, fy, come), zz = mix(q.g3, fz, come);
      const x1 = x * co + zz * si, z1 = zz * co - x * si;
      const y1 = y * ct - z1 * st, z2 = y * st + z1 * ct;
      const near = 1 / (1 - z2 * 0.28);
      let px = X + x1 * near * R, py = Y + y1 * near * R;
      let a = mix(0.1 + 0.3 * q.e, (0.3 + 0.7 * q.e) * clamp(0.6 + 0.6 * z2), come) * alpha;
      const tone = blend(blend(c1, c2, clamp(0.5 + 0.55 * Math.cos(th) + 0.3 * Math.sin(kind2 + ph))), LIGHT, 0.1 + 0.42 * q.d * come);
      let s = (0.8 + q.c * 1.5) * near;
      if (go > 0) {
        const v = ease(go * 1.4 - q.d * 0.4);
        const [gx, gy, rho] = at(MOTES[(j * 3 + i * 7) % M], i);
        const turn = (1 - v) * v * 2.6, dx = mix(px - X, gx * R, v), dy = mix(py - Y, gy * R, v);
        px = X + dx * Math.cos(turn) - dy * Math.sin(turn); py = Y + dx * Math.sin(turn) + dy * Math.cos(turn);
        a = mix(a, j < M * share * mix(0.7, 1.25, z[i]) ? 0.2 + 0.7 * q.e : 0, v) + 0.25 * bump(go);
        s += 0.5 * bump(go);
      }
      dot(px, py, s, tone, a);
    }
    glow(X, Y, R * (0.12 + 0.2 * clear + 0.03 * breath) * (1 + 1.4 * bump(go * 1.6)), LIGHT, (0.35 + 0.55 * clear) * alpha * (1 - ease(go * 1.2 - 0.2)));
  };
  if (phase === 'run') form(k, m.u, 0, 1);
  if (phase === 'place' && open < 1) form(k, 1, Math.max(0.0001, open), 1);
  if (back) form(k + 1, 0, 0, back);
  g.globalCompositeOperation = 'source-over';
  if (whole) { const one = bump((whole - 0.3) / 0.45); glow(X, Y, R * 0.9 * one, LIGHT, one); glow(X, Y, R * (0.42 + 0.05 * breath) * ease(burst * 2), LIGHT, 0.95); glow(X, Y, R * 2.6 * ease(burst * 1.5), SKIES[0][0], 0.2); }
}
