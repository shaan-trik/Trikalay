// A page that is not in the menus: the breath figure in a few ways, each with a meter, so that a real phone can show which
// way stays smooth and sharp. Nothing here is kept.
import { useEffect, useRef, useState } from 'react';
import { freeIn, stepsOf, strokeAt } from '../../../shared/breath.js';
import { momentAt, storyOf } from '../../../shared/figure.js';
import { partOf } from '../../../shared/ready.js';
import { figures } from '../yog/figures/index.js';
import { openJourney } from '../lib/journey.js';
import { useLibrary } from '../lib/library.js';

const NADI = { title: 'Nadi Shodhan', kind: 'pranayam', breath: { ratio: [4, 16, 8], rounds: 12, alternate: true } };
const FAST = { title: 'Bhastrika', kind: 'pranayam', fast: { way: 'bhastrika', in: 0.5, out: 0.5, reps: 20, rounds: 3, rest: 60 } };
const WAYS = [
  { id: 'a', label: '1. As the site draws it now', sharp: 2, pace: 30, wait: true },
  { id: 'b', label: '2. A little less sharp, as before today', sharp: 1.5, pace: 30, wait: true },
  { id: 'c', label: '3. As now, never waiting between pictures', sharp: 2, pace: 30, wait: false },
  { id: 'd', label: '4. As now, sixty pictures a second', sharp: 2, pace: 60, wait: false },
];

function run(el, item, way, meter) {
  const g = el.getContext('2d');
  const draw = figures(g);
  const steps = stepsOf({ steps: [{ id: 'p', ...partOf(item) }] }, 0);
  const story = storyOf(steps);
  const mine = (s, k) => steps.find((q) => q.n === s.n && q.k === k)?.side;
  const ring = steps.filter((q) => q.n === 1 && ['in', 'hold', 'out'].includes(q.k));
  const box = {};
  const fit = () => {
    const d = Math.min(way.sharp, devicePixelRatio || 1);
    const [W, H] = [el.clientWidth, el.clientHeight];
    el.width = Math.round(W * d);
    el.height = Math.round(H * d);
    g.setTransform(d, 0, 0, d, 0, 0);
    Object.assign(box, { W, H, X: W / 2, Y: H / 2, R: Math.min(W * 0.33, H * 0.33) });
  };
  fit();
  let time = 0;
  let drawn = 0;
  let due = 0;
  let cost = 0;
  let frame = 0;
  let last = 0;
  let after = false; // the frame after a picture shows how long the phone took to show it, as the site does
  const shown = [];
  const loop = (now) => {
    frame = requestAnimationFrame(loop);
    if (after && way.wait) {
      cost += (Math.min(Math.max(0, now - last - 17), 160) - cost) * 0.2;
      if (cost > 9) due = Math.max(due, now + cost);
    }
    after = false;
    last = now;
    if (now < due - 4) return;
    after = true;
    const dt = drawn ? Math.min(0.1, (now - drawn) / 1000) : 0.016;
    drawn = now;
    due = Math.max(due + 1000 / way.pace, now);
    time += dt;
    const t = time % story.total;
    const m = momentAt(story, t);
    let at = 0;
    const s = steps.find((q) => (at += q.sec) > t) || steps[0];
    const into = t - (at - s.sec);
    const stroke = s.k === 'fast' ? { ...strokeAt(s, into), soft: freeIn(s) } : null;
    const look = { k: s.k, f: Math.min(1, into / s.sec), side: s.side, from: mine(s, 'in'), to: mine(s, 'out'), ring: ring.length ? ring : null, fast: steps.find((q) => q.k === 'fast'), round: s.n, of: s.of, n: 0, ...stroke };
    g.clearRect(0, 0, box.W, box.H);
    draw(box, { ...m, t: now / 1000, dt, look });
    shown.push(now);
  };
  frame = requestAnimationFrame(loop);
  const tick = setInterval(() => {
    const now = performance.now();
    while (shown.length && shown[0] < now - 5000) shown.shift();
    let snaps = 0;
    for (let i = 1; i < shown.length; i++) if (shown[i] - shown[i - 1] > 70) snaps += 1;
    meter(`${(shown.length / 5).toFixed(0)} pictures a second, ${snaps} jumps in the last 5 seconds, ${el.width} by ${el.height}`);
  }, 1000);
  return () => {
    cancelAnimationFrame(frame);
    clearInterval(tick);
  };
}

// Naam Sumiran's picture alone, full screen as in a sitting, with no sound and no sound clock. If it jumps here, the phone
// cannot draw it fast enough at that sharpness; if it is smooth here, what jumps in a sitting is the clock.
const NAAM_WAYS = [
  { id: 'n2', label: 'Sharp as now', sharp: 2 },
  { id: 'n15', label: 'A little less sharp', sharp: 1.5 },
  { id: 'n1', label: 'Half as sharp', sharp: 1 },
];
function runNaam(el, world, way, meter) {
  const scene = world.scene(el);
  scene.low = 0.17;
  const d = Math.min(way.sharp, devicePixelRatio || 1);
  el.width = Math.round(el.clientWidth * d);
  el.height = Math.round(el.clientHeight * d);
  const from = Math.max(0, world.heart - 40); // where it falls deeper all the time
  const start = performance.now();
  const shown = [];
  let frame = 0;
  const loop = (now) => {
    frame = requestAnimationFrame(loop);
    scene.draw(from + (((now - start) / 1000) % 90), now / 1000);
    shown.push(now);
  };
  frame = requestAnimationFrame(loop);
  const tick = setInterval(() => {
    const now = performance.now();
    while (shown.length && shown[0] < now - 5000) shown.shift();
    let snaps = 0;
    for (let i = 1; i < shown.length; i++) if (shown[i] - shown[i - 1] > 50) snaps += 1;
    meter(`${(shown.length / 5).toFixed(0)} pictures a second, ${snaps} jumps in the last 5 seconds, ${el.width} by ${el.height}`);
  }, 1000);
  return () => {
    cancelAnimationFrame(frame);
    clearInterval(tick);
  };
}
function NaamTest({ onBack }) {
  const ref = useRef(null);
  const { data: library } = useLibrary();
  const [world, setWorld] = useState(null);
  const [way, setWay] = useState(NAAM_WAYS[0]);
  const [meter, setMeter] = useState('Opening Naam Sumiran…');
  const item = library && [...(library.items || []), ...(library.locked || [])].find((x) => x.title === 'Naam Sumiran');
  useEffect(() => {
    if (!library) return undefined;
    if (!item) { setMeter('Naam Sumiran is not open for this account.'); return undefined; }
    let on = true;
    openJourney(item.id).then((w) => on && setWorld(w.make('sumiran', 20 * 60, false, { naam: 'शिव' })), () => on && setMeter('Naam Sumiran is not open for this account. Sign in first.'));
    return () => { on = false; };
  }, [library, item]);
  useEffect(() => {
    if (!world) return undefined;
    setMeter('Measuring…');
    return runNaam(ref.current, world, way, setMeter);
  }, [world, way]);
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#000', zIndex: 50 }}>
      <canvas key={way.id} ref={ref} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <div style={{ position: 'absolute', left: 12, right: 12, bottom: 12, display: 'grid', gap: 8, background: 'rgba(0,0,0,.6)', padding: 12, borderRadius: 12 }}>
        <p aria-live="polite" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>{meter}</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {NAAM_WAYS.map((w, i) => <button key={w.id} type="button" aria-pressed={way.id === w.id} onClick={() => setWay(w)}>{`${i + 5}. ${w.label}`}</button>)}
          <button type="button" className="quiet" onClick={onBack}>Back</button>
        </div>
      </div>
    </div>
  );
}

export default function Smooth() {
  const ref = useRef(null);
  const [way, setWay] = useState(WAYS[0]);
  const [fast, setFast] = useState(false);
  const [meter, setMeter] = useState('Measuring…');
  const [naam, setNaam] = useState(false);
  useEffect(() => {
    if (naam) return undefined;
    setMeter('Measuring…');
    return run(ref.current, fast ? FAST : NADI, way, setMeter);
  }, [way, fast, naam]);
  if (naam) return <NaamTest onBack={() => setNaam(false)} />;
  return (
    <main className="page smooth" style={{ padding: '16px var(--gutter)', maxWidth: 560, margin: '0 auto' }}>
      <h1>Smooth</h1>
      <p className="mut">Watch each one for 10 seconds and note the line under the picture.</p>
      <canvas ref={ref} style={{ display: 'block', width: '100%', height: '52vh', background: '#06070a', borderRadius: 12 }} />
      <p aria-live="polite" style={{ margin: '10px 0 14px', fontVariantNumeric: 'tabular-nums' }}>{meter}</p>
      <div style={{ display: 'grid', gap: 10 }}>
        {WAYS.map((w) => (
          <button key={w.id} type="button" aria-pressed={way.id === w.id} onClick={() => setWay(w)} style={{ textAlign: 'left', padding: '14px 16px' }}>{w.label}</button>
        ))}
        <button type="button" className="quiet" onClick={() => setFast(!fast)}>{fast ? 'Show Nadi Shodhan' : 'Show Bhastrika, which moves fast'}</button>
        <button type="button" className="quiet" onClick={() => setNaam(true)}>Show Naam Sumiran</button>
      </div>
    </main>
  );
}
