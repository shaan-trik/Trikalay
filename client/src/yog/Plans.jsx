// The person's plans for the day: choose one, make one, and look after the one in use.
import { useState } from 'react';
import { changedSince, dropPlan, goBack, hoursOf, lockPlan, newPlan, plansIn, renamePlan, saveVersion, usePlan, usingOf } from '../../../shared/plans.js';
import { dateKey, lasting } from '../../../shared/day.js';
import { Dialog } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { newId } from '../lib/marks.js';
import { useSession } from '../lib/session.js';
import { changeDayPlan } from './sequences.js';

const dayName = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
};

export function PlansDialog({ onClose, make = true }) {
  const { plan } = useSession();
  const [naming, setNaming] = useState(false);
  const plans = plansIn(plan);
  const now = usingOf(plan);
  const [name, setName] = useState(plans.some((x) => x.name === 'Travel day') ? '' : 'Travel day');
  const pick = (x) => {
    onClose();
    if (x.id !== now.id) changeDayPlan((p) => usePlan(p, x.id), `You are following ${x.name}`);
  };
  const create = (empty) => {
    const id = newId();
    onClose();
    changeDayPlan((p) => newPlan(p, id, name.trim(), empty), `${name.trim()} is ready to shape`);
  };
  if (naming) {
    return (
      <Dialog title="A new plan" onClose={onClose}>
        <form onSubmit={(e) => { e.preventDefault(); create(false); }}>
          <label className="field"><span>Its name</span><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} autoFocus /></label>
          <div className="stack">
            <button className="btn main" disabled={!name.trim()}>Begin from {now.name}</button>
            <button type="button" className="btn" disabled={!name.trim()} onClick={() => create(true)}>Begin empty</button>
          </div>
        </form>
        <button type="button" className="quiet" onClick={onClose}>Cancel</button>
      </Dialog>
    );
  }
  return (
    <Dialog title="Which day do you follow?" onClose={onClose}>
      <ul className="picklist plans">
        {plans.map((x) => (
          <li key={x.id}><button type="button" aria-pressed={x.id === now.id} onClick={() => pick(x)}><b>{x.name}</b>{x.lock && <Icon name="lock" />}{x.id === now.id && <small>In use<Icon name="check" /></small>}</button></li>
        ))}
      </ul>
      {make && <button type="button" className="btn" onClick={() => setNaming(true)}><Icon name="plus" />New plan</button>}
      <div className="links"><button type="button" onClick={onClose}>Close</button></div>
    </Dialog>
  );
}

function Hours({ onClose }) {
  const { plan } = useSession();
  const rows = hoursOf(plan);
  const most = Math.max(...rows.map((x) => x.min));
  return (
    <Dialog title="Your 24 hours" onClose={onClose}>
      <ul className="hours">
        {rows.map((x) => (
          <li key={x.id} className={x.id}>
            <span>{x.name}</span><b>{lasting(x.min)}</b>
            <i style={{ '--w': x.min / most }} />
          </li>
        ))}
      </ul>
      <button type="button" className="quiet" onClick={onClose}>Close</button>
    </Dialog>
  );
}

export function DayMenu({ onClose }) {
  const { plan } = useSession();
  const [view, setView] = useState('');
  const now = usingOf(plan);
  const [name, setName] = useState(now.name);
  if (view === 'hours') return <Hours onClose={onClose} />;
  const act = (fn, text) => {
    onClose();
    changeDayPlan(fn, text, true);
  };
  if (view === 'name') {
    return (
      <Dialog title="Rename this plan" onClose={onClose}>
        <form onSubmit={(e) => { e.preventDefault(); act((p) => renamePlan(p, name.trim())); }}>
          <label className="field"><span>Its name</span><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} autoFocus /></label>
          <div className="actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn main" disabled={!name.trim()}>Save</button></div>
        </form>
      </Dialog>
    );
  }
  return (
    <Dialog title={now.name} onClose={onClose}>
      <div className="stack">
        <button type="button" className="btn" onClick={() => setView('hours')}>Your 24 hours</button>
        {changedSince(plan) && !now.lock && <button type="button" className="btn" onClick={() => act(goBack, `Back to how it was on ${dayName(now.saved.on)}`)}>Go back to {dayName(now.saved.on)}</button>}
        {(!now.saved || changedSince(plan)) && <button type="button" className="btn" onClick={() => act((p) => saveVersion(p, dateKey(new Date())), 'Saved. You can always come back to this version.')}>{now.saved ? 'Save this version in its place' : 'Save this version'}</button>}
        <button type="button" className="btn" onClick={() => act((p) => lockPlan(p, !now.lock), now.lock ? 'Unlocked. You can shape it again.' : 'Locked. It stays as it is until you unlock it.')}>{now.lock ? 'Unlock it' : 'Lock it as it is'}</button>
        <button type="button" className="btn" onClick={() => setView('name')}>Rename</button>
      </div>
      <div className="links">
        <button type="button" onClick={onClose}>Close</button>
        {plansIn(plan).length > 1 && !now.lock && <button type="button" className="quiet red" onClick={() => act((p) => dropPlan(p, now.id), `${now.name} is deleted`)}>Delete this plan</button>}
      </div>
    </Dialog>
  );
}
