import { G, N, TAU, EMBER, LIGHT, ROSE, GOLD, sky, farOf, mix, clamp, ease, blend, wave, few, tools } from './grains.js';
import { ball } from './ball.js';
import { bellows } from './bellows.js';
import { jyoti } from './jyoti.js';
import { naag } from './naag.js';
import { opensky } from './opensky.js';
import { pranoday } from './pranoday.js';
import { shine } from './shine.js';
import { sumiran } from './sumiran.js';
import { tide } from './tide.js';
import { whirl } from './whirl.js';
import { universe } from './universe.js';
import { wings } from './wings.js';
import { stepBack } from './worlds.js';

const TONE = { pranayam: [255, 160, 110], dhyan: [255, 214, 170], yoga: GOLD, ritual: EMBER, bhajan: ROSE, timer: [255, 200, 110] };

// The last level: the kinds make the sitting.
function sitting(g, box, kinds, { t, p }) {
  const { X, Y, R } = box;
  const { glow, dot } = tools(g);
  const reach = farOf(box);
  const n = kinds.length, join = ease((p - 0.4) / 0.28);
  const at = (i) => { const an = -TAU / 4 + (i / n) * TAU; const r = R * 1.02 * (1 - join); return [X + Math.cos(an + join * 1.2) * r, Y + R * 0.12 + Math.sin(an + join * 1.2) * r]; };
  sky(g, box, t, (d) => 1.2 * wave(clamp((p - 0.6) / 0.4), d, reach), 1.5);
  const run = ease((p - 0.1) / 0.3);
  glow(X, Y + R * 0.12, R * 3.2 * join, EMBER, 0.6 * join);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < few(900); i++) {
    const q = G[i], j = i % n, v = q.a;
    if (v > run) continue;
    const [x0, y0] = at(j), [x1, y1] = at((j + 1) % n);
    dot(mix(x0, x1, v) + Math.sin(t + q.b * 30) * 3, mix(y0, y1, v) + Math.cos(t * 0.8 + q.c * 30) * 3, 0.9 + q.c * 1.6, blend(blend(TONE[kinds[j]], TONE[kinds[(j + 1) % n]], v), LIGHT, 0.3), 0.3 + 0.6 * q.d);
  }
  kinds.forEach((k, i) => {
    const [x, y] = at(i), come = ease(p * 8 - i * 0.5);
    glow(x, y, R * 0.75 * come, TONE[k], 0.6);
    for (let j = 0; j < few(260); j++) { const q = G[(j + i * 260) % N]; const an = q.a * TAU + t * 0.15, r = R * mix(0.2, 0.34, join) * Math.sqrt(q.b) * come; dot(x + Math.cos(an) * r, y + Math.sin(an) * r, 0.9 + q.c * 1.7, blend(TONE[k], LIGHT, q.d * 0.7), 0.35 + 0.6 * q.e); }
    glow(x, y, R * 0.2 * come, LIGHT, 0.7);
  });
  g.globalCompositeOperation = 'source-over';
  glow(X, Y + R * 0.12, R * 1.1 * join, LIGHT, 0.95 * join);
}

const DRAW = { pranayam: wings };
// Some dharanas have a figure of their own. It is seen while they run, and when they end it becomes
// a part of the bigger picture of its kind, as the live breath goes into the wings.
const ALONE = [{ rounds: 1, amount: 1 }];
const OWN = { sumiran, tide, jyoti, sky: opensky, within: (g, box, { t, u }) => universe(g, box, 'dhyan', { t, u, k: 0, n: 1, phase: 'run', p: 0, all: ALONE }) };
const LEAVE = 0.3; // of the time in which a practice takes its place
const COME = 1.4; // seconds
// Everything a sitting can show, on one canvas. `m` is the moment from shared/figure.js, with the time in it.
export function figures(g) {
  // The live breath has a figure for each way of breathing, and one melts into the other.
  const ways = { calm: ball(g), bhastrika: bellows(g), kapalbhati: shine(g), naag: naag(g), pranoday: pranoday(g), own: whirl(g) };
  const seen = { calm: 0, bhastrika: 0, kapalbhati: 0, naag: 0, pranoday: 0, own: 0 };
  let first = true;
  const live = (box, look, dt, t) => {
    const now = !look.fast ? 'calm' : look.heart ? 'bhastrika' : ways[look.fast.way] ? look.fast.way : 'own';
    const keep = g.globalAlpha;
    for (const [id, draw] of Object.entries(ways)) {
      const to = id === now ? 1 : 0;
      seen[id] = first ? to : clamp(seen[id] + Math.sign(to - seen[id]) * Math.min(Math.abs(to - seen[id]), dt * 1.8));
      if (!seen[id]) continue;
      g.globalAlpha = keep * seen[id];
      draw(box, look, dt, t);
    }
    first = false;
    g.globalAlpha = keep;
  };
  const wide = (box, m) => (DRAW[m.kind] || stepBack)(g, box, m.kind, m, live);
  let part = null; // the practice that is seen, and how far it has come in
  let come = 1;
  return (box, m) => {
    if (m.phase === 'sitting') return sitting(g, box, m.kinds, m);
    const own = OWN[m.part.fig];
    if (m.phase === 'run' && m.part !== part) {
      come = own && part?.row === m.part.row ? 0 : 1; // in a row, the bigger picture melts into it
      part = m.part;
    }
    come = Math.min(1, come + m.dt / COME);
    const gone = m.phase === 'run' ? 1 - ease(come) : m.phase === 'place' ? ease(m.p / LEAVE) : 1;
    const keep = g.globalAlpha;
    if (!own || gone) {
      g.globalAlpha = keep * (own ? gone : 1);
      wide(box, m);
    }
    if (own && gone < 1) {
      const s = m.kind === 'dhyan' && m.phase !== 'run' ? 1 - 0.86 * gone : 1; // a dharana gathers into its light
      g.save();
      g.globalAlpha = keep * (1 - gone);
      g.translate(box.X, box.Y);
      g.scale(s, s);
      g.translate(-box.X, -box.Y);
      own(g, box, { t: m.t, u: m.phase === 'run' ? m.u : 1, naam: m.part.naam });
      g.restore();
    }
    g.globalAlpha = keep;
    return undefined;
  };
}
