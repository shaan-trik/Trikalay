import { useEffect, useRef, useState } from 'react';

const UNITS = [{ s: 3600, name: 'hours' }, { s: 60, name: 'min' }, { s: 1, name: 'sec' }];
const best = (sec) => (sec >= 5400 && sec % 900 === 0 ? 3600 : sec >= 60 && sec % 30 === 0 ? 60 : 1);
const tidy = (n) => Math.round(n * 100) / 100;

// A number to tap up and down, or to type.
export function Num({ label, value, min, max, step = 1, onChange, children, whole = true }) {
  const [text, setText] = useState(null);
  const fit = (n) => Math.min(max, Math.max(min, whole ? Math.round(n) : tidy(n)));
  // In steps of five one goes 1, 5, 10, and back the same way, not 1, 6, 11.
  const five = step === 5 && whole;
  const less = five ? (Math.ceil(value / step) - 1) * step : value - step;
  const more = five ? (Math.floor(value / step) + 1) * step : value + step;
  const type = (t) => {
    setText(t);
    const n = Number(t.replace(',', '.'));
    if (t.trim() && Number.isFinite(n) && n >= min && n <= max) onChange(fit(n));
  };
  return (
    <div className="count" role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        <button type="button" onClick={() => { setText(null); onChange(fit(less)); }} disabled={value <= min} aria-label={`${label}, less`}>−</button>
        <input
          inputMode={whole ? 'numeric' : 'decimal'} aria-label={label} value={text ?? String(tidy(value))}
          onFocus={(e) => e.target.select()} onChange={(e) => type(e.target.value)} onBlur={() => setText(null)}
        />
        <button type="button" onClick={() => { setText(null); onChange(fit(more)); }} disabled={value >= max} aria-label={`${label}, more`}>+</button>
        {children}
      </div>
    </div>
  );
}

// A length of time. It is kept in seconds and shown in the unit the person likes.
export function Length({ label, sec, onChange, min = 1, max = 43200, units = [3600, 60, 1] }) {
  const fit = (s) => (units.includes(best(s)) ? best(s) : units.at(-1));
  const [unit, setUnit] = useState(() => fit(sec));
  const typed = useRef(sec);
  useEffect(() => {
    // Set from outside, such as matching a recording: show it in a unit that fits it.
    if (typed.current !== sec && tidy(sec / unit) !== sec / unit) setUnit(fit(sec));
    typed.current = sec;
  }, [sec]);
  const by = unit === 3600 ? 0.25 : unit === 60 ? (sec >= 600 ? 5 : 1) : 5;
  const to = (n) => {
    typed.current = Math.min(max, Math.max(min, Math.round(n * unit)));
    onChange(typed.current);
  };
  return (
    <Num label={label} value={sec / unit} min={min / unit} max={max / unit} step={by} whole={false} onChange={to}>
      <select aria-label={`${label}, unit`} value={unit} onChange={(e) => setUnit(Number(e.target.value))}>
        {UNITS.filter((u) => units.includes(u.s)).map((u) => <option key={u.s} value={u.s}>{u.name}</option>)}
      </select>
    </Num>
  );
}

export function Pick({ label, options, value, onPick }) {
  return (
    <div className="pick">
      {label && <span>{label}</span>}
      <div className="chips" role="group" aria-label={label}>
        {options.map((o) => <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onPick(o.id)}>{o.name}</button>)}
      </div>
    </div>
  );
}
