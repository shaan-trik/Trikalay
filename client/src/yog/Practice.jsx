import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { blockOf, blockSec, long, practiceSec, practicesIn } from '../../../shared/breath.js';
import { PRAHARS, basePlan, clock, lasting } from '../../../shared/day.js';
import { addInto, dropPart, groupAt, groupParts, homeOf, isGroup, kindOf, makeGroup, moveBlock, moveInto, removePart, rowsOf, takeOut, ungroup, unitsOf } from '../../../shared/groups.js';
import { followOf, onlyOf } from '../../../shared/only.js';
import { mayDrop } from '../../../shared/plans.js';
import { Dialog } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { setAdminMode, usePosted } from '../lib/admin.js';
import { newId } from '../lib/marks.js';
import { useSession } from '../lib/session.js';
import { useDrag } from '../ui/Sortable.jsx';
import { Back, Waiting, toast } from '../ui/bits.jsx';
import { PraharDialog } from './Browse.jsx';
import Kinds, { findIn } from './Kinds.jsx';
import { GroupPanel, PartPanel, countOf } from './Part.jsx';
import { aboutPart, addToDay, blockName, blockWith, copySequence, dayOpen, deleteSequences, editSequence, lockSequence, newPart, saveSequence, seqLength } from './sequences.js';

// Tick some of these, then say what to do with them.
function Ticks({ items, word, onDone }) {
  const [on, setOn] = useState([]);
  return (
    <>
      <ul className="picklist ticks">
        {items.map((x) => (
          <li key={x.id}><button type="button" aria-pressed={on.includes(x.id)} onClick={() => setOn(on.includes(x.id) ? on.filter((y) => y !== x.id) : [...on, x.id])}><i className="tickmark"><Icon name="check" /></i><b>{x.name || 'Unnamed'}</b><small>{long(practiceSec(x))}</small></button></li>
        ))}
      </ul>
      <button type="button" className="btn main" disabled={!on.length} onClick={() => onDone(on)}>{word(on.length)}</button>
    </>
  );
}
function NameGroup({ title, act, onName, onClose }) {
  const [name, setName] = useState('');
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onName(name.trim() || 'My group'); }}>
        <label className="field"><span>Its name</span><input autoFocus value={name} maxLength={60} placeholder="Morning bhakti" onChange={(e) => setName(e.target.value)} /></label>
        <div className="actions"><button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn main">{act}</button></div>
      </form>
    </Dialog>
  );
}

function AddPart({ title, seq, into, have, onBring, onAdd, onClose }) {
  return (
    <Dialog title={title} onClose={onClose}>
      {have?.length > 0 && (
        <details className="have">
          <summary>Bring in parts you already have</summary>
          <Ticks items={have} word={(n) => (n ? `Bring in ${n}` : 'Tick the parts to bring in')} onDone={onBring} />
        </details>
      )}
      <Kinds seq={seq} into={into} onAdd={onAdd} />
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
  const [adding, setAdding] = useState(null); // null, 'end', or the id of the group it goes into
  const [naming, setNaming] = useState(null); // 'new' for an empty group, 'ticked' for the chosen parts
  const [ticked, setTicked] = useState(null); // the chosen parts while parts are being grouped
  const [choosing, setChoosing] = useState(false);
  const list = useRef(null);
  const [menu, setMenu] = useState(false);
  const [pick, setPick] = useState(false);
  const [fresh, setFresh] = useState(null);
  const [unfolded, setUnfolded] = useState(undefined); // the one group that is open; undefined until a group was touched
  const seq = plan.sequences.find((x) => x.id === id);
  const onDrop = (from, to, units) => {
    const before = seq;
    const rows = rowsOf(seq.blocks);
    const was = rows[from]?.home;
    const into = units ? null : groupAt(rows, from, to);
    editSequence(id, (q) => ({ ...q, blocks: units ? moveBlock(q.blocks, from, to) : dropPart(q.blocks, from, to, newId()) }));
    if (!units && was?.id !== into?.id) toast(into ? `${rows[from].st.name} is in ${blockName(into)}` : `${rows[from].st.name} stands by itself`, () => saveSequence(before));
  };
  const { drag, grab, slide, held } = useDrag({ list, onDrop });
  const posted = usePosted(seq);
  if (s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem)) return <Waiting />;
  if (!seq) return <Navigate to="/yog/customise" replace />;

  const { lock } = seq;
  const parts = practicesIn(seq);
  const openId = params.get('part');
  // From inside a group a part opens on top of it, so Done leads back to the group.
  const show = (part, replace) => setParams({ part }, { state: { from: true }, replace: replace || !!openId, preventScrollReset: true });
  // `then`: the group a new part was put into from the list, which opens when that part is done.
  const close = () => {
    if (state?.then && seq.blocks.some((b) => b.id === state.then)) show(state.then, true);
    else if (state?.from) go(-1);
    else setParams({}, { replace: true });
  };
  const group = seq.blocks.find((b) => b.id === openId && isGroup(b));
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
  const groups = seq.blocks.filter(isGroup);
  // A change of the whole list, with the way back.
  const change = (fn, text) => {
    const before = seq;
    edit((q) => ({ ...q, blocks: fn(q.blocks) }));
    if (text) toast(text, () => saveSequence(before));
  };
  const add = (st) => {
    const gid = adding;
    setAdding(null);
    if (gid && gid !== 'end') setUnfolded(gid);
    if (gid && gid !== 'end') { // the very first part is chosen on the page itself, so nothing is open for adding
      edit((q) => ({ ...q, blocks: addInto(q.blocks, gid, st) }));
      setFresh(st.id);
      const inside = openId === gid;
      setParams({ part: st.id }, { state: { from: true, ...(!inside && { then: gid }) }, replace: !!openId && !inside, preventScrollReset: true });
      return;
    }
    edit((q) => ({ ...q, blocks: [...q.blocks, blockWith(st)], ...(!q.blocks.length && q.name === 'My practice' && { name: st.name }) }));
    setFresh(st.id);
    show(st.id);
  };
  const bringIn = (ids) => {
    const gid = adding;
    const g = seq.blocks.find((b) => b.id === gid);
    setAdding(null);
    change((bs) => moveInto(bs, ids, gid), `${ids.length === 1 ? '1 part is' : `${ids.length} parts are`} in ${blockName(g)}`);
    if (openId !== gid) show(gid);
  };
  const another = () => {
    const st = newPart(blockOf(part.kind).id);
    edit((q) => ({ ...q, blocks: isGroup(home) ? addInto(q.blocks, home.id, st, part.id) : q.blocks.toSpliced(q.blocks.findIndex((b) => b.id === home.id) + 1, 0, blockWith(st)) }));
    setFresh(st.id);
    setParams({ part: st.id }, { state, replace: true, preventScrollReset: true });
  };
  const named = (name) => {
    const gid = newId();
    const ids = ticked;
    setNaming(null);
    setUnfolded(gid);
    if (naming === 'new') {
      edit((q) => ({ ...q, blocks: [...q.blocks, makeGroup(gid, name)] }));
      show(gid);
      return;
    }
    setTicked(null);
    change((bs) => groupParts(bs, ids, gid, name), `${name} is made`);
  };
  const relocate = (gid) => {
    const g = gid ? seq.blocks.find((b) => b.id === gid) : home;
    change((bs) => (gid ? moveInto(bs, [part.id], gid) : takeOut(bs, part.id, newId())), `${part.name} is ${gid ? 'in' : 'out of'} ${blockName(g)}`);
  };
  const remove = () => {
    const [kept] = mayDrop(plan, [id]).stays;
    if (kept) {
      setMenu(false);
      return toast(`${kept.by} is locked, and this practice is in it`);
    }
    deleteSequences([id], `${seq.name} deleted`);
    return go('/yog/customise');
  };
  // An admin gives this one to everyone. The rest is asked in Browse, in admin mode.
  const toBrowse = (item = 'new') => {
    setAdminMode(true);
    go(`/yog/browse?${new URLSearchParams({ edit: item, type: 'sequence', seq: id })}`);
  };
  const only = followOf(plan) === 'sadhana';
  const places = only ? onlyOf(plan).filter((x) => x.seq === id).map((x) => PRAHARS[x.prahar].name) : basePlan(plan.yog, plan.starts).filter((x) => x.seq === id).map((x) => `${PRAHARS[x.prahar].name}, ${clock(x.start)}`);
  const addWord = only ? 'Add to my sadhana' : 'Add to my day';
  // One group open at a time, like the parts of the day. A lone group begins open, and so does the one being worked in.
  const openGroup = unfolded !== undefined ? unfolded : groups.length === 1 ? groups[0].id : (home && isGroup(home) && home.id) || null;
  const folded = (r) => !r.head && !!(r.home || r.end) && !ticked && (r.home || r.end).id !== openGroup;
  const rows = rowsOf(seq.blocks);
  const units = unitsOf(seq.blocks);
  const lit = drag && !drag.units ? groupAt(rows, drag.i, drag.to)?.id : null;
  const tick = (sid) => setTicked(ticked.includes(sid) ? ticked.filter((x) => x !== sid) : [...ticked, sid]);
  const nudge = (e, from, last, u) => {
    const to = from + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0);
    if (to === from || to < 0 || to > last) return;
    e.preventDefault();
    const { id: grip } = e.currentTarget;
    onDrop(from, to, u);
    setTimeout(() => document.getElementById(grip)?.focus(), 30);
  };
  const handle = (r, i) => {
    if (lock || ticked || rows.length < 2) return null;
    const at = r.head ? units.findIndex(([a]) => a === i) : i;
    const u = r.head ? units : undefined;
    return (
      <button type="button" className="grip" id={`grip-${r.id}`} aria-label={`Move ${r.head ? blockName(r.head) : r.st.name}. Drag it, or use the arrow keys.`} onPointerDown={(e) => grab(e, at, u)} onKeyDown={(e) => nudge(e, at, (u || rows).length - 1, u)}><Icon name="drag" /></button>
    );
  };
  const row = (r, i) => {
    const g = r.head || r.home || r.end;
    const look = `${held(i) ? 'held ' : ''}${r.head ? 'ghead ' : r.home ? 'gpart ' : r.end ? 'gend ' : ''}${g && g.id === lit ? 'into' : ''}`;
    let body;
    if (r.head) {
      body = (
        <button type="button" className="bead" disabled={!!ticked} aria-current={openId === g.id || undefined} aria-expanded={openGroup === g.id} onClick={() => setUnfolded(openGroup === g.id ? null : g.id)}>
          <i><Icon name={kindOf(g)} /></i>
          <span><b>{blockName(g)}</b><small>{countOf(g)}</small></span>
          {g.steps.length > 0 && <time>{long(blockSec({ ...g, ready: 0 }, plan.settle))}</time>}
          <Icon name={openGroup === g.id ? 'up' : 'down'} />
        </button>
      );
    } else if (r.end) {
      if (ticked) return <li key={r.id} className={look} style={slide(i)} />;
      body = (
        <div className="group-foot">
          {!lock && <button type="button" className="add-in" onClick={() => setAdding(g.id)}><Icon name="plus" />{g.steps.length ? 'Add another practice to this group' : 'Add a practice to this group'}</button>}
          <button type="button" className="text" onClick={() => show(g.id)}>Name and rests of this group</button>
        </div>
      );
    } else {
      const { st } = r;
      const on = ticked?.includes(st.id);
      body = (
        <button type="button" className="bead" aria-pressed={ticked ? on : undefined} aria-current={(!ticked && openId === st.id) || undefined} onClick={() => { if (ticked) return tick(st.id); setFresh(null); return show(st.id); }} style={r.home ? undefined : room(practiceSec(st))}>
          {ticked && <i className="tickmark"><Icon name="check" /></i>}
          <i><Icon name={blockOf(st.kind).id} /></i>
          <span><b>{st.name || 'Unnamed'}</b><small>{aboutPart(st)}</small></span>
          <time>{long(practiceSec(st))}</time>
        </button>
      );
    }
    return <li key={r.id} className={`${look}${folded(r) ? ' folded' : ''}`} inert={folded(r) || undefined} style={slide(i)}><div className="line">{body}{!r.end && handle(r, i)}</div></li>;
  };

  return (
    <div className={`desk maker${part || group ? ' opened' : ''}`}>
      <div className="thread">
        <Back to="/yog/customise">{only ? 'My sadhana' : 'Your day'}</Back>
        <div className="maker-head">
          <input className="title-input" value={seq.name} maxLength={60} disabled={lock} onChange={(e) => edit((q) => ({ ...q, name: e.target.value }))} aria-label="Name of this practice" />
          <button type="button" className="icon-btn" onClick={() => setMenu(true)} aria-label="More for this practice"><Icon name="more" /></button>
        </div>
        <p className="sub">
          {lock && <><Icon name="lock" />Locked. </>}
          {parts.length ? lasting(seqLength(seq, plan.settle)) : groups.length ? 'Fill your group, one practice at a time.' : 'What do you begin with?'}
          {places.length > 0 && `, in ${places.join(' and ')}`}
        </p>
        {ticked && <p className="tick-ask">Tick the parts that belong together.</p>}
        <ol className={`beads grouping${drag ? ' sorting' : ''}`} ref={list}>{rows.map(row)}</ol>
        {ticked ? (
          <div className="tickbar">
            <div className="row-head"><b role="status">{ticked.length ? `${ticked.length} chosen` : 'None chosen yet'}</b><button type="button" className="text" onClick={() => setTicked(null)}>Cancel</button></div>
            <div>
              <button type="button" className="btn main" disabled={!ticked.length} onClick={() => setNaming('ticked')}>Make a group</button>
              {groups.length > 0 && <button type="button" className="btn" disabled={!ticked.length} onClick={() => setChoosing(true)}>Add to a group</button>}
            </div>
          </div>
        ) : !parts.length && !groups.length ? (
          <>
          <Kinds first seq={id} onAdd={add} />
          <button type="button" className="btn add" onClick={() => setNaming('new')}><Icon name="group" />Begin with a group</button>
          </>
        ) : (
          <>
            {!lock && (
              <div className="adders">
                <button type="button" className="btn" onClick={() => setAdding('end')}><Icon name="plus" />{parts.length ? 'Add another part' : 'Add a part'}</button>
                <button type="button" className="btn" onClick={() => setNaming('new')}><Icon name="group" />New group</button>
                {parts.length > 1 && <button type="button" className="btn" onClick={() => { if (openId) close(); setTicked([]); }}><Icon name="check" />Group parts</button>}
              </div>
            )}
            {parts.length > 0 && <div className="act">
              {places.length ? <Link className="btn main" to={`/sit/seq-${id}`}><Icon name="play" />Sit now</Link> : <button type="button" className="btn main" onClick={() => dayOpen() && setPick(true)}>{addWord}</button>}
              <Link className="btn" to={`/sit/try-${id}`}>Try it</Link>
              {s.me.admin && <button type="button" className="btn" onClick={() => toBrowse(posted?.id)}><Icon name="up" />{posted ? 'Update it in Browse' : 'Post to Browse'}</button>}
            </div>}
          </>
        )}
      </div>
      {part && (
        <PartPanel
          key={part.id} st={part} block={home} find={findIn(id, part.kind, { swap: part.id })} settle={plan.settle} locked={lock} fresh={fresh === part.id} groups={groups}
          set={setPart(home.id, part.id)} setBlock={setBlock(home.id)} onClose={close} onAnother={another} onMove={relocate}
          onRemove={() => { close(); change((bs) => removePart(bs, part.id), `${part.name} removed`); }}
        />
      )}
      {group && (
        <GroupPanel
          key={group.id} block={group} settle={plan.settle} locked={lock} setBlock={setBlock(group.id)} onClose={close}
          onOpen={(sid) => { setFresh(null); setParams({ part: sid }, { state: { from: true }, preventScrollReset: true }); }} onAdd={() => setAdding(group.id)}
          onUngroup={() => { close(); change((bs) => ungroup(bs, group.id, newId), `${blockName(group)} is taken apart`); }}
          onRemove={() => { close(); change((bs) => bs.filter((b) => b.id !== group.id), `${blockName(group)} removed`); }}
        />
      )}
      {adding && (
        <AddPart
          title={adding === 'end' ? 'What comes next?' : `Add to ${blockName(seq.blocks.find((b) => b.id === adding))}`} seq={id} into={adding === 'end' ? null : adding} onAdd={add} onClose={() => setAdding(null)}
          have={adding === 'end' ? null : parts.filter((x) => homeOf(seq.blocks, x.id).id !== adding)} onBring={bringIn}
        />
      )}
      {naming && <NameGroup title={naming === 'new' ? 'A new group' : 'Name this group'} act={naming === 'new' ? 'Make it' : 'Make the group'} onName={named} onClose={() => setNaming(null)} />}
      {choosing && (
        <Dialog title="Into which group?" onClose={() => setChoosing(false)}>
          <ul className="picklist">
            {groups.map((g) => <li key={g.id}><button type="button" onClick={() => { const ids = ticked; setChoosing(false); setTicked(null); change((bs) => moveInto(bs, ids, g.id), `${ids.length === 1 ? '1 part is' : `${ids.length} parts are`} in ${blockName(g)}`); }}><b>{blockName(g)}</b><small>{countOf(g)}</small></button></li>)}
          </ul>
          <button type="button" className="quiet" onClick={() => setChoosing(false)}>Cancel</button>
        </Dialog>
      )}
      {pick && <PraharDialog title="In which part of your day?" onClose={() => setPick(false)} onPick={(prahar) => { addToDay({ name: seq.name, seq: id, prahar, dur: seqLength(seq, plan.settle) }); setPick(false); toast(`${seq.name} is in your ${PRAHARS[prahar].name}`); }} />}
      {menu && (
        <Dialog title={seq.name} onClose={() => setMenu(false)}>
          <div className="stack">
            {s.me.admin && posted && parts.length > 0 && <button type="button" className="btn" onClick={() => toBrowse()}>Post it as a new one</button>}
            {parts.length > 0 && <Link className="btn" to={`/sit/seq-${id}`}>Sit now</Link>}
            {parts.length > 0 && <button type="button" className="btn" onClick={() => { setMenu(false); if (dayOpen()) setPick(true); }}>{places.length ? 'Add it to another time' : addWord}</button>}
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
