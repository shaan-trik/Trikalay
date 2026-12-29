import { useEffect, useRef, useState } from 'react';
import { TABS } from '../content.js';
import { release } from '../ui/release.js';
import { detail, paced, sharpest, steady } from '../ui/steady.js';
import { chord } from './chord.js';
import { TAU, mix, painter } from './points.js';

// Three lights, Gyan, Yog and Charya, joined in a triangle. Touch one and it wakes. Hold, and the three become one.
// As the page moves, the same points of light gather into each path's own figure.
// `look` is a ref: { shape: 0 three, 1 eye, 2 circle, 3 triangle, hot: 0..2 or null, lit: [0..1 x3], hold: bool }.

export default function Tri({ look, onOne }) {
  const canvas = useRef(null);
  const names = useRef([]);
  const [hand, setHand] = useState(false); // drawn by hand when the browser has no graphics support

  useEffect(() => {
    const el = canvas.current;
    const phone = innerWidth < 900;
    let paint;
    try {
      paint = painter(el, { hand, phone });
    } catch {
      setHand(true);
      return undefined;
    }
    const s = { m: 0, swirl: 0, burst: 0, tx: 0, ty: 0, px: 0, py: 0, hot: [0, 0, 0], shape: look.current.shape, one: false, spin: 0 };
    let w = 0;
    let h = 0;
    let d = 1;
    let frame = 0;
    let seen = true;
    let last = 0;
    let drawn = 0;
    let place = { x: 0, y: 0, r: 1 };
    const size = () => {
      d = Math.min(phone ? sharpest : 1.75, devicePixelRatio || 1) * detail().sharp;
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * d);
      el.height = Math.round(h * d);
      place = w < 900 ? { x: w / 2, y: h * 0.295, r: Math.min(w * 0.38, h * 0.19) } : { x: w * 0.72, y: h * 0.52, r: Math.min(w * 0.205, h * 0.37) };
    };
    const keep = steady(() => size());
    const draw = paced((now) => {
      const dt = drawn ? Math.min(0.1, (now - drawn) / 1000) : 0.016;
      drawn = now;
      const t = now / 1000;
      const L = look.current;
      const ease = (rate) => 1 - Math.exp(-dt * rate);

      // Held, they come together in about two seconds. Let go too early and they drift apart again.
      const was = s.m;
      if (L.hold && !s.one) s.m = Math.min(1, s.m + dt / 2.1);
      else if (!s.one) s.m = Math.max(0, s.m - dt / 1.4);
      if (s.m === 1 && was < 1) {
        s.one = true;
        s.burst = 1;
        L.onOne(true);
      }
      if (L.apart) {
        L.apart = false;
        s.one = false;
      }
      chord.to(s.one ? 0 : s.m);
      s.burst *= Math.exp(-dt * 2.4);
      s.swirl = s.m * s.m * 5.5;
      s.shape = mix(s.shape, L.shape, ease(6));
      s.tx = mix(s.tx, s.px * 0.5, ease(3));
      s.ty = mix(s.ty, s.py * 0.32, ease(3));
      s.spin += dt * 0.05;

      const f = Math.min(2.9999, Math.max(0, s.shape));
      const i = Math.floor(f);
      const k = f - i;
      const e = k * k * (3 - 2 * k);
      const W = [0, 0, 0, 0];
      W[i] = 1 - e;
      W[i + 1] = e;

      const sway = Math.sin(s.spin * 3) * 0.16;
      const pull = 0.8 * (1 - 0.55 * s.m);
      const C = [0, 1, 2].map((g) => {
        const a = sway + [Math.PI * 0.5, Math.PI * (0.5 + 2 / 3), Math.PI * (0.5 + 4 / 3)][g];
        return [Math.cos(a) * pull, Math.sin(a) * pull, 0.12 * Math.sin(t * 0.5 + g * 2)];
      });
      for (let g = 0; g < 3; g++) s.hot[g] = mix(s.hot[g], L.hot === g ? 1 : 0, ease(7));

      const open = 0.86 + 0.14 * Math.sin((t * TAU) / 8);
      if (paint) paint({ t, m: s.m, swirl: s.swirl, burst: s.burst, open, W, C, hot: s.hot, lit: L.lit, tx: s.tx, ty: s.ty, place, w, h, d, share: detail().share });

      // The names stay under their lights.
      const show = Math.max(0, W[0] * 2 - 1) * Math.max(0, 1 - s.m * 2.5);
      C.forEach(([x, y, z], g) => {
        const node = names.current[g];
        if (!node) return;
        const c = Math.cos(s.tx);
        const sn = Math.sin(s.tx);
        const X = x * c + z * sn;
        const Z = z * c - x * sn;
        const c2 = Math.cos(s.ty);
        const s2 = Math.sin(s.ty);
        const Y = y * c2 - Z * s2;
        const near = 2.8 / (2.8 - (y * s2 + Z * c2));
        node.style.transform = `translate(${(place.x + X * near * place.r).toFixed(1)}px, ${(place.y - Y * near * place.r + place.r * 0.4).toFixed(1)}px) translateX(-50%)`;
        node.style.opacity = show;
        node.style.visibility = show < 0.02 ? 'hidden' : '';
        L.at[g] = [place.x + X * near * place.r, place.y - Y * near * place.r];
      });
      L.r = place.r;
    });
    const loop = (now) => {
      if (last) keep(now - last);
      last = now;
      draw(now);
      frame = seen && !document.hidden ? requestAnimationFrame(loop) : 0;
      if (!frame) last = 0;
    };
    const wake = () => {
      if (!frame && seen && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const move = (e) => {
      s.px = (e.clientX / innerWidth) * 2 - 1;
      s.py = (e.clientY / innerHeight) * 2 - 1;
    };
    // A device short of memory can take the graphics away. They usually come back; if not, the figure is drawn by hand.
    let giveUp;
    const lost = (e) => {
      e.preventDefault();
      paint = null;
      giveUp = setTimeout(() => setHand(true), 1500);
    };
    const back = () => {
      clearTimeout(giveUp);
      try {
        paint = painter(el, { hand, phone });
      } catch {
        setHand(true);
      }
    };
    const ro = new ResizeObserver(size);
    ro.observe(el);
    const io = new IntersectionObserver(([x]) => {
      seen = x.isIntersecting;
      if (!seen) {
        look.current.hold = false;
        chord.to(0);
      }
      wake();
    });
    io.observe(el);
    addEventListener('pointermove', move, { passive: true });
    document.addEventListener('visibilitychange', wake);
    el.addEventListener('webglcontextlost', lost);
    el.addEventListener('webglcontextrestored', back);
    look.current.onOne = onOne;
    size();
    wake();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      removeEventListener('pointermove', move);
      document.removeEventListener('visibilitychange', wake);
      clearTimeout(giveUp);
      el.removeEventListener('webglcontextlost', lost);
      el.removeEventListener('webglcontextrestored', back);
      release(el);
      chord.to(0);
    };
  }, [hand]);

  return (
    <>
      <canvas key={hand ? 'hand' : 'graphics'} ref={canvas} className="tri" aria-hidden="true" />
      {TABS.map((t, g) => (
        <a
          key={t.id} ref={(n) => (names.current[g] = n)} href={`#${t.id}`} className={`tri-name t-${t.id}`}
          onPointerEnter={() => (look.current.hot = g)} onPointerLeave={() => (look.current.hot = null)}
          onFocus={() => (look.current.hot = g)} onBlur={() => (look.current.hot = null)}
        >
          {t.name}
        </a>
      ))}
    </>
  );
}
