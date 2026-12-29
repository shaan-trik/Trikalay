import { useEffect, useRef, useState } from 'react';
import { release } from '../ui/release.js';
import { detail, paced, sharpest, steady } from '../ui/steady.js';

// The living picture of a dharana that is a world of its own. It is drawn from the same score as its sound.
// `look` is the ref the sitting writes to, `from` the second of the sitting at which this practice begins.
export default function Journey({ look, world, from, resting }) {
  const ref = useRef(null);
  const now = useRef(null);
  const [again, setAgain] = useState(0); // a phone may take the picture away while another app is open
  const [go, setGo] = useState(!world.soon); // its sound comes first, the picture right after it
  now.current = { world, from, resting };
  useEffect(() => {
    let on = true;
    if (!go) world.soon?.finally(() => on && setGo(true)) ?? setGo(true);
    return () => { on = false; };
  }, [go, world]);
  useEffect(() => {
    if (!go) return undefined;
    const el = ref.current;
    const scene = now.current.world.scene(el);
    scene.low = 0.17;
    let frame = 0;
    let dark = 0;
    let last = 0;
    let draw = scene;
    let of = now.current.world;
    const fit = () => {
      const d = Math.min(sharpest, devicePixelRatio || 1) * detail().sharp;
      const [w, h] = [Math.round(el.clientWidth * d), Math.round(el.clientHeight * d)];
      if (w && h && (el.width !== w || el.height !== h)) Object.assign(el, { width: w, height: h });
    };
    const keep = steady(fit);
    const paint = paced((ms) => {
      const x = now.current;
      if (x.world !== of) draw = scene.with((of = x.world)); // other minutes: the same picture, laid out anew
      const dim = look.current.dim || 0; // it goes dark with the last of its sound
      if (dim !== dark) el.style.opacity = 1 - (dark = dim);
      draw.draw(x.resting ? x.world.poster : Math.max(0, (look.current.t || 0) - x.from), ms / 1000);
    });
    const loop = (ms) => {
      if (last) keep(ms - last);
      last = ms;
      paint(ms);
      frame = document.hidden ? 0 : requestAnimationFrame(loop);
      if (!frame) last = 0;
    };
    const wake = () => {
      if (!frame && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const lost = (e) => e.preventDefault();
    const back = () => setAgain((n) => n + 1);
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    document.addEventListener('visibilitychange', wake);
    el.addEventListener('webglcontextlost', lost);
    el.addEventListener('webglcontextrestored', back);
    fit();
    wake();
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      document.removeEventListener('visibilitychange', wake);
      el.removeEventListener('webglcontextlost', lost);
      el.removeEventListener('webglcontextrestored', back);
      release(el);
    };
  }, [look, again, go]);
  return <canvas ref={ref} className="lines ball" aria-hidden="true" />;
}
