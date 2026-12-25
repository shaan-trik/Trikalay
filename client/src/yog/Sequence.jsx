import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { GRADES, IDEAL, KINDS, ratioText } from '../../../shared/breath.js';
import { lasting } from '../../../shared/day.js';
import { Dialog } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { useLibrary } from '../lib/library.js';
import { changePlan, useSession } from '../lib/session.js';
import { Back, Stepper, Waiting, toast } from '../ui/bits.jsx';
import { saveSequence, seqLength, stepOf } from './sequences.js';

function Bar({ ratio, label }) {
  const names = ['In', 'Hold', 'Out'];
  return (
    <div className="ratio">
      <span>{label}</span>
      <div aria-hidden="true">{ratio.map((n, i) => n > 0 && <i key={i} className={`r${i}`} style={{ flexGrow: n }}>{names[i]}</i>)}</div>
      <b>{ratioText(ratio)}</b>
    </div>
  );
}
function Breath({ breath, onChange }) {
  const set = (p) => onChange({ ...breath, ...p });
  const r = (i) => (v) => set({ ratio: breath.ratio.with(i, v) });
  return (
    <div className="breath-edit">
      <Bar ratio={breath.ratio} label="Yours" />
      <Bar ratio={IDEAL} label="Ideal" />
      <p className="mut">Let the ratio grow slowly, and lengthen the hold only with your teacher. A soft breath matters more than a long one.</p>
      <div className="steppers">
        <Stepper label="Breathe in" value={breath.ratio[0]} min={1} max={60} onChange={r(0)} />
        <Stepper label="Hold" value={breath.ratio[1]} min={0} max={120} onChange={r(1)} />
        <Stepper label="Breathe out" value={breath.ratio[2]} min={1} max={90} onChange={r(2)} />
        <Stepper label="Rounds" value={breath.rounds} min={1} max={120} onChange={(rounds) => set({ rounds })} />
        <Stepper label="One matra" unit="s" value={breath.matra} min={0.5} max={2} step={0.1} onChange={(matra) => set({ matra })} />
        <Stepper label="Sets" value={breath.sets} min={1} max={10} onChange={(sets) => set({ sets })} />
        {breath.sets > 1 && <Stepper label="Rest between sets" unit="s" value={breath.rest} min={0} max={600} step={15} onChange={(rest) => set({ rest })} />}
      </div>
      <label className="check"><input type="checkbox" checked={breath.alternate} onChange={(e) => set({ alternate: e.target.checked })} /><span>Alternate the nostrils</span></label>
      <details>
        <summary>The three grades in the Gheranda Samhita</summary>
        <ul className="grades">{GRADES.map((g) => <li key={g.id}><b>{g.sa}</b><span>{g.ratio.join('-')}</span></li>)}</ul>
        <p className="mut">These are for seasoned practice under a teacher. They are here as a map, not a target.</p>
      </details>
    </div>
  );
}

function AddStep({ onAdd, onClose }) {
  const { data } = useLibrary();
  const [name, setName] = useState('');
  const [kind, setKind] = useState('dhyan');
  const items = (data?.items || []).filter((x) => x.area === 'yog');
  return (
    <Dialog title="Add a practice" onClose={onClose}>
      {items.length > 0 && <><h3>From the library</h3><ul className="picklist">{items.map((x) => <li key={x.id}><button onClick={() => onAdd(stepOf(x))}><b>{x.title}</b><small>{x.minutes} min</small></button></li>)}</ul></>}
      <h3>Your own</h3>
      <form onSubmit={(e) => { e.preventDefault(); onAdd({ name: name.trim(), kind, ...(kind === 'pranayam' ? { breath: { ratio: [4, 4, 8], rounds: 12, matra: 1, alternate: true, sets: 1, rest: 30 } } : { sec: 600 }) }); }}>
        <div className="choice wrap" role="group" aria-label="Kind">{KINDS.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.name}</button>)}</div>
        <label className="field"><span>Its name</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required /></label>
        <div className="actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn main" disabled={!name.trim()}>Add</button></div>
      </form>
    </Dialog>
  );
}

export default function Sequence({ id }) {
  const s = useSession();
  const { plan } = s;
  const go = useNavigate();
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  if (s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem)) return <Waiting />;
  const seq = plan.sequences.find((x) => x.id === id);
  if (!seq) return <Navigate to="/yog/customise" replace />;
  const save = (p) => saveSequence({ ...seq, ...p });
  const setStep = (i, st) => save({ steps: seq.steps.with(i, st) });
  const swap = (i, j) => {
    save({ steps: seq.steps.with(i, seq.steps[j]).with(j, seq.steps[i]) });
    setOpen(null);
  };
  const drop = (i) => {
    const before = seq;
    save({ steps: seq.steps.toSpliced(i, 1) });
    setOpen(null);
    toast(`${seq.steps[i].name} removed`, () => saveSequence(before));
  };
  const remove = () => {
    const kept = { sequences: plan.sequences, yog: plan.yog };
    changePlan((p) => ({ ...p, sequences: p.sequences.filter((x) => x.id !== id), yog: p.yog.filter((x) => x.seq !== id) }));
    toast(`${seq.name} deleted`, () => changePlan((p) => ({ ...p, ...kept })));
    go('/yog/customise');
  };
  return (
    <div className="desk">
      <Back to="/yog/customise">Your day</Back>
      <input className="title-input" value={seq.name} maxLength={60} onChange={(e) => save({ name: e.target.value })} aria-label="Name of the sequence" />
      <p className="mut">{seq.steps.length ? `${lasting(seqLength(seq, plan.settle))} in all, with ${plan.settle} seconds to settle before each practice` : 'Add the first practice.'}</p>
      <ol className="steps">
        {seq.steps.map((st, i) => (
          <li key={i} className={open === i ? 'open' : ''}>
            <div>
              <button className="slot" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>
                <time>{i + 1}</time>
                <span><b>{st.name}</b><small>{lasting(seqLength({ steps: [st] }, 0))}{st.breath ? `, ${ratioText(st.breath.ratio)}, ${st.breath.rounds * st.breath.sets} rounds` : ''}</small></span>
              </button>
              {i > 0 && <button className="icon-btn" onClick={() => swap(i, i - 1)} aria-label={`Move ${st.name} up`}><Icon name="up" /></button>}
              {i < seq.steps.length - 1 && <button className="icon-btn" onClick={() => swap(i, i + 1)} aria-label={`Move ${st.name} down`}><Icon name="down" /></button>}
              <button className="icon-btn" onClick={() => drop(i)} aria-label={`Remove ${st.name}`}><Icon name="close" /></button>
            </div>
            {open === i && (st.breath
              ? <Breath breath={st.breath} onChange={(breath) => setStep(i, { ...st, breath })} />
              : st.item ? <p className="mut">Guided by its own audio, so its length is fixed.</p>
                : <Stepper label="Minutes" value={Math.round(st.sec / 60)} min={1} max={240} onChange={(m) => setStep(i, { ...st, sec: m * 60 })} />)}
          </li>
        ))}
      </ol>
      <div className="act">
        <button className="btn" onClick={() => setAdding(true)}><Icon name="plus" />Add a practice</button>
        {seq.steps.length > 0 && <Link className="btn main" to={`/sit/seq-${seq.id}`}>Sit now</Link>}
      </div>
      <button className="quiet red" onClick={remove}>Delete this sequence</button>
      {adding && <AddStep onClose={() => setAdding(false)} onAdd={(st) => { save({ steps: [...seq.steps, st] }); setAdding(false); }} />}
    </div>
  );
}
