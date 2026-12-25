import { useRef, useState } from 'react';
import { DAY, PRAHARS, clock, hhmm, lasting, onDay, praharsFit, toMin } from '../../../shared/day.js';
import { beginAll } from '../../../shared/shape.js';
import { changeDayPlan, dayOpen } from '../yog/sequences.js';
import { useNow, useSession, whenIn } from '../lib/session.js';

// The whole day as one ring, midnight at the bottom and noon at the top. Drag a point and that part of the day begins there.
const C = 200;
const R = 150;
const TONES = ['var(--gyan)', 'var(--yog)', 'var(--charya)'];
const angle = (min) => (min / DAY) * Math.PI * 2 + Math.PI / 2;
const at = (min, r = R) => [C + Math.cos(angle(min)) * r, C + Math.sin(angle(min)) * r];

export default function DayRing() {
  const { plan } = useSession();
  const now = useNow();
  const [mine, setMine] = useState(null);
  const [held, setHeld] = useState(null);
  const svg = useRef(null);
  const starts = mine || plan.starts;
  const mins = starts.map((t) => onDay(t, starts));
  const ends = [mins[1], mins[2], mins[0] + DAY];
  const changed = mine && mine.join() !== plan.starts.join();

  // Every part keeps at least one hour.
  const move = (i, min) => {
    const next = starts.with(i, hhmm(Math.round(min / 15) * 15));
    const m = next.map((t) => onDay(t, next));
    if (praharsFit(next) && m[1] - m[0] >= 60 && m[2] - m[1] >= 60 && m[0] + DAY - m[2] >= 60) setMine(next);
  };
  const drag = (e) => {
    if (held == null) return;
    const b = svg.current.getBoundingClientRect();
    const a = Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) - Math.PI / 2;
    move(held, ((a / (Math.PI * 2) + 1) % 1) * DAY);
  };
  const keys = (i) => (e) => {
    const by = { ArrowRight: 15, ArrowUp: 15, ArrowLeft: -15, ArrowDown: -15 }[e.key];
    if (!by) return;
    e.preventDefault();
    move(i, toMin(starts[i]) + by + DAY);
  };
  const [nx, ny] = at(now.getHours() * 60 + now.getMinutes(), R - 30);
  const use = () => whenIn(() => {
    if (dayOpen()) changeDayPlan((p) => beginAll(p, mine), 'Your prahars are set');
  }, 'Sign in to keep your three parts');

  return (
    <div className="dayring">
      <svg ref={svg} viewBox="0 0 400 400" onPointerMove={drag} onPointerUp={() => setHeld(null)} onPointerCancel={() => setHeld(null)}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => {
          const [x1, y1] = at(n * 120, R + 24);
          const [x2, y2] = at(n * 120, R + (n % 3 ? 29 : 35));
          return <line key={n} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeOpacity=".35" />;
        })}
        {PRAHARS.map((p, i) => {
          const [x1, y1] = at(mins[i]);
          const [x2, y2] = at(ends[i]);
          return <path key={p.id} d={`M${x1} ${y1}A${R} ${R} 0 ${ends[i] - mins[i] > DAY / 2 ? 1 : 0} 1 ${x2} ${y2}`} fill="none" stroke={TONES[i]} strokeWidth="20" strokeOpacity=".82" />;
        })}
        <circle cx={nx} cy={ny} r="5" fill="#fff" />
        {PRAHARS.map((p, i) => {
          const [x, y] = at(mins[i]);
          return (
            <g
              key={p.id} role="slider" tabIndex="0" aria-label={`${p.name} begins`} aria-valuemin="0" aria-valuemax={DAY} aria-valuenow={toMin(starts[i])} aria-valuetext={clock(mins[i])}
              className="ring-point" onKeyDown={keys(i)} onPointerDown={(e) => { e.preventDefault(); svg.current.setPointerCapture(e.pointerId); setHeld(i); }}
            >
              <circle cx={x} cy={y} r="30" fill="transparent" />
              <circle cx={x} cy={y} r={held === i ? 19 : 15} fill="#07080a" stroke={TONES[i]} strokeWidth="5" />
            </g>
          );
        })}
      </svg>
      <div>
        <ol>
          {PRAHARS.map((p, i) => (
            <li key={p.id} style={{ '--accent': TONES[i] }} className={held === i ? 'held' : ''}>
              <span className="sa" lang="sa">{p.sa}</span>
              <div><h3>{p.name}</h3><p>{['Sit before the world asks for you.', 'Remember your line in the middle of the work.', 'Look back kindly, and note one thing for tomorrow.'][i]}</p></div>
              <p><b>{clock(mins[i])}</b><small>{lasting(ends[i] - mins[i])}</small></p>
            </li>
          ))}
        </ol>
        {changed ? <button className="btn main" onClick={use}>Make this my day</button> : <p className="under">Drag the three points. If a day runs late, your plan moves with you, and one sitting is still a complete day.</p>}
      </div>
    </div>
  );
}
