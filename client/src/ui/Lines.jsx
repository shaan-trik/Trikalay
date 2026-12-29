import { useEffect, useRef } from 'react';
import { detail, paced, sharpest, steady } from './steady.js';

// The living figure of Trikalay: one set of lines that becomes an eye (Gyan), a circle (Yog) or a triangle (Charya).
// `look` is a ref the page writes to: { shape: 0..2, open: 0..1, glow: 0..1 }. Nothing re-renders while it moves.
const COLOURS = [[143, 195, 236], [255, 138, 76], [232, 196, 106]];
const N = 34;
const P = 108;
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;

// The three outlines, worked out once: for every line, the points of each shape in units of the figure.
const SHAPES = (() => {
  const eye = [];
  const circle = [];
  const tri = [];
  for (let i = 0; i < N; i++) {
    const k = i / (N - 1);
    const e = new Float32Array(P * 2);
    const c = new Float32Array(P * 2);
    const t = new Float32Array(P * 2);
    const turn = i * 0.058;
    const big = 0.1 * 1.082 ** i;
    for (let p = 0; p < P; p++) {
      const a = (p / P) * TAU;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      if (i < 8) {
        e[p * 2] = cos * (0.09 + i * 0.035);
        e[p * 2 + 1] = sin * (0.09 + i * 0.035);
      } else {
        const kk = (i - 8) / (N - 9);
        e[p * 2] = cos * 1.18;
        e[p * 2 + 1] = sin * Math.abs(sin) * mix(0.2, 0.98, kk);
      }
      c[p * 2] = cos * mix(0.1, 1, k);
      c[p * 2 + 1] = sin * mix(0.1, 1, k);
      const third = TAU / 3;
      const inside = ((((a - Math.PI / 2) % third) + third) % third) - third / 2;
      const r = (big * 0.5) / Math.cos(inside);
      const x = cos * r;
      const y = sin * r;
      const cs = Math.cos(turn + Math.PI);
      const sn = Math.sin(turn + Math.PI);
      t[p * 2] = x * cs - y * sn;
      t[p * 2 + 1] = x * sn + y * cs;
    }
    eye.push(e);
    circle.push(c);
    tri.push(t);
  }
  return [eye, circle, tri];
})();

export default function Lines({ look, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const g = el.getContext('2d');
    let w = 0;
    let h = 0;
    let frame = 0;
    let seen = true;
    let last = 0;
    let drawn = 0;
    const at = { x: 0, y: 0, tx: 0, ty: 0, shape: look.current.shape, open: look.current.open ?? 1 };
    const size = () => {
      const d = Math.min(sharpest, devicePixelRatio || 1) * detail().sharp;
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * d);
      el.height = Math.round(h * d);
      g.setTransform(d, 0, 0, d, 0, 0);
    };
    const keep = steady(() => size());
    const draw = paced((now) => {
      const dt = drawn ? Math.min(0.1, (now - drawn) / 1000) : 0.016;
      drawn = now;
      const time = now / 1000;
      const ease = (rate) => 1 - Math.exp(-dt * rate); // the same speed on every screen
      const { shape, open = 1, glow = 1 } = look.current;
      at.shape = mix(at.shape, shape, ease(5.7));
      at.open = mix(at.open, open, ease(10.5));
      at.x = mix(at.x, at.tx, ease(3.1));
      at.y = mix(at.y, at.ty, ease(3.1));
      const s = Math.min(1.999, Math.max(0, at.shape));
      const from = Math.floor(s);
      const f = s - from;
      const t = f * f * (3 - 2 * f);
      const A = SHAPES[from];
      const B = SHAPES[from + 1];
      const rgb = COLOURS[from].map((v, i) => Math.round(mix(v, COLOURS[from + 1][i], t)));
      const R = Math.min(w * 0.42, h * 0.44) * mix(0.52, 1, at.open);
      g.clearRect(0, 0, w, h);
      const light = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, R * 1.1);
      const c = rgb.join();
      light.addColorStop(0, `rgba(${c},${0.5 * glow})`);
      light.addColorStop(0.18, `rgba(${c},${0.2 * glow})`);
      light.addColorStop(0.6, `rgba(${c},${0.05 * glow})`);
      light.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = light;
      g.fillRect(0, 0, w, h);
      g.lineWidth = 1;
      const pass = ((time * 0.17) % 1.7) - 0.3;
      const skip = detail().share < 0.3 ? 3 : detail().share < 0.5 ? 2 : 1;
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1);
        const near = Math.exp(-((k - pass) ** 2) / 0.012);
        const ox = w / 2 + at.x * (1 - k) * R * 0.3;
        const oy = h / 2 + at.y * (1 - k) * R * 0.3;
        const a = A[i];
        const b = B[i];
        g.beginPath();
        for (let p = 0; p < P; p += skip) {
          const x = ox + mix(a[p * 2], b[p * 2], t) * R;
          const y = oy + mix(a[p * 2 + 1], b[p * 2 + 1], t) * R;
          if (p) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.closePath();
        const white = 0.55 + near * 0.45;
        const col = rgb.map((v) => Math.round(mix(v, 240, white * (1 - k * 0.6)))).join();
        g.strokeStyle = `rgba(${col},${(mix(0.62, 0.13, k) + near * 0.5).toFixed(3)})`;
        g.stroke();
      }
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
      if (e.pointerType !== 'mouse') return;
      at.tx = (e.clientX / innerWidth) * 2 - 1;
      at.ty = (e.clientY / innerHeight) * 2 - 1;
    };
    const ro = new ResizeObserver(size);
    ro.observe(el);
    const io = new IntersectionObserver(([x]) => {
      seen = x.isIntersecting;
      wake();
    });
    io.observe(el);
    addEventListener('pointermove', move, { passive: true });
    document.addEventListener('visibilitychange', wake);
    size();
    wake();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      removeEventListener('pointermove', move);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [look]);
  return <canvas ref={ref} className={`lines ${className}`} aria-hidden="true" />;
}
