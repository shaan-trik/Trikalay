import { useEffect, useRef } from 'react';
import { detail, paced, sharpest, steady } from '../ui/steady.js';
import { figures } from './figures/index.js';

// The living picture of a sitting: the ball of breath, and a figure of its own for every other kind of practice.
// `look` is a ref the sitting writes to: { m: the moment from shared/figure.js, up: the card is open, so the picture
// stands higher, cut: a new number when the person skips, k, f, side, ring, from, to: the breath, see figures/ball.js }.
// `low`: a preview, with its playhead below, so everything stands higher and a little smaller.
export default function Figure({ look, low: foot }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const g = el.getContext('2d');
    const draw = figures(g);
    const box = { X: 0, Y: 0, R: 0, W: 0, H: 0 };
    let Y = 0;
    let frame = 0;
    let last = 0;
    let drawn = 0;
    let up = look.current.up && !foot ? 1 : 0;
    let shown = 1;
    let { cut } = look.current;
    const fit = () => {
      if (!el.isConnected) return;
      const d = Math.min(sharpest, devicePixelRatio || 1) * detail().sharp;
      const w = el.clientWidth;
      const h = el.clientHeight;
      el.width = Math.round(w * d);
      el.height = Math.round(h * d);
      g.setTransform(d, 0, 0, d, 0, 0);
      const free = foot ? h - (el.parentElement.querySelector('.watch')?.offsetHeight || 0) : h;
      const low = w > h && h < 560; // a phone on its side: the words stand beside the picture
      const R = low ? h * 0.27 : Math.min(w * 0.33, free * 0.2, 190);
      const X = low ? w * 0.27 : w / 2;
      Y = low ? h * 0.46 : Math.max(R * 1.25 + (foot ? 66 : 96), free * 0.36);
      Object.assign(box, { X, R, W: w, H: h });
      const s = el.parentElement.style;
      s.setProperty('--ball-x', `${X}px`);
      s.setProperty('--ball-y', `${Y}px`);
      s.setProperty('--ball-r', `${R}px`);
    };
    const keep = steady(fit);
    const paint = paced((now) => {
      const dt = drawn ? Math.min(0.1, (now - drawn) / 1000) : 0.016;
      drawn = now;
      const { m, ...breath } = look.current;
      up += ((breath.up && !foot ? 1 : 0) - up) * (1 - Math.exp(-dt * 2.6));
      if (cut !== breath.cut) shown = 0; // after a skip the new picture comes in softly
      cut = breath.cut;
      shown = Math.min(1, shown + dt * 1.6);
      box.Y = Y + (Math.min(Y, box.H * 0.27) - Y) * up;
      g.clearRect(0, 0, box.W, box.H);
      g.globalAlpha = m.alpha * shown;
      draw(box, { ...m, t: now / 1000, dt, look: breath });
      g.globalAlpha = 1;
    });
    const loop = (now) => {
      if (last) keep(now - last);
      last = now;
      paint(now);
      frame = document.hidden ? 0 : requestAnimationFrame(loop);
      if (!frame) last = 0;
    };
    const wake = () => {
      if (!frame && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    const bar = foot && el.parentElement.querySelector('.watch');
    if (bar) ro.observe(bar);
    document.addEventListener('visibilitychange', wake);
    fit();
    wake();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      document.removeEventListener('visibilitychange', wake);
    };
  }, [look, foot]);
  return <canvas ref={ref} className="lines ball" aria-hidden="true" />;
}
