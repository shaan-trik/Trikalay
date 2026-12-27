import { useRef } from 'react';
import { DAY, PRAHARS } from '../../../shared/day.js';
import { tierOf } from '../../../shared/refit.js';
import Icon from '../Icon.jsx';
import Lines from '../ui/Lines.jsx';

// The day as one circle: midnight below, noon above, as on the home page. Practices are its lights.
// Everything it shows is also written in the list beside it, so it is a picture and not a control.
const C = 200;
const R = 168;
const angle = (min) => (min / DAY) * Math.PI * 2 + Math.PI / 2;
const at = (min, r = R) => [C + Math.cos(angle(min)) * r, C + Math.sin(angle(min)) * r];
const arc = (from, to, r = R) => {
  const [x1, y1] = at(from, r);
  const [x2, y2] = at(Math.min(to, from + DAY - 1), r);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)}A${r} ${r} 0 ${to - from > DAY / 2 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};
const gap = (p) => Math.min(9, (p.to - p.from) / 4); // a breath between one part of the day and the next
const INSIDE = R - 31; // where the symbols stand

export default function DayCircle({ parts, live, kept, front, min, still, children }) {
  const first = parts[0].from;
  const sits = parts.reduce((a, p) => a + p.sits, 0);
  const whole = sits > 0 && parts.every((p) => !p.sits || p.lit);
  const look = useRef({ shape: 1, open: 1, glow: 0.5 });
  look.current.glow = sits ? 0.45 + (0.55 * parts.reduce((a, p) => a + p.kept, 0)) / sits : 0.45;
  const [nx, ny] = at(min);
  return (
    <div className={`circle${whole ? ' whole' : ''}`}>
      <div className="circle-lines"><Lines look={look} /></div>
      <svg viewBox="0 0 400 400" aria-hidden="true">
        {parts.map((p, i) => <path key={i} className="track" d={arc(p.from + gap(p), p.to - gap(p))} />)}
        {!still && parts.map((p, i) => min > p.from + gap(p) && <path key={i} className="gone" d={arc(p.from + gap(p), Math.min(min, p.to - gap(p)))} />)}
        {live.filter((x) => !x.seq).map((x) => <path key={x.id} className={`task w${tierOf(x)}${kept(x) ? ' kept' : ''}`} d={arc(x.start, Math.min(x.end, first + DAY - 2))} />)}
        {live.filter((x) => x.seq).map((x) => {
          const [bx, by] = at(x.start + 6);
          return (
            <g key={x.id} className={`light w${tierOf(x)}${kept(x) ? ' kept' : ''}${front?.id === x.id ? ' front' : ''}`}>
              <path d={arc(x.start + 6, Math.min(Math.max(x.start + 7, x.end), first + DAY - 2))} />
              <circle cx={bx} cy={by} r="10" />
            </g>
          );
        })}
        {parts.map((p, i) => p.lit && <path key={i} className="lit" pathLength="1" d={arc(p.from + gap(p) * 0.7, p.to - gap(p) * 0.7, R + 18)} />)}
        <circle className="halo" cx={nx} cy={ny} r="15" />
        <circle className="here" cx={nx} cy={ny} r="6.500" />
      </svg>
      {parts.map((p, i) => {
        if (p.to - p.from < 75) return null; // too short for a symbol; the list beside it still names it
        const [x, y] = at(p.from + 20, INSIDE);
        return <span key={i} className={`circle-symbol${p.lit ? ' lit' : ''}`} style={{ left: `${x / 4}%`, top: `${y / 4}%` }}><Icon name={PRAHARS[i].id} /></span>;
      })}
      <div className="circle-words">{children}</div>
    </div>
  );
}

// Only the sadhana: every chosen practice is one equal piece of the ring, and the ring is whole when all are kept.
// No hour is shown, because none is asked for.
const turn = (t, r = R) => [C + Math.sin(t * Math.PI * 2) * r, C - Math.cos(t * Math.PI * 2) * r];
export function SitCircle({ items, kept, front, children }) {
  const n = Math.max(1, items.length);
  const done = items.filter(kept).length;
  const whole = items.length > 0 && done === items.length;
  const look = useRef({ shape: 1, open: 1, glow: 0.45 });
  look.current.glow = 0.45 + (0.55 * done) / n;
  const space = Math.min(0.05, 0.3 / n);
  return (
    <div className={`circle sits${whole ? ' whole' : ''}`}>
      <div className="circle-lines"><Lines look={look} /></div>
      <svg viewBox="0 0 400 400" aria-hidden="true">
        {items.map((x, i) => {
          const from = i / n;
          const to = (i + 1) / n - space;
          const [x1, y1] = turn(from);
          const [x2, y2] = turn(to);
          return (
            <g key={x.id} className={`light${kept(x) ? ' kept' : ''}${front?.id === x.id ? ' front' : ''}`}>
              <path d={`M${x1.toFixed(2)} ${y1.toFixed(2)}A${R} ${R} 0 ${to - from > 0.5 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`} />
              <circle cx={x1} cy={y1} r="10" />
            </g>
          );
        })}
      </svg>
      {items.map((x, i) => {
        if (i && items[i - 1].prahar === x.prahar) return null;
        const [a, b] = turn(i / n, INSIDE);
        return <span key={x.id} className={`circle-symbol${kept(x) ? ' lit' : ''}`} style={{ left: `${a / 4}%`, top: `${b / 4}%` }}><Icon name={PRAHARS[x.prahar].id} /></span>;
      })}
      <div className="circle-words">{children}</div>
    </div>
  );
}
