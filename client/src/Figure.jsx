import { useEffect, useState } from 'react';

// The large line figure of each area, shown on desktop.
const range = (n) => Array.from({ length: n }, (_, i) => i);
const C = 300;

// One breath in the 1 : 4 : 2 ratio at x2, with the 2 second pause after the exhale.
const BREATH = [
  { name: 'Inhale', sec: 2, open: true },
  { name: 'Hold', sec: 8, open: true },
  { name: 'Exhale', sec: 4, open: false },
  { name: 'Pause', sec: 2, open: false },
];

function Frame({ children, label }) {
  return (
    <div className="figure">
      <svg viewBox="0 0 600 600" aria-hidden="true">
        <defs>
          <radialGradient id="core">
            <stop offset="0" stopColor="#fff" />
            <stop offset=".12" stopColor="var(--accent)" stopOpacity=".85" />
            <stop offset=".45" stopColor="var(--accent)" stopOpacity=".26" />
            <stop offset=".75" stopColor="var(--accent)" stopOpacity=".06" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
        </defs>
        {children}
      </svg>
      {label && <p className="figure-label">{label}</p>}
    </div>
  );
}

// A line in the figure: fainter further out, with light passing through line by line.
const line = (i, n) => ({ '--o': (0.9 - (0.78 * i) / n).toFixed(2), animationDelay: `${i * 0.18}s` });

function Yog() {
  const [step, setStep] = useState(0);
  const phase = BREATH[step];
  useEffect(() => {
    const t = setTimeout(() => setStep((s) => (s + 1) % BREATH.length), phase.sec * 1000);
    return () => clearTimeout(t);
  }, [step, phase.sec]);
  const n = 20;
  return (
    <Frame label={<><b>{phase.name}</b><span>1 : 4 : 2</span></>}>
      <g className="breath" style={{ '--sec': `${phase.sec}s`, '--scale': phase.open ? 1 : 0.5 }}>
        <circle className="orb" cx={C} cy={C} r="190" fill="url(#core)" />
        {range(n).map((i) => (
          <circle key={i} className="ln still" cx={C} cy={C} r={50 + i * 12.500} style={{ '--o': line(i, n)['--o'], '--lag': `${i * 0.02}s` }} />
        ))}
      </g>
    </Frame>
  );
}

function Gyan() {
  const n = 17;
  return (
    <Frame>
      <circle cx={C} cy={C} r="200" fill="url(#core)" />
      {range(n).map((i) => {
        const h = 70 + i * 28;
        return <path key={i} className="ln" d={`M20 ${C}Q${C} ${C - h} 580 ${C}Q${C} ${C + h} 20 ${C}z`} style={line(i, n)} />;
      })}
      {range(4).map((i) => <circle key={i} className="ln" cx={C} cy={C} r={34 + i * 17} style={line(i, 6)} />)}
    </Frame>
  );
}

function Charya() {
  const n = 26;
  return (
    <Frame>
      <circle cx={C} cy={C} r="170" fill="url(#core)" />
      {range(n).map((i) => {
        const r = 26 * 1.108 ** i;
        const pts = [90, 210, 330].map((a) => {
          const t = ((a + i * 3.400) * Math.PI) / 180;
          return `${(C + r * Math.cos(t)).toFixed(1)},${(C + r * Math.sin(t)).toFixed(1)}`;
        });
        return <polygon key={i} className="ln" points={pts.join(' ')} style={line(i, n * 1.5)} />;
      })}
    </Frame>
  );
}

function You() {
  const n = 15;
  return (
    <Frame>
      <ellipse cx={C} cy="400" rx="150" ry="260" fill="url(#core)" />
      {range(n).map((i) => {
        const w = 26 + i * 17;
        return <path key={i} className="ln" d={`M${C - w} 580V${C}a${w} ${w} 0 0 1 ${2 * w} 0V580`} style={line(i, n)} />;
      })}
    </Frame>
  );
}

const FIGURES = { gyan: Gyan, yog: Yog, charya: Charya, you: You };

export default function Figure({ name }) {
  const F = FIGURES[name];
  return <F />;
}
