// Browse in admin mode: every shelf as a list that can be added to, changed and put in order.
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { KINDS } from '../../../shared/breath.js';
import { Dialog, Problem } from '../account/ui.jsx';
import { groupSeries, lengthOf } from '../gyan/Browse.jsx';
import Icon from '../Icon.jsx';
import { post, removeItem, reorder, setAdminMode, useShelves } from '../lib/admin.js';
import { call } from '../lib/session.js';
import Cover from '../ui/Cover.jsx';
import Faces from '../ui/Faces.jsx';
import { SAMAYAN } from '../ui/Samayan.jsx';
import { useDrag } from '../ui/Sortable.jsx';
import { Broken, Waiting } from '../ui/bits.jsx';
import { coverOf } from '../yog/pictures.js';
import { Panel } from '../yog/Part.jsx';
import Editor from './Editor.jsx';
import MakePractice from './MakePractice.jsx';
import PostSequence from './PostSequence.jsx';

const LOOSE = 'More to explore';
const NEW = { gyan: [['audio', 'Audio'], ['reading', 'Reading']], charya: [['conduct', 'Rules']] };

function shelvesOf(area, items) {
  if (area === 'yog') {
    const cards = (own) => items.filter(own).map((x) => ({ id: x.id, parts: [x] }));
    return [
      { id: 'sequence', name: 'Sequences', adds: [[{ type: 'sequence' }, 'Add a sequence']], cards: cards((x) => x.type === 'sequence') },
      ...KINDS.map((k) => ({ id: k.id, name: k.name, adds: [[{ type: 'practice', kind: k.id }, 'Add']], cards: cards((x) => x.kind === k.id) })),
    ];
  }
  const topics = [...new Set(items.map((x) => x.topic || LOOSE))];
  return (topics.length ? topics : ['']).map((t) => ({
    id: t, name: t || 'Your first shelf',
    adds: NEW[area].map(([type, name]) => [{ type, ...(t && t !== LOOSE && { topic: t }) }, `Add ${name.toLowerCase()}`]),
    cards: groupSeries(items.filter((x) => (x.topic || LOOSE) === t)).map((c) => ({ id: c.id, series: c.parts && c.series, parts: c.parts || [c] })),
  }));
}
const about = (x) => (x.type === 'conduct' ? `${x.rules} rules` : x.type === 'practice' ? `${x.minutes} min` : x.type === 'sequence' ? `${x.minutes} min, ${x.parts.length === 1 ? '1 part' : `${x.parts.length} parts`}` : lengthOf(x));
const whose = (x) => (!x.groups.length ? 'Everyone' : x.groups.includes(SAMAYAN) ? 'S-Turn Samayans' : 'An earlier group');

function One({ x, open, onEdit }) {
  return (
    <div className="one">
      <button type="button" className="what" aria-current={open || undefined} onClick={onEdit}>
        <span className={`pic${x.live ? '' : ' off'}`}>{x.type === 'sequence' ? <Faces item={x} /> : <Cover item={{ ...x, cover: coverOf(x) }} />}</span>
        <span><b>{x.title}</b><small>{about(x)}, {whose(x)}</small>{!x.live && <small className="off">Not posted, only admins see it</small>}</span>
      </button>
      <div className="does">
        <button type="button" onClick={onEdit}>Edit</button>
        <button type="button" onClick={() => post(x, !x.live)}>{x.live ? 'Hide' : 'Post'}</button>
        <button type="button" className="red" onClick={() => removeItem(x)}>Delete</button>
      </div>
    </div>
  );
}

function Shelf({ shelf, openId, onEdit, onAdd }) {
  const list = useRef(null);
  const { cards } = shelf;
  const move = (from, to) => {
    const next = cards.toSpliced(from, 1);
    next.splice(to, 0, cards[from]);
    reorder(next.map((c) => c.parts.map((x) => x.id)));
  };
  const { drag, grab, slide, held } = useDrag({ list, onDrop: move });
  const nudge = (e, i) => {
    const to = i + (e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0);
    if (to === i || to < 0 || to >= cards.length) return;
    e.preventDefault();
    const { id } = e.currentTarget;
    move(i, to);
    setTimeout(() => document.getElementById(id)?.focus(), 30);
  };
  return (
    <section>
      <h2>{shelf.name}</h2>
      <ol className={`ashelf${drag ? ' sorting' : ''}`} ref={list}>
        {cards.map((c, i) => (
          <li key={c.id} className={held(i) ? 'held' : ''} style={slide(i)}>
            <div className="line">
              {cards.length > 1 && <button type="button" className="grip" id={`grip-${c.id}`} aria-label={`Move ${c.series || c.parts[0].title}. Drag it, or use the arrow keys.`} onPointerDown={(e) => grab(e, i)} onKeyDown={(e) => nudge(e, i)}><Icon name="drag" /></button>}
              <div>
                {c.series && <p className="mut">{c.series}, a series in {c.parts.length} parts</p>}
                {c.parts.map((x) => <One key={x.id} x={x} open={openId === x.id} onEdit={() => onEdit(x.id)} />)}
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="adders">{shelf.adds.map(([what, name]) => <button key={name} type="button" className="btn" onClick={() => onAdd(what)}><Icon name="plus" />{name}</button>)}</div>
    </section>
  );
}

const TITLE = { audio: 'New audio', reading: 'New reading', conduct: 'New rules', sequence: 'New sequence' };
function Edit({ id, what, back, onClose }) {
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  const [sure, setSure] = useState(false);
  const dirty = useRef(false);
  useEffect(() => {
    if (id !== 'new') call(`/admin/items/${id}`).then(setItem, (e) => setError(e.message));
  }, []);
  const close = () => (dirty.current ? setSure(true) : onClose());
  const title = item?.title || TITLE[what.type] || 'New practice';
  const type = item?.type || what.type;
  const say = (d) => (dirty.current = d);
  return (
    <>
      {error || (id !== 'new' && !item) ? <Panel title={error ? 'Not opened' : 'Opening…'} done="Close" onClose={onClose}>{error && <Problem>{error}</Problem>}</Panel>
        : type === 'sequence' ? <PostSequence item={item} seq={what.seq} back={back} onDirty={say} onClose={close} onSaved={onClose} />
        : type === 'practice' ? <MakePractice item={item} kind={what.kind} back={back} onDirty={say} onClose={close} onSaved={onClose} />
          : <Panel title={title} sub={item ? 'Change it and save' : 'It is seen once you post it'} done="Close" onClose={close}><Editor item={item} type={type} topic={what.topic} onDirty={say} onSaved={onClose} /></Panel>}
      {sure && (
        <Dialog title="Leave without saving?" onClose={() => setSure(false)}>
          <p>What you changed in {title} is not saved yet.</p>
          <div className="actions"><button className="btn" onClick={onClose}>Leave it</button><button className="btn main" onClick={() => setSure(false)}>Go on editing</button></div>
        </Dialog>
      )}
    </>
  );
}

export default function AdminBrowse({ tab }) {
  const { data, error, retry } = useShelves();
  const [params, setParams] = useSearchParams();
  const open = params.get('edit');
  const what = { type: params.get('type') || (tab === 'yog' ? 'practice' : NEW[tab][0][0]), kind: params.get('kind') || 'dhyan', topic: params.get('topic') || '', seq: params.get('seq') };
  const show = (p) => setParams(p, { replace: !!open, preventScrollReset: true });
  if (error) return <Broken error={error} retry={retry} />;
  if (!data) return <Waiting />;
  const items = data.items.filter((x) => x.area === tab);
  return (
    <div className={`desk maker adminbrowse${open ? ' opened' : ''}`}>
      <div className="thread">
        <header className="modebar">
          <div><b>Admin mode is on</b><p>What you post here is seen by people at once.</p></div>
          <button type="button" className="btn" onClick={() => setAdminMode(false)}>Turn it off</button>
        </header>
        {shelvesOf(tab, items).map((s) => <Shelf key={s.id} shelf={s} openId={open} onEdit={(id) => show({ edit: id })} onAdd={(w) => show({ edit: 'new', ...w })} />)}
        {tab !== 'yog' && items.length > 0 && <p className="mut">To begin a new shelf, give a new topic to what you add.</p>}
      </div>
      {open && <Edit key={`${open}${params.get('type')}${params.get('kind')}${params.get('topic')}`} id={open} what={what} back={params.has('back')} onClose={() => setParams({}, { replace: true, preventScrollReset: true })} />}
    </div>
  );
}
