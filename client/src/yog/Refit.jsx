// When the day changes: rising late, losing an hour, a heavy day. Every bigger change is shown first, then kept or not.
import { useState } from 'react';
import { clock, isTime, lasting, onDay } from '../../../shared/day.js';
import { isDone } from '../../../shared/follow.js';
import { TIERS, gapFor, onlyToday, refit, tierOf, wallOf } from '../../../shared/refit.js';
import { Dialog } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { newId, setDay } from '../lib/marks.js';
import { followOf, onlyOf, weighOnly } from '../../../shared/only.js';
import { useSession, useToday } from '../lib/session.js';
import { Pick } from '../ui/numbers.jsx';
import { changeDayPlan, changeOnly, dayOpen } from './sequences.js';

const list = (names) => new Intl.ListFormat('en-GB').format(names);
export const Tier = ({ x }) => <em className={`tier t${tierOf(x)}`} title={TIERS.find((t) => t.id === tierOf(x)).name}>{tierOf(x)}</em>;

export function TierPick({ name, value, onPick }) {
  return (
    <div className="tiers" role="radiogroup" aria-label={`How much ${name} matters`}>
      {TIERS.map((t) => <button key={t.id} type="button" role="radio" aria-checked={value === t.id} onClick={() => onPick(t.id)}><b>{t.id}</b>{t.name}</button>)}
    </div>
  );
}

// What today will look like. `how` is what happened, `choices` are the few things one may still choose about it.
export function Preview({ title, now, how, extra, up, yes, no = 'Not now', done, first, onNo, onClose }) {
  const { key, min, day, base, plan } = now;
  const [level, setLevel] = useState(how.level || 0);
  const [keep, setKeep] = useState(how.keep || []);
  const [later, setLater] = useState(0);
  const [soon, setSoon] = useState(15); // on waking: the first thing begins in this many minutes
  const [whole, setWhole] = useState(false);
  const all = extra ? [...base, { ...extra, start: onDay(extra.at, plan.starts), end: onDay(extra.at, plan.starts) + extra.dur }].sort((a, b) => a.start - b.start) : base;
  const shift = whole ? Math.max(0, min + soon - base[0].start) : 0;
  const r = refit({ plan, base: all, day, min, how: { ...how, ...(first && { from: min + soon, shift }), level, keep, later } });
  const { resting, gone, has } = r;
  const accept = () => {
    setDay(key, { live: r.changes, ...(extra && { extra: [...(day.extra || []), extra] }), ...(up && { up: min }) }, done || 'Your day is laid again');
    onClose();
  };
  const choices = [{ id: 0, name: 'Just enough' }, { id: 3, name: 'Keep all' }, ...(has.B && has.C ? [{ id: 2, name: 'A and B' }] : []), { id: 1, name: 'Only A' }];
  const moves = extra ? [{ id: extra.id, name: extra.name, text: `at ${clock(r.live.find((x) => x.id === extra.id)?.start ?? onDay(extra.at, plan.starts))}` }, ...r.moves] : r.moves;
  const order = (m) => r.live.findIndex((x) => x.id === m.id);
  return (
    <Dialog title={title} onClose={onClose}>
      {first && (
        <>
          <Pick label="Your first thing begins" value={soon} options={[{ id: 0, name: 'Now' }, ...[15, 30, 60].map((n) => ({ id: n, name: `In ${lasting(n)}` }))]} onPick={setSoon} />
          <Pick label="And the rest of the day" value={whole} options={[{ id: false, name: 'Catches up by evening' }, { id: true, name: 'Moves with me' }]} onPick={setWhole} />
        </>
      )}
      {(has.B || has.C) && (r.why || level > 0 || how.level > 0) && <Pick label="What today holds" value={level} options={choices} onPick={(n) => { setLevel(n); setKeep(how.keep || []); }} />}
      <div className="moves" aria-live="polite">
        {level === 0 && r.why && resting.length > 0 && <p>{r.why.at == null ? `If everything stays, ${r.why.name} has no room.` : `If everything stays, ${r.why.name} begins only at ${clock(r.why.at)}.`}</p>}
        {resting.length > 0 && (
          <>
            <p><b>Resting today.</b> Tap one to keep it.</p>
            <div className="chips resters">{resting.map((x) => <button key={x.id} type="button" onClick={() => setKeep([...keep, x.id])}><Tier x={x} />{x.name}<small>{lasting(x.dur)}</small></button>)}</div>
          </>
        )}
        {gone.length > 0 && <p>{list(gone.map((x) => x.name))} {gone.length > 1 ? 'do' : 'does'} not fit in what is left of today. {later < 120 && <button type="button" className="text" onClick={() => setLater(later + 30)}>Sleep 30 min later</button>}</p>}
        {(later > 0 || shift > 0) && <p>{plan.sleep ? 'You sleep' : 'Your day ends'} at {clock(r.wall)}.</p>}
        {moves.length > 0 ? <><p>Everything else, for today:</p><ul>{moves.toSorted((a, b) => order(a) - order(b)).map((m) => <li key={m.id}><b>{m.name}</b><span>{m.text}</span></li>)}</ul></> : !resting.length && !gone.length && <p>Nothing has to move.</p>}
      </div>
      <div className="act stays">
        <button type="button" className="btn main" onClick={accept}>{yes || 'Keep this day'}</button>
        <button type="button" className="btn" onClick={() => { onNo?.(); onClose(); }}>{no}</button>
      </div>
    </Dialog>
  );
}

const LOST = [10, 20, 30, 60, 120, 180];

function Add({ now, onSee, onClose }) {
  const { plan } = now;
  const [name, setName] = useState('');
  const [dur, setDur] = useState(30);
  const [t, setT] = useState('B');
  const [time, setTime] = useState('');
  const { min, live, base } = now;
  const late = isTime(time) && onDay(time, plan.starts) < min;
  const see = (e) => {
    e.preventDefault();
    const own = isTime(time);
    const at = own ? onDay(time, plan.starts) : gapFor(live, dur, min, wallOf(plan, base)) ?? min;
    onSee(onlyToday(plan, { id: newId(), name: name.trim() || 'Something new', dur, t, type: 'chore', at }, own));
  };
  return (
    <Dialog title="Add for today" onClose={onClose}>
      <form onSubmit={see}>
        <label className="field"><span>What is it?</span><input autoFocus value={name} maxLength={60} placeholder="Call home" onChange={(e) => setName(e.target.value)} /></label>
        <Pick label="How long?" value={dur} options={[15, 30, 45, 60, 90, 120].map((n) => ({ id: n, name: lasting(n) }))} onPick={setDur} />
        <div className="pick"><span>How much does it matter?</span><TierPick name="it" value={t} onPick={setT} /></div>
        <label className="field time"><span>At a time, or leave it empty for the first free place</span><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        {late && <p className="mut">That time has passed. Choose a later one.</p>}
        <div className="act"><button className="btn main" disabled={late}>See it in my day</button><button type="button" className="btn" onClick={onClose}>Cancel</button></div>
      </form>
    </Dialog>
  );
}

// How much each thing of the day matters, for every day.
export function Tiers({ onClose }) {
  const { plan } = useSession();
  const { day } = useToday();
  const only = followOf(plan, day) === 'sadhana';
  const items = only ? onlyOf(plan) : plan.yog;
  const set = (id, t) => (only ? changeOnly((p) => weighOnly(p, id, t)) : dayOpen() && changeDayPlan((p) => ({ ...p, yog: p.yog.map((x) => (x.id === id ? { ...x, t } : x)) })));
  return (
    <Dialog title="What matters most" onClose={onClose}>
      <ul className="tier-words">{TIERS.map((t) => <li key={t.id}><em className={`tier t${t.id}`}>{t.id}</em><span><b>{t.name}</b>{t.about}</span></li>)}</ul>
      <ul className="tier-list">{items.map((x) => <li key={x.id}><b>{x.name}</b><TierPick name={x.name} value={tierOf(x)} onPick={(t) => set(x.id, t)} /></li>)}</ul>
      <div className="act"><button type="button" className="btn main" onClick={onClose}>Done</button></div>
    </Dialog>
  );
}

// The one door for everything that can happen to a day.
export function Changed({ now, open, shifted, onLeave, onBack, onClose }) {
  const [step, setStep] = useState(null);
  const { min, day, live } = now;
  if (step?.see) return <Preview now={now} {...step.see} onClose={onClose} />;
  if (step === 'add') return <Add now={now} onSee={(extra) => setStep({ see: { title: extra.name, how: { keep: [extra.id] }, extra, yes: 'Add it', done: `${extra.name} is in today` } })} onClose={onClose} />;
  if (step === 'tiers') return <Tiers onClose={onClose} />;
  const ahead = live.filter((x) => x.end > min && !isDone(x, day));
  if (step === 'cancel') {
    return (
      <Dialog title="What is cancelled?" onClose={onClose}>
        <ul className="picklist">{ahead.map((x) => <li key={x.id}><button type="button" onClick={() => { onLeave(x); onClose(); }}><b>{x.name}</b><small>{clock(x.start)}</small></button></li>)}</ul>
        <button type="button" className="quiet" onClick={() => setStep(null)}>Back</button>
      </Dialog>
    );
  }
  const heavy = ahead.some((x) => tierOf(x) === 'C') ? 2 : 1;
  return (
    <Dialog title="What changed?" onClose={onClose}>
      <div className="doors">
        <section>
          <b>I lost some time</b><small>Something came up, or I am late. The day goes on after</small>
          <div className="chips">{LOST.map((n) => <button key={n} type="button" onClick={() => setStep({ see: { title: `The day goes on at ${clock(min + n)}`, how: { from: min + n, cut: true } } })}>{lasting(n)}</button>)}</div>
        </section>
        {open.length > 0 && <button type="button" onClick={() => setStep({ see: { title: 'A place for what is open', how: { put: open.map((x) => x.id), keep: open.map((x) => x.id) }, yes: 'Yes, there' } })}><b>Something is still open</b><small>Find a place today for {list(open.map((x) => x.name))}</small></button>}
        {ahead.length > 0 && <button type="button" onClick={() => setStep({ see: { title: 'A lighter day', how: { level: heavy } } })}><b>Today is heavy</b><small>Let C rest, or keep only A</small></button>}
        {ahead.length > 0 && <button type="button" onClick={() => setStep('cancel')}><b>Something is cancelled</b><small>Its time becomes free</small></button>}
        <button type="button" onClick={() => setStep('add')}><b>Add something</b><small>Only for today</small></button>
        <button type="button" onClick={() => setStep('tiers')}><b>Set A, B and C</b><small>What must happen, and what may rest</small></button>
        {shifted && <button type="button" onClick={() => { onBack(); onClose(); }}><b>Put my day back</b><small>The usual times again</small></button>}
      </div>
      <button type="button" className="quiet" onClick={onClose}>Close</button>
    </Dialog>
  );
}

// What comes first on the page, and whether the Why stays in sight.
export function Arrange({ page, onChange, onClose }) {
  return (
    <Dialog title="Arrange this page" onClose={onClose}>
      <Pick label="What comes first" value={page.first || 'circle'} options={[{ id: 'circle', name: 'The circle' }, { id: 'list', name: 'The list of my day' }]} onPick={(first) => onChange({ ...page, first })} />
      <label className="check"><input type="checkbox" checked={!!page.why} onChange={(e) => onChange({ ...page, why: e.target.checked })} /><span>Keep my Why in sight</span></label>
      <div className="act"><button type="button" className="btn main" onClick={onClose}>Done</button></div>
    </Dialog>
  );
}
export const Door = ({ onOpen }) => <button type="button" className="still-open" onClick={onOpen}><Icon name="timer" /><span>My day changed</span><Icon name="next" /></button>;
