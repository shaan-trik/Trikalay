import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { long, practicesIn } from '../../../shared/breath.js';
import { PRAHARS, basePlan, clock, lasting, onDay } from '../../../shared/day.js';
import { asks, followOf } from '../../../shared/only.js';
import { mayDrop, usingOf } from '../../../shared/plans.js';
import { TYPES, moveTo, sleepOf, troubles, typeOf } from '../../../shared/shape.js';
import { Dialog } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { useLibrary } from '../lib/library.js';
import { newId } from '../lib/marks.js';
import { changePlan, useSession, whenIn } from '../lib/session.js';
import { useDrag } from '../ui/Sortable.jsx';
import { Waiting, toast } from '../ui/bits.jsx';
import { Length } from '../ui/numbers.jsx';
import { ItemPanel, PraharPanel, SleepPanel } from './Item.jsx';
import { AskWay, OnlyCustomise, Ways } from './Only.jsx';
import PraharHead, { Times } from './PraharHead.jsx';
import { DayMenu, PlansDialog } from './Plans.jsx';
import { addToDay, changeDayPlan as change, deleteSequences, madeFrom, newSequence, saveSequence, seqLength, stepOf, faceOf } from './sequences.js';

const aboutPractice = (q, settle) => {
  const n = practicesIn(q).length;
  if (!n) return 'Not begun yet';
  return `${lasting(seqLength(q, settle))}${n > 1 ? `, ${n} parts` : ''}${q.lock ? ', locked' : ''}`;
};

function AddDialog({ prahar, only, onAdded, onNew, onClose }) {
  const { plan } = useSession();
  const { data } = useLibrary();
  const put = (seq) => onAdded({ name: seq.name, seq: seq.id, prahar, dur: seqLength(seq, plan.settle) });
  const ready = plan.sequences.filter((s) => practicesIn(s).length);
  const library = (data?.items || []).filter((x) => x.area === 'yog' && x.type === 'practice' && !madeFrom(plan, x.id));
  return (
    <Dialog title={`Add to ${PRAHARS[prahar].name}`} onClose={onClose}>
      <h3>A practice</h3>
      <ul className="picklist">
        {ready.map((s) => <li key={s.id}><button type="button" onClick={() => put(s)}><b>{s.name}</b><small>{lasting(seqLength(s, plan.settle))}</small></button></li>)}
        <li><button type="button" onClick={onNew}><b>Make a new one</b><Icon name="plus" /></button></li>
      </ul>
      {library.length > 0 && (
        <details>
          <summary>Take one from the library</summary>
          <ul className="picklist">{library.map((x) => <li key={x.id}><button type="button" onClick={() => { const seq = newSequence(x.title, [stepOf(x)]); saveSequence(seq); put(seq); }}><b>{x.title}</b><small>{x.minutes} min</small></button></li>)}</ul>
        </details>
      )}
      {!only && <h3>The rest of your day</h3>}
      {!only && <ul className="kinds small">
        {TYPES.map((t) => <li key={t.id}><button type="button" onClick={() => onAdded({ name: t.first, type: t.id, prahar, dur: t.dur })}><Icon name={t.id} /><span><b>{t.name}</b><small>{t.about}</small></span></button></li>)}
      </ul>}
      <button type="button" className="quiet" onClick={onClose}>Cancel</button>
    </Dialog>
  );
}

function Trouble({ t, onFix, locked }) {
  return (
    <p className="trouble">
      <span>{t.text}</span>
      {t.fix && !locked && <button type="button" onClick={() => onFix(t)}>{t.fix.label}</button>}
    </p>
  );
}

// Every practice they have made, wherever it is used.
function Yours({ onMake }) {
  const { plan } = useSession();
  const [ticked, setTicked] = useState(null); // the chosen ones, while some are being chosen
  const all = plan.sequences.map((q) => q.id);
  const on = (ticked || []).filter((id) => all.includes(id));
  const tick = (id) => setTicked(on.includes(id) ? on.filter((x) => x !== id) : [...on, id]);
  const remove = () => {
    const { go, stays } = mayDrop(plan, on);
    const kept = stays.length === 1 ? `${plan.sequences.find((q) => q.id === stays[0].id).name} is locked and stays` : `${stays.length} are locked and stay`;
    if (!go.length) return toast(kept);
    const gone = go.length === 1 ? `${plan.sequences.find((q) => q.id === go[0]).name} deleted` : `${go.length} practices deleted`;
    setTicked(null);
    return deleteSequences(go, stays.length ? `${gone}. ${kept}` : gone);
  };
  if (ticked) {
    return (
      <section className="yours">
        <div className="row-head"><h2>Your practices</h2><button type="button" className="text" onClick={() => setTicked(on.length === all.length ? [] : all)}>{on.length === all.length ? 'Choose none' : 'Choose all'}</button></div>
        <ul className="picklist ticks">
          {plan.sequences.map((q) => <li key={q.id}><button type="button" aria-pressed={on.includes(q.id)} onClick={() => tick(q.id)}><i className="tickmark"><Icon name="check" /></i><b>{q.name}</b><small>{aboutPractice(q, plan.settle)}</small></button></li>)}
        </ul>
        <div className="tickbar">
          <b role="status">{on.length ? `${on.length} chosen` : 'None chosen yet'}</b>
          <div>
            <button type="button" className="btn" onClick={() => setTicked(null)}>Cancel</button>
            <button type="button" className="btn main" disabled={!on.length} onClick={remove}>{on.length ? `Delete ${on.length}` : 'Delete'}</button>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section className="yours">
      <div className="row-head"><h2>Your practices</h2>{all.length > 1 && <button type="button" className="text" onClick={() => whenIn(() => setTicked([]), 'Sign in to change your practices')}>Select</button>}</div>
      <ul className="picklist">
        {plan.sequences.map((q) => <li key={q.id}><Link to={`/yog/customise/${q.id}`}><b>{q.name}</b><small>{aboutPractice(q, plan.settle)}</small></Link></li>)}
      </ul>
      <button type="button" className="btn add" onClick={() => whenIn(onMake, 'Sign in to make a practice')}><Icon name="plus" />New practice</button>
      {plan.sequences.length > 0 && (
        <details className="fine">
          <summary>Quiet before each part, {plan.settle ? long(plan.settle) : 'none'}</summary>
          <div>
            <p className="mut">A few seconds to put the last part down and arrive in the next. Any practice can have its own.</p>
            <Length label="It lasts" sec={plan.settle} min={0} max={600} onChange={(settle) => changePlan((p) => ({ ...p, settle, yog: p.yog.map((x) => { const q = x.seq && p.sequences.find((y) => y.id === x.seq); return q ? { ...x, dur: seqLength(q, settle) } : x; }) }))} />
          </div>
        </details>
      )}
    </section>
  );
}

function DayCustomise() {
  const s = useSession();
  const { plan } = s;
  const go = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(null);
  const [menu, setMenu] = useState(''); // plans | day | ways
  const [fresh, setFresh] = useState(null);
  const list = useRef(null);
  const now = usingOf(plan);
  const { lock } = now;
  const sleep = sleepOf(plan);
  const line = basePlan(plan.yog, plan.starts);
  const inPrahar = (i) => line.filter((x) => x.prahar === i);
  // The parts of the day that are open: one at a time, and one more while something is dragged into it.
  const [unfolded, setOpen] = useState(null);
  const linked = () => {
    const id = params.get('open');
    const i = id === 'sleep' ? 2 : /^prahar-[0-2]$/.test(id || '') ? Number(id.slice(-1)) : line.find((x) => x.id === id)?.prahar;
    return i == null ? [] : [i];
  };
  const open = unfolded ?? linked();
  const rows = PRAHARS.flatMap((p, i) => [{ id: `prahar-${i}`, head: i }, ...(open.includes(i) ? [...inPrahar(i), ...(i === 2 && sleep ? [sleep] : [])] : [])]);
  const onDrop = (from, to) => {
    const x = rows[from];
    const above = rows.toSpliced(from, 1).slice(0, to);
    const { head: prahar } = above.findLast((r) => r.head != null);
    // Dropped on a closed part of the day, it goes to its end.
    const index = open.includes(prahar) ? above.filter((r) => r.head == null && r.id !== 'sleep' && r.prahar === prahar).length : inPrahar(prahar).filter((y) => y.id !== x.id).length;
    setOpen([prahar]);
    const yog = moveTo(plan.yog, plan.starts, x.id, prahar, index);
    change((p) => ({ ...p, yog }), `${x.name} is now at ${clock(basePlan(yog, plan.starts).find((y) => y.id === x.id).start)}`);
  };
  const { drag, press, slide, click } = useDrag({ list, first: 1, onDrop });
  // Resting on a closed part of the day opens it.
  const over = drag ? rows.toSpliced(drag.i, 1)[drag.to - 1]?.head : null;
  const waits = over != null && !open.includes(over) ? over : null;
  useEffect(() => {
    if (waits == null) return undefined;
    const t = setTimeout(() => setOpen([...open, waits]), 550);
    return () => clearTimeout(t);
  }, [waits]);
  const openId = params.get('open');
  const show = (id, isNew) => {
    setFresh(isNew ? id : null);
    setParams({ open: id }, { state: { from: true }, replace: !!openId, preventScrollReset: true });
  };
  const close = () => {
    setOpen(opened ? [opened.prahar] : open);
    if (state?.from) go(-1);
    else setParams({}, { replace: true });
  };
  const wrong = troubles(plan);
  const fix = (t) => change(t.fix.change, 'Done. Your day fits again.');
  const opened = line.find((x) => x.id === openId);
  const praharOpen = /^prahar-[0-2]$/.test(openId || '') ? Number(openId.slice(-1)) : null;
  const panel = opened || praharOpen != null || (openId === 'sleep' && sleep);

  const add = (entry) => {
    const id = newId();
    addToDay({ id, ...entry });
    setAdding(null);
    setOpen([entry.prahar]);
    if (entry.seq) toast(`${entry.name} is in your ${PRAHARS[entry.prahar].name}`);
    else show(id, true);
  };
  const make = (prahar) => {
    const seq = newSequence('My practice', []);
    saveSequence(seq);
    if (prahar != null) addToDay({ name: seq.name, seq: seq.id, prahar, dur: 1 });
    go(`/yog/customise/${seq.id}`);
  };
  const face = (x) => (x.seq ? faceOf(plan.sequences.find((q) => q.id === x.seq)) : typeOf(x));

  // Free time right before each thing.
  const free = {};
  let end = -Infinity;
  for (const x of [...line, ...(sleep ? [sleep] : [])]) {
    free[x.id] = x.start - Math.max(end, x.id === 'sleep' ? -Infinity : onDay(plan.starts[x.prahar], plan.starts));
    end = Math.max(end, x.end);
  }
  const row = (r, i) => {
    if (r.head != null) {
      const p = PRAHARS[r.head];
      const items = inPrahar(r.head);
      const amiss = wrong.filter((t) => items.some((x) => x.id === t.id) || (r.head === 2 && t.id === 'sleep')).length;
      return (
        <PraharHead
          key={r.id} i={r.head} from={onDay(plan.starts[r.head], plan.starts)} to={onDay(plan.starts[(r.head + 1) % 3], plan.starts)} items={items}
          open={open.includes(r.head)} onToggle={() => setOpen(open.includes(r.head) ? [] : [r.head])} style={slide(i)} className={waits === r.head ? 'into' : ''}
          status={!open.includes(r.head) && amiss > 0 && <span className="warn">{amiss === 1 ? '1 doesn’t fit' : `${amiss} don’t fit`}</span>}
          more={r.head === 2 && sleep && `sleep at ${clock(sleep.start)}`}
          below={<button type="button" className="text prahar-set" onClick={() => whenIn(() => show(r.id), 'Sign in to set your day')}>{lock ? 'See its time' : 'Change when it begins'}</button>}
        >
          {!lock && <button type="button" className="icon-btn" aria-label={`Add to ${p.name}`} onClick={() => whenIn(() => setAdding(r.head), 'Sign in to build your day')}><Icon name="plus" /></button>}
        </PraharHead>
      );
    }
    const isSleep = r.id === 'sleep';
    return (
      <li key={r.id} style={slide(i)} className={drag?.i === i ? 'held' : ''}>
        {free[r.id] > 0 && Number.isFinite(free[r.id]) && <p className="free">{lasting(free[r.id])} free</p>}
        <button
          type="button" className={`bead at${r.seq ? '' : ' still'}`} aria-current={openId === r.id || undefined}
          onClick={(e) => { click(e); if (!e.defaultPrevented) show(r.id); }} onContextMenu={(e) => e.preventDefault()}
          onPointerDown={isSleep || r.pin || lock ? undefined : (e) => press(e, i)}
        >
          <Times x={r} />
          <i><Icon name={isSleep ? 'moon' : face(r)} /></i>
          <span><b>{r.name}</b><small>{lasting(r.dur)}{r.pin && ', always at this time'}</small></span>
          {r.pin && <Icon name="pin" />}
        </button>
        {wrong.filter((t) => t.id === r.id).map((t) => <Trouble key={t.text} t={t} onFix={fix} locked={lock} />)}
      </li>
    );
  };
  const sits = line.filter((x) => x.seq);

  return (
    <div className={`desk maker${panel ? ' opened' : ''}`}>
      <div className="thread">
        <div className="maker-head">
          <h1><button type="button" className="plan-name" onClick={() => whenIn(() => setMenu('plans'), 'Sign in to set your day')}>{now.name}<Icon name="down" /></button></h1>
          <button type="button" className="icon-btn" aria-label={`More for ${now.name}`} onClick={() => whenIn(() => setMenu('day'), 'Sign in to set your day')}><Icon name="more" /></button>
        </div>
        <p className="sub">
          {lock && <><Icon name="lock" />Locked. </>}
          {!line.length ? 'Three parts, set by you. Begin with one practice.' : sits.length ? `${sits.length === 1 ? '1 practice' : `${sits.length} practices`}, ${lasting(sits.reduce((a, x) => a + x.dur, 0))} of sadhana.` : 'Now give your sadhana a place in it.'}
        </p>
        <ol className={`beads daythread${drag ? ' sorting' : ''}`} ref={list}>{rows.map(row)}</ol>
        {!sleep && !lock && <button type="button" className="bead at still ghost" onClick={() => whenIn(() => { changePlan((p) => ({ ...p, sleep: { dur: 480 } })); setOpen([2]); show('sleep'); }, 'Sign in to set your day')}><time /><i><Icon name="moon" /></i><span><b>Add your sleep</b></span></button>}
        {line.length > 1 && open.length > 0 && !lock && <p className="mut hint">Hold and drag anything to move it.</p>}

        <div className="page-foot"><button type="button" className="text" onClick={() => whenIn(() => setMenu('ways'), 'Sign in to choose it')}>Follow only my sadhana</button></div>
        <Yours onMake={() => make()} />
      </div>
      {opened && <ItemPanel key={opened.id} x={opened} line={line} fresh={fresh === opened.id} trouble={wrong.filter((t) => t.id === opened.id).map((t) => <Trouble key={t.text} t={t} onFix={fix} locked={lock} />)} change={change} onClose={close} />}
      {praharOpen != null && <PraharPanel key={openId} i={praharOpen} change={change} onAdd={() => setAdding(praharOpen)} onClose={close} />}
      {openId === 'sleep' && sleep && <SleepPanel sleep={sleep} trouble={wrong.filter((t) => t.id === 'sleep').map((t) => <Trouble key={t.text} t={t} onFix={fix} locked={lock} />)} change={change} onClose={close} />}
      {menu === 'plans' && <PlansDialog onClose={() => setMenu('')} />}
      {menu === 'ways' && <Ways onClose={() => setMenu('')} />}
      {menu === 'day' && <DayMenu onClose={() => setMenu('')} />}
      {adding != null && <AddDialog prahar={adding} onAdded={add} onNew={() => make(adding)} onClose={() => setAdding(null)} />}
    </div>
  );
}

function SadhanaCustomise() {
  const go = useNavigate();
  const [adding, setAdding] = useState(null);
  const make = (prahar) => {
    const seq = newSequence('My practice', []);
    saveSequence(seq);
    if (prahar != null) addToDay({ seq: seq.id, prahar });
    go(`/yog/customise/${seq.id}`);
  };
  const add = (entry) => {
    addToDay(entry);
    setAdding(null);
    toast(`${entry.name} is in your ${PRAHARS[entry.prahar].name}`);
  };
  return (
    <>
      <OnlyCustomise onAdd={setAdding}><Yours onMake={() => make()} /></OnlyCustomise>
      {adding != null && <AddDialog only prahar={adding} onAdded={add} onNew={() => make(adding)} onClose={() => setAdding(null)} />}
    </>
  );
}

// Someone new is asked first what to follow. Whoever looks around without signing in sees the whole day.
export default function YogCustomise() {
  const s = useSession();
  if (s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem)) return <Waiting />;
  if (s.auth === 'in' && asks(s.plan) && !s.plan.yog.length && !s.plan.sequences.length) return <AskWay />;
  return followOf(s.plan) === 'sadhana' ? <SadhanaCustomise /> : <DayCustomise />;
}
