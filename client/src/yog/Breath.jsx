import { useEffect, useRef } from 'react';
import { detail, steady } from '../ui/steady.js';

// The breath as a ball of light. It fills from the nostril in use, turns cool and still in the hold, and empties to the
// other side. The ring around it is one breath, drawn in the person's own ratio.
// Left is the moon and right is the sun, so each has a light of its own.
// `look` is a ref the sitting writes to: { k, f, side, ring: [{ k, sec }], from, to }. `f` is how far into this moment,
// 0 to 1. `from` and `to` are the sides this breath comes in and goes out by.
const TAU = Math.PI * 2;
const WARM = [255, 138, 76];
const LIGHT = [255, 240, 222];
const COOL = [40, 172, 245];
const ICE = [214, 244, 255];
const ROSE = [236, 104, 158]; // the way from warm to cool, so it never turns gray
const MOON = [190, 172, 255];
const SUN = [255, 178, 56];
const lightOf = (side) => (side === 'left' ? MOON : side === 'right' ? SUN : WARM);
const EMPTY = 0.36;
const N = 900;
const DOTS = Array.from({ length: N }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / N;
  const r = Math.sqrt(1 - y * y);
  return { x: Math.cos(i * 2.39996) * r, y, z: Math.sin(i * 2.39996) * r, q: Math.random(), u: Math.random() };
});
const mix = (a, b, t) => a + (b - a) * t;
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], Math.min(1, t)));
const rgba = (c, a) => `rgba(${c.map(Math.round)},${a})`;
const ease = (t) => t * t * (3 - 2 * t);
const tone = (warm, cold) => (cold < 0.5 ? blend(warm, ROSE, cold * 2) : blend(ROSE, COOL, cold * 2 - 1));

export default function Breath({ look }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const g = el.getContext('2d');
    let w = 0;
    let h = 0;
    let R = 0;
    let X = 0;
    let Y = 0;
    let frame = 0;
    let last = 0;
    let cold = 0;
    let size = 0.6;
    let up = look.current.k === 'idle' ? 1 : 0; // while the card is open the ball stands higher
    let turn = 0;
    let flow = 0;
    let warm = WARM; // the light of the side in use
    const shore = { left: 0, right: 0 }; // the light that stands at each side of the screen
    const fit = () => {
      const d = Math.min(2, devicePixelRatio || 1) * detail().sharp;
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * d);
      el.height = Math.round(h * d);
      g.setTransform(d, 0, 0, d, 0, 0);
      const low = w > h && h < 560; // a phone on its side: the words stand beside the ball
      R = low ? h * 0.27 : Math.min(w * 0.33, h * 0.2, 190);
      X = low ? w * 0.27 : w / 2;
      Y = low ? h * 0.46 : Math.max(R * 1.25 + 96, h * 0.36);
      const s = el.parentElement.style;
      s.setProperty('--ball-x', `${X}px`);
      s.setProperty('--ball-y', `${Y}px`);
      s.setProperty('--ball-r', `${R}px`);
    };
    const keep = steady(fit);
    const glow = (x, y, r, c, a) => {
      const d = g.createRadialGradient(x, y, 0, x, y, r);
      d.addColorStop(0, rgba(c, a));
      d.addColorStop(0.45, rgba(c, a * 0.42));
      d.addColorStop(1, rgba(c, 0));
      g.fillStyle = d;
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    };
    const arc = (y, r, from, to, colour, width) => {
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.beginPath();
      g.arc(X, y, r, from, to);
      g.stroke();
    };
    // Nothing in the ring is ever switched on or off. The light of a breath fades while it is held out, the wait before the
    // first breath melts into it, and the point of light glides over the gaps.
    let lit = 0;
    let wait = 0;
    let waited = 0;
    let point = -TAU / 4;
    const wide = [3, 3, 3];
    const ring = (y, { k, f, ring: parts = [], from: inBy, to: outBy }, near) => {
      const r = R * 1.22;
      const waiting = k === 'settle' || k === 'rest';
      const at = parts.findIndex((p) => p.k === k);
      wait = mix(wait, waiting ? 1 : 0, near(waiting ? 2.4 : 3.4));
      lit = mix(lit, at >= 0 ? 1 : 0, near(at >= 0 ? 3.4 : 2.8));
      if (waiting) waited = f;
      if (wait > 0.01) {
        arc(y, r, 0, TAU, `rgba(255,255,255,${0.12 * wait})`, 3);
        arc(y, r, -TAU / 4, -TAU / 4 + TAU * waited, rgba(WARM, wait), 3);
      }
      const there = k === 'idle' ? 0 : 1 - wait;
      if (there < 0.01 || !parts.length) return;
      const gap = 0.09;
      const whole = parts.reduce((a, p) => a + p.sec, 0);
      let from = -TAU / 4 + gap / 2;
      parts.forEach((p, i) => {
        const len = Math.max(0.02, (TAU * p.sec) / whole - gap);
        const done = at < 0 || i < at ? 1 : i === at ? f : 0;
        wide[i] = mix(wide[i], i === at ? 4.6 : 3, near(4));
        arc(y, r, from, from + len, `rgba(255,255,255,${0.12 * there})`, 3);
        if (done > 0.002) arc(y, r, from, from + len * done, rgba(p.k === 'hold' ? [92, 196, 245] : lightOf(p.k === 'in' ? inBy : outBy), lit * there), wide[i]);
        if (i === at) {
          const to = from + len * f;
          const way = ((((to - point + TAU / 2) % TAU) + TAU) % TAU) - TAU / 2; // the short way round
          point += way * near(9);
        }
        from += len + gap;
      });
      glow(X + Math.cos(point) * r, y + Math.sin(point) * r, 16, blend(LIGHT, ICE, cold), 0.9 * lit * there);
    };
    const draw = (now) => {
      if (last) keep(now - last);
      const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
      last = now;
      const time = now / 1000;
      const { k, f, side } = look.current;
      const near = (rate) => 1 - Math.exp(-dt * rate); // the same speed on every screen
      const to = k === 'in' ? mix(EMPTY, 1, ease(f)) : k === 'hold' ? 1 : k === 'out' ? mix(1, EMPTY, ease(f)) : k === 'idle' ? 0.8 + 0.08 * Math.sin(time * 0.9) : EMPTY;
      size = mix(size, to, near(k === 'in' || k === 'out' ? 14 : 3));
      cold = mix(cold, k === 'hold' || k === 'empty' ? 1 : 0, near(2.2));
      up = mix(up, k === 'idle' ? 1 : 0, near(2.6));
      if (k !== 'hold' && k !== 'empty') warm = blend(warm, lightOf(side), near(3));
      turn += dt * mix(0.16, 0.02, cold);
      flow += dt * 0.42;
      const y = mix(Y, Math.min(Y, h * 0.27), up);
      const r = R * size;
      const c = tone(warm, cold);
      const share = detail().share;
      g.clearRect(0, 0, w, h);
      g.lineCap = 'round';
      for (const [name, x] of [['left', 0], ['right', w]]) {
        const open = (k === 'in' || k === 'out') && side === name;
        shore[name] = mix(shore[name], open ? 1 : 0, near(open ? 2.6 : 2));
        if (shore[name] > 0.01) glow(x, y, Math.min(w * 0.62, R * 2.4), lightOf(name), 0.42 * shore[name]);
      }
      ring(y, look.current, near);
      glow(X, y, r * 1.55, c, 0.34 + cold * 0.2);
      glow(X, y, r * 1.02, c, 0.5 + cold * 0.3);
      const cos = Math.cos(turn);
      const sin = Math.sin(turn);
      const shades = [0, 1, 2, 3].map((n) => blend(c, blend(LIGHT, ICE, cold), cold * 0.35 + n * 0.11));
      g.globalCompositeOperation = 'lighter';
      const wave = mix(0.03, 0.004, cold);
      for (let i = 0; i < N * share; i++) {
        const p = DOTS[share < 1 ? Math.floor(i / share) : i];
        const deep = 0.55 + 0.45 * (p.z * cos - p.x * sin);
        const out = r * (1 + wave * Math.sin(time * 1.3 + p.q * 40));
        const s = 0.7 + 1.5 * p.q * deep;
        g.fillStyle = rgba(shades[Math.floor(p.q * 4)], 0.16 + 0.75 * deep * p.u);
        g.fillRect(X + (p.x * cos + p.z * sin) * out - s / 2, y + p.y * out - s / 2, s, s);
      }
      // The breath itself: it comes in from one side and leaves by the other. With both nostrils, on both sides.
      if (k === 'in' || k === 'out') {
        const shown = Math.min(1, f * 6) * (1 - ease(Math.min(1, Math.max(0, (f - 0.85) / 0.15))));
        const reach = Math.min(w * 0.5, R * 3);
        for (let i = 0; i < 260 * share; i++) {
          const p = DOTS[(i * 7) % N];
          const u = (p.u + flow * (0.7 + p.q * 0.6)) % 1;
          const far = k === 'in' ? 1 - u : u;
          const d = side === 'left' ? -1 : side === 'right' ? 1 : i % 2 ? 1 : -1;
          const s = 1.2 + p.q * 2.4;
          g.fillStyle = rgba(blend(warm, LIGHT, p.q * 0.6), shown * (1 - far) * 0.8);
          g.fillRect(X + d * (r * 0.55 + far * reach), y + Math.sin(far * 3 + p.q * 5) * 22 * far + (p.q - 0.5) * R * (0.35 + far * 0.9), s, s);
        }
      }
      g.globalCompositeOperation = 'source-over';
    };
    const loop = (now) => {
      draw(now);
      frame = document.hidden ? 0 : requestAnimationFrame(loop);
      if (!frame) last = 0;
    };
    const wake = () => {
      if (!frame && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    document.addEventListener('visibilitychange', wake);
    fit();
    wake();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      document.removeEventListener('visibilitychange', wake);
    };
  }, [look]);
  return <canvas ref={ref} className="lines ball" aria-hidden="true" />;
}
