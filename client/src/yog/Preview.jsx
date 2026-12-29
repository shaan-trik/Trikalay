import { useEffect, useRef } from 'react';
import { freeIn, stepsOf, strokeAt } from '../../../shared/breath.js';
import { momentAt, storyOf } from '../../../shared/figure.js';
import { detail, paced, sharpest, steady } from '../ui/steady.js';
import { figures } from './figures/index.js';
import { stepOf } from './sequences.js';

const FROM = 0.3; // a meditation is shown from here, when its figure can be recognised, and goes round in a minute
const ROUND = 60;

// The figure of one practice from the library, moving, as it will be seen in the sitting.
export default function Preview({ item }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const g = el.getContext('2d');
    const draw = figures(g);
    const box = {};
    const steps = stepsOf({ steps: [stepOf(item)] }, 0);
    const story = storyOf(steps);
    const mine = (s, k) => steps.find((x) => x.n === s.n && x.k === k)?.side;
    const ring = steps.filter((x) => x.n === 1 && ['in', 'hold', 'out'].includes(x.k));
    const fit = () => {
      const d = Math.min(sharpest, devicePixelRatio || 1) * detail().sharp;
      const [W, H] = [el.clientWidth, el.clientHeight];
      el.width = Math.round(W * d);
      el.height = Math.round(H * d);
      g.setTransform(d, 0, 0, d, 0, 0);
      Object.assign(box, { W, H, X: W / 2, Y: H / 2, R: Math.min(W * 0.33, H * 0.33) });
    };
    const keep = steady(fit);
    let time = 0;
    let last = 0;
    let drawn = 0;
    let frame = 0;
    let seen = true;
    const paint = paced((now) => {
      const dt = drawn ? Math.min(0.1, (now - drawn) / 1000) : 0.016;
      drawn = now;
      time += dt;
      const still = steps[0].k === 'sit';
      const t = still ? story.total * (FROM + 0.6 * ((time % ROUND) / ROUND)) : time % story.total;
      const m = momentAt(story, t);
      let at = 0;
      const s = steps.find((x) => (at += x.sec) > t) || steps[0];
      const into = t - (at - s.sec);
      const stroke = s.k === 'fast' ? { ...strokeAt(s, into), soft: freeIn(s) } : null;
      const look = { k: s.k, f: Math.min(1, into / s.sec), side: s.side, from: mine(s, 'in'), to: mine(s, 'out'), ring: ring.length ? ring : null, fast: steps.find((x) => x.k === 'fast'), round: s.n, of: s.of, n: 0, ...stroke };
      g.clearRect(0, 0, box.W, box.H);
      g.globalAlpha = Math.min(1, time);
      draw(box, { ...m, t: now / 1000, dt, look });
      g.globalAlpha = 1;
    });
    const loop = (now) => {
      if (last) keep(now - last);
      last = now;
      paint(now);
      frame = seen && !document.hidden ? requestAnimationFrame(loop) : 0;
      if (!frame) last = 0;
    };
    const wake = () => {
      if (!frame && seen && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    const io = new IntersectionObserver(([x]) => {
      seen = x.isIntersecting;
      wake();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', wake);
    fit();
    wake();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', wake);
    };
  }, [item.id]);
  return <canvas ref={ref} className="cover moving" role="img" aria-label={`${item.title}, moving`} />;
}
