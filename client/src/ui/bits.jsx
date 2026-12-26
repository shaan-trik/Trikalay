import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { LEVELS } from '../../../shared/track.js';
import Icon from '../Icon.jsx';
import { Mark } from '../Logo.jsx';

export function Head({ title, children, action }) {
  return (
    <header className="head">
      <div>
        <h1>{title}</h1>
        {children && <p className="sub">{children}</p>}
      </div>
      {action}
    </header>
  );
}

// Levels, not yes or no. The word is always there, so colour never has to say it alone. A second tap clears it.
export function Levels({ value, onChange, label, big }) {
  return (
    <div className={`levels${big ? ' big' : ''}`} role="group" aria-label={label}>
      {LEVELS.map((l) => (
        <button key={l.v} type="button" aria-pressed={value === l.v} className={value != null && l.v <= value && value > 0 ? 'lit' : ''} onClick={() => onChange(value === l.v ? null : l.v)}>
          <i />
          <span>{l.name}</span>
        </button>
      ))}
    </div>
  );
}

export function Waiting() {
  return <p className="waiting" role="status"><Mark />Opening…</p>;
}
export function Broken({ error, retry }) {
  return (
    <div className="empty" role="alert">
      <p>{error?.status === 404 ? 'This page is not here any more.' : 'This could not be opened. Check your internet and try again.'}</p>
      {retry && error?.status !== 404 && <button className="btn" onClick={retry}>Try again</button>}
    </div>
  );
}
export function Empty({ title, children, to, act, onClick }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{children}</p>
      {to && <Link className="btn main" to={to}>{act}</Link>}
      {onClick && <button className="btn main" onClick={onClick}>{act}</button>}
    </div>
  );
}
export function Back({ to, children }) {
  return <Link className="back" to={to}><Icon name="prev" />{children}</Link>;
}

// A text box that keeps itself: it saves a moment after the person stops writing.
export function Note({ value = '', onSave, label, hint, rows = 2, max = 2000 }) {
  const [text, setText] = useState(value);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (!dirty) setText(value);
  }, [value, dirty]);
  useEffect(() => {
    if (!dirty) return undefined;
    const t = setTimeout(() => {
      onSave(text);
      setDirty(false);
    }, 600);
    return () => clearTimeout(t);
  }, [text, dirty]);
  return (
    <label className="field note">
      <span>{label}</span>
      <textarea
        rows={rows} maxLength={max} value={text} placeholder={hint}
        onChange={(e) => { setText(e.target.value); setDirty(true); }}
        onBlur={() => { if (dirty) { onSave(text); setDirty(false); } }}
      />
    </label>
  );
}

export function Stepper({ label, value, min, max, step = 1, onChange, unit }) {
  const to = (v) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span>{label}</span>
      <div>
        <button type="button" onClick={() => to(value - step)} disabled={value <= min} aria-label={`${label}, less`}>−</button>
        <b>{value}{unit && <small> {unit}</small>}</b>
        <button type="button" onClick={() => to(value + step)} disabled={value >= max} aria-label={`${label}, more`}>+</button>
      </div>
    </div>
  );
}

// "Added", with the way back. Undo instead of "are you sure?".
let say = () => {};
export const toast = (text, undo) => say({ text, undo, n: Date.now() });
export function Toasts({ children }) {
  const [t, setT] = useState(null);
  say = setT;
  useEffect(() => {
    if (!t) return undefined;
    const x = setTimeout(() => setT(null), 6000);
    return () => clearTimeout(x);
  }, [t]);
  return (
    <div className="toasts">
      <div role="status">
        {t?.text && (
          <div className="toast" key={t.n}>
            <span>{t.text}</span>
            {t.undo && <button onClick={() => { t.undo(); setT(null); }}>Undo</button>}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
