// What every figure of fast breath shares: the force, the lights of a round, and the calm around the words.
import { TAU, GOLD, LIGHT, clamp, ease, mix, tools } from './grains.js';

export const DEEP = [255, 84, 36];
const MOST = 60; // more breaths than this share their lights
export const push = (f, hard = 2.6) => 1 - (1 - clamp(f)) ** hard; // most of it at once, and pressing on to the very end

// The storm stays away from the words, so that they can always be read.
export const calmFor = ({ X, Y, R, W, H }) => {
  const low = W > H && H < 560;
  return (x, y) => {
    const under = low ? ease((x - X - R * 1.3) / 40) : ease((y - Y - R * 1.2) / 30) * (1 - ease((Math.abs(x - X) - 165) / 60));
    return 1 - 0.93 * Math.max(under, 1 - ease((y - 70) / 40));
  };
};

// One light for every breath of the round. When a round ends its lights fall into the middle, and in the rest the quiet
// passes from light to light until the next one begins.
export function roundOf(g) {
  // They are many, so each kind is painted once and then only placed.
  const paint = (c) => {
    const el = document.createElement('canvas');
    el.width = 64; el.height = 64;
    tools(el.getContext('2d')).glow(32, 32, 32, c, 1);
    return el;
  };
  const gold = paint(GOLD), white = paint(LIGHT);
  const light = (x, y, r, pic, a) => {
    const keep = g.globalAlpha;
    g.globalAlpha = keep * clamp(a);
    g.drawImage(pic, x - r, y - r, r * 2, r * 2);
    g.globalAlpha = keep;
  };
  let marks = 0, fell = 9, was = 'idle', reps = 1;
  return ({ X, Y, R }, { k, f, n = 0, fast }, dt, wind) => {
    if (fast) reps = fast.reps;
    if (k !== was) { if (k === 'rest' && was !== 'idle') fell = 0; was = k; }
    fell += dt;
    marks = mix(marks, k === 'idle' ? 0 : 1, 1 - Math.exp(-dt * 3));
    if (marks < 0.01) return;
    const lights = Math.min(MOST, reps), done = Math.floor((n / reps) * lights), big = clamp(140 / lights, 2.6, 6);
    const moving = k === 'in' || k === 'out';
    for (let i = 0; i < lights; i++) {
      const an = -TAU / 4 + (i / lights) * TAU;
      const x = X + Math.cos(an) * R * 1.32, y = Y + Math.sin(an) * R * 1.32;
      if (k === 'rest' && fell < 1.7) {
        const v = clamp((fell - 0.25 - (i / lights) * 0.5) / 0.75), d = R * 1.32 * (1 - ease(v)), turned = an + ease(v) * 1.3;
        light(X + Math.cos(turned) * d, Y + Math.sin(turned) * d, big * 2.6, gold, 0.9 * (1 - v ** 4));
      } else if (!moving) light(x, y, big * 1.3, white, (0.4 + 0.5 * clamp(f * lights - i)) * marks);
      else if (i < done) { light(x, y, big * 2.6, gold, marks); light(x, y, big * 1.2, white, marks); } else if (i === done) {
        light(x, y, big * (3 + 1.5 * wind), white, 0.95 * marks); light(x, y, big * 1.6, white, marks);
      } else light(x, y, big * 1.3, white, 0.5 * marks);
    }
  };
}
