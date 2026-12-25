import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { BLOCKS, blockSec, long, practiceSec, practicesIn } from '../../../shared/breath.js';
import { PRAHARS, basePlan, clock, lasting } from '../../../shared/day.js';
import { plansIn, usingOf } from '../../../shared/plans.js';
import { Dialog } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { useLibrary } from '../lib/library.js';
import { changePlan, useSession } from '../lib/session.js';
import Sortable, { moved } from '../ui/Sortable.jsx';
import { Back, Waiting, toast } from '../ui/bits.jsx';
import { PraharDialog } from './Browse.jsx';
import { GroupPanel, PartPanel } from './Part.jsx';
import { aboutPart, addToDay, blockName, blockWith, copySequence, dayOpen, editSequence, lockSequence, newPart, saveSequence, seqLength, stepOf } from './sequences.js';

export function AddPart({ title, onAdd, onClose }) {
  const { data } = useLibrary();
  const items = (data?.items || []).filter((x) => x.area === 'yog');
  return (
    <Dialog title={title} onClose={onClose}>
      <ul className="kinds">
        {BLOCKS.map((k) => <li key={k.id}><button type="button" onClick={() => onAdd(newPart(k.id))}><Icon name={k.id} /><span><b>{k.name}</b><small>{k.about}</small></span></button></li>)}
      </ul>
      {items.length > 0 && (
        <details>
          <summary>Take one from the library</summary>
          <ul className="picklist">{items.map((x) => <li key={x.id}><button type="button" onClick={() => onAdd(stepOf(x))}><b>{x.title}</b><small>{x.minutes} min</small></button></li>)}</ul>
        </details>
      )}
      <button type="button" className="quiet" onClick={onClose}>Cancel</button>
    </Dialog>
  );
}

// More room on the thread for a longer part, so its shape can be felt before it is read.
const room = (sec) => ({ minHeight: 64 + Math.min(72, Math.round(sec / 40)) });

export default function Practice({ id }) {
  const s = useSession();
  const { plan } = s;
  const go = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(false);
  const [menu, setMenu] = useState(false);
  const [pick, setPick] = useState(false);
  const [fresh, setFresh] = useState(null);
  if (s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem)) return <Waiting />;
  const seq = plan.sequences.find((x) => x.id === id);
  if (!seq) return <Navigate to="/yog/customise" replace />;

  const { lock } = seq;
  const parts = practicesIn(seq);
  const openId = params.get('part');
  const show = (part, replace) => setParams({ part }, { state: { from: true }, replace: replace || !!openId, preventScrollReset: true });
  const close = () => (state?.from ? go(-1) : setParams({}, { replace: true }));
  const group = seq.blocks.find((b) => b.id === openId && b.steps.length > 1);
  const home = seq.blocks.find((b) => b.steps.some((x) => x.id === openId));
  const part = home?.steps.find((x) => x.id === openId);

  const edit = (fn) => editSequence(id, fn);
  const editBlock = (bid, fn) => edit((q) => ({ ...q, blocks: q.blocks.map((b) => (b.id === bid ? fn(b) : b)) }));
  const setBlock = (bid) => (p) => editBlock(bid, (b) => ({ ...b, ...p }));
  // While a practice has one part and still carries its name, the two names change together.
  const setPart = (bid, sid) => (p) => edit((q) => {
    const all = practicesIn(q);
    const follows = p.name != null && all.length === 1 && all[0].name === q.name;
    return { ...q, ...(follows && { name: p.name }), blocks: q.blocks.map((b) => (b.id === bid ? { ...b, steps: b.steps.map((x) => (x.id === sid ? { ...x, ...p } : x)) } : b)) };
  });
  const add = (st) => {
    const block = blockWith(st);
    edit((q) => ({ ...q, blocks: [...q.blocks, block], ...(!q.blocks.length && q.name === 'My practice' && { name: st.name }) }));
    setAdding(false);
    setFresh(st.id);
    show(st.id);
  };
  const another = (b, after) => {
    const st = newPart(b.kind);
    editBlock(b.id, (x) => ({ ...x, steps: x.steps.toSpliced(after == null ? x.steps.length : x.steps.findIndex((y) => y.id === after) + 1, 0, st) }));
    setFresh(st.id);
    show(st.id, true);
  };
  const takeOut = (name, fn) => {
    const before = seq;
    edit((q) => ({ ...q, blocks: fn(q.blocks).filter((b) => b.steps.length) }));
    close();
    toast(`${name} removed`, () => saveSequence(before));
  };
  const remove = () => {
    const holds = plansIn(plan).find((x) => x.lock && (x.id === usingOf(plan).id ? plan : x.day).yog.some((y) => y.seq === id));
    if (holds) {
      setMenu(false);
      return toast(`${holds.name} is locked, and this practice is in it`);
    }
    const { sequences, yog, starts, sleep, plans, using } = plan;
    const kept = { sequences, yog, starts, sleep, plans, using };
    changePlan((p) => ({ ...p, sequences: p.sequences.filter((x) => x.id !== id), yog: p.yog.filter((x) => x.seq !== id) }));
    toast(`${seq.name} deleted`, () => changePlan((p) => ({ ...p, ...kept })));
    return go('/yog/customise');
  };
  const places = basePlan(plan.yog, plan.starts).filter((x) => x.seq === id).map((x) => `${PRAHARS[x.prahar].name}, ${clock(x.start)}`);
  const bead = (st, b) => (
    <button type="button" className="bead" aria-current={openId === st.id || undefined} onClick={() => { setFresh(null); show(st.id); }} style={room(practiceSec(st))}>
      <i><Icon name={b.kind} /></i>
      <span><b>{st.name || 'Unnamed'}</b><small>{aboutPart(st)}</small></span>
      <time>{long(practiceSec(st))}</time>
    </button>
  );

  return (
    <div className={`desk maker${part || group ? ' opened' : ''}`}>
      <div className="thread">
        <Back to="/yog/customise">Your day</Back>
        <div className="maker-head">
          <input className="title-input" value={seq.name} maxLength={60} disabled={lock} onChange={(e) => edit((q) => ({ ...q, name: e.target.value }))} aria-label="Name of this practice" />
          <button type="button" className="icon-btn" onClick={() => setMenu(true)} aria-label="More for this practice"><Icon name="more" /></button>
        </div>
        <p className="sub">
          {lock && <><Icon name="lock" />Locked. </>}
          {parts.length ? lasting(seqLength(seq, plan.settle)) : 'What do you begin with?'}
          {places.length > 0 && `, in ${places.join(' and ')}`}
        </p>
        <Sortable
          className="beads" locked={lock} items={seq.blocks.map((b) => ({ ...b, label: b.steps.length > 1 ? blockName(b) : b.steps[0].name }))}
          onMove={(from, to) => edit((q) => ({ ...q, blocks: moved(q.blocks, from, to) }))}
        >
          {(b, _, grip) => (b.steps.length === 1 ? <div className="line">{bead(b.steps[0], b)}{grip}</div> : (
            <div className="bunch">
              <div className="line">
                <button type="button" className="bead" aria-current={openId === b.id || undefined} onClick={() => show(b.id)}>
                  <i><Icon name={b.kind} /></i>
                  <span><b>{blockName(b)}</b><small>{b.steps.length} parts together</small></span>
                  <time>{long(blockSec({ ...b, ready: 0 }, plan.settle))}</time>
                </button>
                {grip}
              </div>
              <Sortable className="beads" locked={lock} items={b.steps.map((x) => ({ ...x, label: x.name }))} onMove={(from, to) => editBlock(b.id, (x) => ({ ...x, steps: moved(x.steps, from, to) }))}>
                {(st, __, g) => <div className="line">{bead(st, b)}{g}</div>}
              </Sortable>
            </div>
          ))}
        </Sortable>
        {!parts.length ? (
          <ul className="kinds first">
            {BLOCKS.map((k) => <li key={k.id}><button type="button" onClick={() => add(newPart(k.id))}><Icon name={k.id} /><span><b>{k.name}</b><small>{k.about}</small></span></button></li>)}
          </ul>
        ) : (
          <>
            {!lock && <button type="button" className="btn add" onClick={() => setAdding(true)}><Icon name="plus" />Add another part</button>}
            <div className="act">
              {places.length ? <Link className="btn main" to={`/sit/seq-${id}`}><Icon name="play" />Sit now</Link> : <button type="button" className="btn main" onClick={() => dayOpen() && setPick(true)}>Add to my day</button>}
              <Link className="btn" to={`/sit/try-${id}`}>Try it</Link>
            </div>
          </>
        )}
      </div>
      {part && (
        <PartPanel
          key={part.id} st={part} block={home} settle={plan.settle} locked={lock} fresh={fresh === part.id}
          set={setPart(home.id, part.id)} setBlock={setBlock(home.id)} onClose={close} onAnother={() => another(home, part.id)}
          onRemove={() => takeOut(part.name, (bs) => bs.map((b) => ({ ...b, steps: b.steps.filter((x) => x.id !== part.id) })))}
        />
      )}
      {group && (
        <GroupPanel
          key={group.id} block={group} settle={plan.settle} locked={lock} setBlock={setBlock(group.id)} onClose={close}
          onAnother={() => another(group)} onRemove={() => takeOut(blockName(group), (bs) => bs.filter((b) => b.id !== group.id))}
        />
      )}
      {adding && <AddPart title="What comes next?" onAdd={add} onClose={() => setAdding(false)} />}
      {pick && <PraharDialog title="In which part of your day?" onClose={() => setPick(false)} onPick={(prahar) => { addToDay({ name: seq.name, seq: id, prahar, dur: seqLength(seq, plan.settle) }); setPick(false); toast(`${seq.name} is in your ${PRAHARS[prahar].name}`); }} />}
      {menu && (
        <Dialog title={seq.name} onClose={() => setMenu(false)}>
          <div className="stack">
            {parts.length > 0 && <Link className="btn" to={`/sit/seq-${id}`}>Sit now</Link>}
            {parts.length > 0 && <button type="button" className="btn" onClick={() => { setMenu(false); if (dayOpen()) setPick(true); }}>{places.length ? 'Add it to another time' : 'Add to my day'}</button>}
            <button type="button" className="btn" onClick={() => { const c = copySequence(seq); setMenu(false); go(`/yog/customise/${c.id}`); toast('This is your copy'); }}>Make a copy</button>
            <button type="button" className="btn" onClick={() => { lockSequence(id, !lock); setMenu(false); toast(lock ? 'Unlocked. You can change it again.' : 'Locked. It stays as it is until you unlock it.'); }}>{lock ? 'Unlock it' : 'Lock it as it is'}</button>
          </div>
          <div className="links">
            <button type="button" onClick={() => setMenu(false)}>Close</button>
            {!lock && <button type="button" className="quiet red" onClick={remove}>Delete this practice</button>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
