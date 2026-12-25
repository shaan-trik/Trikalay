import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { PRAHARS, basePlan, clashes, clock, isTime, lasting, praharsFit } from '../../../shared/day.js';
import { Dialog, Problem } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { useLibrary } from '../lib/library.js';
import { changePlan, useSession, whenIn } from '../lib/session.js';
import { Head, Stepper, Waiting, toast } from '../ui/bits.jsx';
import { addToDay, newSequence, saveSequence, seqLength, stepOf } from './sequences.js';

function AddDialog({ prahar, onClose }) {
  const { plan } = useSession();
  const { data } = useLibrary();
  const [name, setName] = useState('');
  const [dur, setDur] = useState(30);
  const put = (seq) => {
    addToDay({ name: seq.name, seq: seq.id, prahar, dur: seqLength(seq, plan.settle) });
    onClose();
  };
  const practices = (data?.items || []).filter((x) => x.area === 'yog' && !plan.sequences.some((s) => s.steps.length === 1 && s.steps[0].from === x.id));
  return (
    <Dialog title={`Add to ${PRAHARS[prahar].name}`} onClose={onClose}>
      {plan.sequences.length > 0 && (
        <>
          <h3>Yours</h3>
          <ul className="picklist">{plan.sequences.map((s) => <li key={s.id}><button onClick={() => put(s)}><b>{s.name}</b><small>{lasting(seqLength(s, plan.settle))}</small></button></li>)}</ul>
        </>
      )}
      {practices.length > 0 && (
        <>
          <h3>From the library</h3>
          <ul className="picklist">{practices.map((x) => <li key={x.id}><button onClick={() => { const seq = newSequence(x.title, [stepOf(x)]); saveSequence(seq); put(seq); }}><b>{x.title}</b><small>{x.minutes} min</small></button></li>)}</ul>
        </>
      )}
      <h3>Something else in your day</h3>
      <form onSubmit={(e) => { e.preventDefault(); addToDay({ name: name.trim(), prahar, dur }); onClose(); }}>
        <label className="field"><span>What is it?</span><input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Breakfast" required /></label>
        <Stepper label="Minutes" value={dur} min={5} max={600} step={5} onChange={setDur} />
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn main" disabled={!name.trim()}>Add</button>
        </div>
      </form>
    </Dialog>
  );
}

function EditDialog({ x, onClose }) {
  const [at, setAt] = useState(x.at || '');
  const [pin, setPin] = useState(!!x.pin);
  const [dur, setDur] = useState(x.dur);
  const [prahar, setPrahar] = useState(x.prahar);
  const save = (e) => {
    e.preventDefault();
    changePlan((p) => ({
      ...p,
      yog: p.yog.map((y) => {
        if (y.id !== x.id) return y;
        const { at: _a, pin: _p, ...rest } = y;
        return { ...rest, prahar, dur, ...(isTime(at) && { at }), ...(isTime(at) && pin && { pin: true }) };
      }),
    }));
    onClose();
  };
  return (
    <Dialog title={x.name} onClose={onClose}>
      <form onSubmit={save}>
        <div className="choice" role="group" aria-label="Part of the day">
          {PRAHARS.map((p, i) => <button key={p.id} type="button" aria-pressed={prahar === i} onClick={() => setPrahar(i)}>{p.name}</button>)}
        </div>
        <label className="field"><span>Starts at. Leave it empty to follow the one before.</span><input type="time" value={at} onChange={(e) => setAt(e.target.value)} /></label>
        {at && <label className="check"><input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} /><span>This time is fixed, like work or a class</span></label>}
        {!x.seq && <Stepper label="Minutes" value={dur} min={5} max={600} step={5} onChange={setDur} />}
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn main">Save</button>
        </div>
      </form>
    </Dialog>
  );
}

function Prahars() {
  const { plan } = useSession();
  const [starts, setStarts] = useState(plan.starts);
  const ok = praharsFit(starts);
  const change = (i, v) => {
    const next = starts.with(i, v);
    setStarts(next);
    if (praharsFit(next)) whenIn(() => changePlan((p) => ({ ...p, starts: next })), 'Sign in to keep your prahars');
  };
  return (
    <section>
      <h2>When your prahars begin</h2>
      <div className="starts">
        {PRAHARS.map((p, i) => (
          <label key={p.id}><span className="sa" lang="sa">{p.sa}</span><b>{p.name}</b><input type="time" value={starts[i]} onChange={(e) => change(i, e.target.value)} /></label>
        ))}
      </div>
      {!ok && <Problem>Pratah, Madhyan and Ratri have to follow one another. This will be saved once they do.</Problem>}
    </section>
  );
}

export default function YogCustomise() {
  const s = useSession();
  const { plan } = s;
  const go = useNavigate();
  const [add, setAdd] = useState(null);
  const [edit, setEdit] = useState(null);
  if (s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem)) return <Waiting />;
  const base = basePlan(plan.yog, plan.starts);
  const over = clashes(base);
  const remove = (x) => {
    const at = plan.yog.findIndex((y) => y.id === x.id);
    changePlan((p) => ({ ...p, yog: p.yog.filter((y) => y.id !== x.id) }));
    const { start: _s, end: _e, ...kept } = x;
    toast(`${x.name} is out of your day`, () => changePlan((p) => ({ ...p, yog: p.yog.toSpliced(at, 0, kept) })));
  };
  const step = (x, by) => changePlan((p) => {
    const list = [...p.yog];
    const same = list.filter((y) => y.prahar === x.prahar);
    const other = same[same.findIndex((y) => y.id === x.id) + by];
    if (!other) return p;
    const a = list.findIndex((y) => y.id === x.id);
    const b = list.indexOf(other);
    [list[a], list[b]] = [list[b], list[a]];
    return { ...p, yog: list };
  });
  const create = () => {
    const seq = newSequence('My sadhana', []);
    changePlan((p) => ({ ...p, sequences: [...p.sequences, seq] }));
    go(`/yog/customise/${seq.id}`);
  };
  return (
    <div className="desk wide">
      <Head title="Shape your day">Three parts, set by you. Begin with one practice.</Head>
      <div className="day edit">
        {PRAHARS.map((p, i) => {
          const items = base.filter((x) => x.prahar === i);
          return (
            <section key={p.id}>
              <header><span className="sa" lang="sa">{p.sa}</span><h2>{p.name}</h2></header>
              <ul>
                {items.map((x, n) => (
                  <li key={x.id} className={x.seq ? 'sadhana' : ''}>
                    <button className="slot" onClick={() => setEdit(x)}>
                      <time>{clock(x.start)}</time>
                      <span><b>{x.name}</b><small>{lasting(x.dur)}{x.pin ? ', fixed' : ''}</small>
                        {over.filter((o) => o.b.id === x.id).map((o) => <small key="o" className="warn">{o.a.name} runs {lasting(o.over)} into this</small>)}
                      </span>
                    </button>
                    {!x.at && n > 0 && !items[n - 1].at && <button className="icon-btn" onClick={() => step(x, -1)} aria-label={`Move ${x.name} up`}><Icon name="up" /></button>}
                    <button className="icon-btn" onClick={() => remove(x)} aria-label={`Remove ${x.name}`}><Icon name="close" /></button>
                  </li>
                ))}
              </ul>
              <button className="btn add" onClick={() => whenIn(() => setAdd(i), 'Sign in to build your day')}><Icon name="plus" />Add to {p.name}</button>
            </section>
          );
        })}
      </div>
      <section>
        <h2>Your sequences</h2>
        <p className="mut">Practices that follow one another in a single sitting, with your own ratio and lengths.</p>
        <ul className="picklist">
          {plan.sequences.map((q) => (
            <li key={q.id}><Link to={`/yog/customise/${q.id}`}><b>{q.name}</b><small>{q.steps.length ? `${lasting(seqLength(q, plan.settle))}, ${q.steps.length === 1 ? '1 practice' : `${q.steps.length} practices`}` : 'Empty'}</small></Link></li>
          ))}
        </ul>
        <button className="btn add" onClick={() => whenIn(create, 'Sign in to build a sequence')}><Icon name="plus" />New sequence</button>
      </section>
      <Prahars key={plan.starts.join()} />
      {add != null && <AddDialog prahar={add} onClose={() => setAdd(null)} />}
      {edit && <EditDialog x={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
