// What a preview has and a sitting has not: a playhead, the way back and forward, and a tap to any moment of the practice.
import { useEffect, useRef } from 'react';
import Icon from '../Icon.jsx';
import { time } from '../lib/player.js';

const HOP = 15;

// The moments one may want to go to, each with the second it begins at. A world of its own names them itself.
export function momentsOf(steps, worlds) {
  const total = steps.reduce((a, s) => a + s.sec, 0);
  // Of several practices, where each of them begins.
  if (steps.some((s) => s.step !== steps[0].step)) {
    const out = [];
    let at = 0;
    for (const s of steps) {
      if (s.step >= out.length) out.push({ t: at, name: s.name });
      at += s.sec;
    }
    return out;
  }
  const world = worlds.find(Boolean);
  if (world) {
    const out = [];
    let last = null;
    for (let t = 0; t < total; t += 0.5) {
      const { name } = world.moment(t);
      if (name !== last) out.push({ t, name });
      last = name;
    }
    const heart = out.findLast((m) => m.t <= (world.heart ?? world.poster));
    return out.map((m) => ({ ...m, heart: m === heart }));
  }
  const marks = [];
  let at = 0;
  for (const s of steps) {
    marks.push({ ...s, t: at });
    at += s.sec;
  }
  const rounds = marks.filter((s) => s.k === 'fast' || s.k === 'round' || (s.k === 'sit' && s.n));
  if (rounds.length > 1 && rounds.length <= 12) {
    const word = rounds[0].k === 'sit' ? 'Set' : 'Round';
    return marks.filter((s) => rounds.includes(s) || s.k === 'rest').map((s) => ({ t: s.t, name: s.k === 'rest' ? 'Rest' : `${word} ${s.n}` }));
  }
  const breaths = marks.filter((s) => s.k === 'in');
  if (breaths.length > 2) {
    const hold = marks.find((s) => s.k === 'hold');
    const out = marks.find((s) => s.k === 'out');
    const rest = marks.find((s) => s.k === 'rest');
    const half = breaths[Math.floor(breaths.length / 2)];
    return [{ t: 0, name: 'First breath' }, hold && { t: hold.t, name: 'The hold' }, { t: out.t, name: 'Breath out' }, rest && { t: rest.t, name: 'Rest' }, half.t !== rest?.t && { t: half.t, name: 'Halfway' }, { t: breaths.at(-1).t, name: 'Last breath' }].filter(Boolean).sort((a, b) => a.t - b.t);
  }
  return [{ t: 0, name: 'How it begins' }, { t: total / 2, name: 'Halfway' }, { t: Math.max(total * 0.75, total - 45), name: 'How it ends' }];
}

// `onGo(second, soon)`: `soon` while the playhead is still being moved. Without it nothing can be moved yet.
export function Playhead({ at, total, moments, playing, busy, onPlay, onGo }) {
  const row = useRef(null);
  const here = moments.findLastIndex((m) => m.t <= at + 0.6);
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector('[aria-current]');
    if (on) el.scrollTo({ left: on.offsetLeft - el.offsetLeft - (el.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }, [here, moments]);
  // How much is behind the playhead, so that what stands above can keep clear of it.
  const bar = useRef(null);
  useEffect(() => {
    const el = bar.current.parentElement;
    const ro = new ResizeObserver(() => el.parentElement.style.setProperty('--foot', `${el.offsetHeight - 30}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const heart = moments.find((m) => m.heart);
  return (
    <>
      {moments.length > 0 && (
        <div className="moments" role="group" aria-label="Go to" ref={row}>
          {heart && <button type="button" className="heart" disabled={!onGo} onClick={() => onGo(heart.t)}>The heart of it</button>}
          {moments.map((m, i) => <button key={i} type="button" disabled={!onGo} aria-current={i === here || undefined} onClick={() => onGo(m.t)}>{m.name}</button>)}
        </div>
      )}
      <div ref={bar}>
        <div className="playline">
          {moments.slice(1).map((m, i) => <span key={i} style={{ left: `calc(9.5px + (100% - 19px) * ${m.t / total})` }} />)}
          <input className="seek" type="range" min="0" max={total} step="1" value={at} style={{ '--p': at / total }} disabled={!onGo} aria-label="Move through the preview" aria-valuetext={`${time(at)} of ${time(total)}`} onChange={(e) => onGo(Number(e.target.value), true)} />
        </div>
        <div className="times"><span>{time(at)}</span><span>{time(total)}</span></div>
      </div>
      <div className="transport">
        {busy ? <p role="status">{busy}</p> : (
          <>
            <button type="button" disabled={!onGo} onClick={() => onGo(at - HOP)} aria-label={`Back ${HOP} seconds`}><Icon name="back15" /></button>
            <button type="button" className="play" onClick={onPlay} aria-label={playing ? 'Pause' : 'Play'}><Icon name={playing ? 'pause' : 'play'} /></button>
            <button type="button" disabled={!onGo} onClick={() => onGo(at + HOP)} aria-label={`Forward ${HOP} seconds`}><Icon name="fwd15" /></button>
          </>
        )}
      </div>
    </>
  );
}

export const Ended = ({ name }) => (
  <div className="watch-end">
    <h1>Now feel it yourself</h1>
    <p className="sub">You have seen the way {name} goes. What happens inside you, no preview can show.</p>
  </div>
);
