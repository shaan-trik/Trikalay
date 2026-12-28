// A whole sequence of the admin's own, given a name and a picture, and posted to Browse as it stands in Customise.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { blockOf, long, minutesOf, practiceSec, practicesIn, withBlocks } from '../../../shared/breath.js';
import { Problem } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { useShelves } from '../lib/admin.js';
import { renewLibrary } from '../lib/library.js';
import { call, get, useSession } from '../lib/session.js';
import Cover from '../ui/Cover.jsx';
import Faces from '../ui/Faces.jsx';
import { SAMAYAN } from '../ui/Samayan.jsx';
import { toast } from '../ui/bits.jsx';
import { Pick } from '../ui/numbers.jsx';
import { Ask, Panel } from '../yog/Part.jsx';
import { aboutPart, blockName, saveSequence, sequenceFrom } from '../yog/sequences.js';
import { editingOf, keepTrial } from '../yog/trial.js';
import { Text, Upload } from './Editor.jsx';

const SETTLE = 10;
const partsWord = (n) => `${n} ${n === 1 ? 'part' : 'parts'}`;
const blank = { title: '', blocks: [], of: null, made: null, how: '', care: '', sa: '', summary: '', cover: null, groups: [], links: {} };
const read = ({ title, sa, summary, cover, groups, links, body: b }) => ({ title, blocks: b.blocks, of: b.of, made: b.made, how: b.how.join('\n'), care: b.care, sa, summary, cover, groups, links });
// One of the admin's own, as it stands now. A name that was already given in Browse stays.
const bring = (x, q) => ({ ...x, title: x.title || q.name, blocks: withBlocks(structuredClone(q)).blocks, of: q.id, made: q.from || x.made });
const write = ({ title, blocks, of, made, how, care, sa, summary, cover, groups }) => ({
  area: 'yog', type: 'sequence', topic: 'Sequences', title, sa, summary, cover, groups,
  body: { blocks, of, made, care, how: how.split('\n').map((s) => s.trim()).filter(Boolean) },
});

export default function PostSequence({ item, seq, back, onDirty, onClose, onSaved }) {
  const go = useNavigate();
  const { plan } = useSession();
  const { data } = useShelves();
  const id = item?.id || 'new';
  const own = plan.sequences.filter((q) => practicesIn(q).length);
  const [first] = useState(() => (item ? read(item) : blank));
  const [x, setX] = useState(() => {
    const q = own.find((y) => y.id === seq);
    return (back && editingOf(id)) || (q ? bring(first, q) : first);
  });
  const [open, setOpen] = useState(!x.blocks.length ? 'which' : item ? '' : 'name');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const says = useRef(null);
  const dirty = JSON.stringify(write(x)) !== JSON.stringify(write(first));
  const put = (p) => setX((o) => ({ ...o, ...p }));
  const know = (f) => setX((o) => ({ ...o, links: { ...o.links, [f.id]: f.link } }));
  useEffect(() => void onDirty(dirty), [dirty]);
  useEffect(() => {
    if (error) says.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);

  const parts = practicesIn(x);
  const from = own.find((q) => q.id === x.of);
  // If a part of it is kept for some people, so is the whole. The server sees to it, and here it is said.
  const sources = new Set([x.made, ...parts.flatMap((s) => [s.from, s.item, s.music?.item])]);
  const keepers = (data?.items || []).filter((y) => sources.has(y.id) && y.id !== id && y.groups.length);
  const keptBy = [...new Set([...keepers.map((y) => y.title), ...(!dirty && item?.keptBy ? item.keptBy : [])])];
  const theirs = keptBy.length > 0 || x.groups.includes(SAMAYAN);

  const ask = (q, title, answer, children) => <Ask q={title} answer={answer} open={open === q} onOpen={() => setOpen(open === q ? '' : q)}>{children}</Ask>;
  const save = async (live) => {
    if (!parts.length || !x.title.trim()) {
      setOpen(parts.length ? 'name' : 'which');
      return setError(parts.length ? 'Give it a name first.' : 'Choose a sequence first.');
    }
    setBusy(true);
    setError('');
    try {
      await call(item ? `/admin/items/${id}` : '/admin/items', item ? 'PUT' : 'POST', { body: { ...write(x), live } });
      await renewLibrary();
      toast(!live ? `${x.title} is saved, and only admins see it` : item?.live ? `${x.title} is saved` : `${x.title} is posted`);
      return onSaved();
    } catch (e) {
      setError(e.message);
      return setBusy(false);
    }
  };
  const attempt = () => {
    keepTrial({ id, ...x }, { seq: { name: x.title || 'Your new sequence', blocks: x.blocks }, care: x.care, links: x.links, back: `/yog/browse?${new URLSearchParams({ edit: id, type: 'sequence', back: 1 })}` });
    go('/sit/draft');
  };
  // Its parts are changed where every sequence is made. Without the one it came from, a copy of it is made there.
  const change = async () => {
    if (dirty) return setError('Save this first, then change its parts.');
    if (from) return go(`/yog/customise/${from.id}`);
    try {
      const q = sequenceFrom(await get(`/library/${id}`));
      saveSequence(q);
      return go(`/yog/customise/${q.id}`);
    } catch (e) {
      return setError(e.message);
    }
  };
  const faces = parts.map((s) => {
    const y = data?.items.find((z) => z.id === s.from);
    return { ...s, cover: y?.cover };
  });
  const steps = x.how.split('\n').filter((s) => s.trim()).length;
  return (
    <Panel title={x.title || 'New sequence'} sub={parts.length ? `${minutesOf(x, SETTLE)} min, ${partsWord(parts.length)}` : 'Make it in Customise, then post it here'} done="Close" onClose={onClose}>
      {ask('which', 'What is in it?', parts.length ? parts.map((s) => s.name).join(', ') : 'Choose one of yours', (
        <>
          {parts.length > 0 && (
            <ol className="inside-seq">
              {x.blocks.filter((b) => b.steps.length).map((b) => (
                <li key={b.id}>
                  {b.group && <b>{blockName(b)}</b>}
                  {b.steps.map((s) => <p key={s.id}><Icon name={blockOf(s.kind).id} /><span>{s.name}<small>{aboutPart(s)}</small></span><time>{long(practiceSec(s))}</time></p>)}
                </li>
              ))}
            </ol>
          )}
          {item && <button type="button" className="btn" onClick={change}>Change its parts</button>}
          {item && from && <button type="button" className="btn" onClick={() => { setX((o) => bring(o, from)); toast('It is now as it stands in Customise. Save it to post that.'); }}>Bring in what I changed in Customise</button>}
          {own.length > 0 ? (
            <details open={!parts.length}>
              <summary>{parts.length ? 'Choose another of yours' : 'Your sequences'}</summary>
              <ul className="picklist">{own.toSorted((a, b) => practicesIn(b).length - practicesIn(a).length).map((q) => (
                <li key={q.id}><button type="button" onClick={() => { setX((o) => bring(from && o.title === from.name ? { ...o, title: '' } : o, q)); setError(''); setOpen('name'); }}><b>{q.name}</b><small>{minutesOf(q, SETTLE)} min, {partsWord(practicesIn(q).length)}</small></button></li>
              ))}</ul>
            </details>
          ) : <p className="mut">You have none yet. <Link to="/yog/customise">Make one in Customise</Link>, then come back.</p>}
        </>
      ))}
      {ask('name', 'What do they see first?', [x.title || 'Give it a name', x.summary ? 'a line about it' : 'no line about it yet'].join(', '), (
        <>
          <Text label="Its name" value={x.title} onChange={(title) => put({ title })} maxLength={120} />
          <Text label="One or two lines about it" area={2} value={x.summary} onChange={(summary) => put({ summary })} maxLength={400} />
          <Text label="Its name in Devanagari" value={x.sa} onChange={(sa) => put({ sa })} maxLength={120} lang="sa" />
        </>
      ))}
      {ask('words', 'What else do they read?', [steps ? `${steps} ${steps === 1 ? 'step' : 'steps'}` : 'No steps', x.care ? 'a care note' : 'the care notes of its parts'].join(', '), (
        <>
          <Text label="How it is done, one step on each line" area={4} value={x.how} onChange={(how) => put({ how })} />
          <Text label="Take care: anything about the whole of it" area={3} value={x.care} onChange={(care) => put({ care })} maxLength={600} />
          <p className="mut">The care notes of its practices are shown by themselves.</p>
        </>
      ))}
      {ask('pic', 'Which picture?', x.cover ? 'Your own' : 'Those of its parts', (
        <>
          {(x.cover || parts.length > 0) && <div className="picture">{x.cover ? <Cover item={{ cover: x.links[x.cover] }} /> : <Faces item={{ id, parts: faces }} />}</div>}
          <Upload label={x.cover ? 'Choose another' : 'Choose your own'} accept="image/*" onFiles={([f]) => { know(f); put({ cover: f.id }); }} />
          {x.cover && <button type="button" className="quiet" onClick={() => put({ cover: null })}>Use those of its parts</button>}
        </>
      ))}
      {ask('who', 'Who can open it?', theirs ? 'S-Turn Samayans only' : 'Everyone', keptBy.length > 0 ? (
        <p className="mut">{keptBy.join(' and ')} in it {keptBy.length === 1 ? 'is' : 'are'} only for Samayans, so the whole sequence is too. Others see its name with a lock.</p>
      ) : (
        <>
          <Pick value={theirs ? 'them' : 'all'} options={[{ id: 'all', name: 'Everyone' }, { id: 'them', name: 'S-Turn Samayans only' }]} onPick={(w) => put({ groups: w === 'all' ? [] : [SAMAYAN] })} />
          {theirs && <p className="mut">Others see its name with a lock, and can ask to upgrade.</p>}
        </>
      ))}
      <div className="savebar" ref={says}>
        {error && <Problem>{error}</Problem>}
        <div className="act">
          <button type="button" className="btn main" disabled={busy} onClick={() => save(true)}>{busy ? 'Saving…' : item?.live ? 'Save' : 'Post it'}</button>
          {!item?.live && <button type="button" className="btn" disabled={busy} onClick={() => save(false)}>Save as draft</button>}
          {parts.length > 0 && <button type="button" className="btn" disabled={busy} onClick={attempt}><Icon name="play" />Try it</button>}
        </div>
      </div>
    </Panel>
  );
}
