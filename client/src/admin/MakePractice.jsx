// One ready-made practice, made with the same questions a person has for their own, and then posted.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { CALM, FAST, KINDS, guideOf, kindId, long, ownWay, practiceSec } from '../../../shared/breath.js';
import { insideOf } from '../../../shared/journeys.js';
import { partOf } from '../../../shared/ready.js';
import { Dialog, Problem } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { renewLibrary } from '../lib/library.js';
import { call } from '../lib/session.js';
import { hush } from '../lib/taste.js';
import Cover from '../ui/Cover.jsx';
import { SAMAYAN } from '../ui/Samayan.jsx';
import { toast } from '../ui/bits.jsx';
import { Pick } from '../ui/numbers.jsx';
import Flower, { flowerWords } from '../yog/Flower.jsx';
import { Ask, Hear, HowLong, Panel, What, heard } from '../yog/Part.jsx';
import { coverOf } from '../yog/pictures.js';
import { aboutPart, newPart } from '../yog/sequences.js';
import { editingOf, keepTrial } from '../yog/trial.js';
import { Text, Upload } from './Editor.jsx';

const kindName = (id) => KINDS.find((k) => k.id === id).name;
const PLAIN = ['My breath', 'My fast breath', 'Dharana'];
const READY = [...CALM, ...FAST.map((f) => f.name), 'Even breath'];

const blank = (kind) => ({ st: { ...newPart(kind), name: '' }, how: '', care: '', sa: '', summary: '', cover: null, groups: [], links: {}, rest: { by: '', topic: kindName(kind), series: '', order: 0 } });
// What is saved in the library, as the part the questions are asked about. Its files stand where a person's own would.
function read({ id, area: _a, type: _t, live: _l, title, sa, summary, cover, groups, links, body: b, ...rest }) {
  const { audio, audioName, audioSec, music, musicName, musicSec, led, how, care, ...of } = b;
  const st = { id: 'made', ...partOf({ ...of, title, kind: kindId(b.kind) }), from: insideOf(b) ? id : undefined, ...(insideOf(b) && { voiced: b.voiced }) };
  if (audio) {
    st.voice = { id: audio, name: audioName || 'Its recording', sec: audioSec || b.sec };
    if (ownWay(st) && !led) st.guide = 'bells';
    else st.sec = b.sec;
  }
  if (music) st.music = { id: music, name: musicName || 'Its own music', sec: musicSec || 0 };
  return { st, how: how.join('\n'), care, sa, summary, cover, groups, links: links || {}, rest };
}
function write({ st, how, care, sa, summary, cover, groups, rest }) {
  const leads = guideOf(st) === 'voice';
  const counted = ownWay(st);
  const { matra = 1, ...breath } = st.breath || {};
  return {
    ...rest, area: 'yog', type: 'practice', title: st.name, sa, summary, cover, groups,
    body: {
      kind: kindId(st.kind), how: how.split('\n').map((s) => s.trim()).filter(Boolean), care, fig: st.fig, naam: st.naam, flower: st.flower, colour: st.colour, sound: st.sound, bed: st.bed,
      ...(st.fast ? { fast: st.fast } : st.breath ? { breath: { ...breath, ratio: breath.ratio.map((n) => n * matra) } } : st.rounds ? { rounds: st.rounds } : { sets: st.sets, rest: st.rest }),
      sec: st.sec, journey: st.journey, world: st.world, voiced: st.voiced,
      ...(st.voice && (leads || counted) && { audio: st.voice.id, audioName: st.voice.name, audioSec: st.voice.sec, sec: leads ? st.sec : st.voice.sec, led: leads && counted }),
      ...(st.music && st.bed === 'own' && { music: st.music.id, musicName: st.music.name, ...(st.music.sec && { musicSec: st.music.sec }) }),
    },
  };
}

export default function MakePractice({ item, kind, back, onDirty, onClose, onSaved }) {
  const go = useNavigate();
  const id = item?.id || 'new';
  const [first] = useState(() => (item ? read(item) : blank(kind)));
  const [x, setX] = useState(() => (back && editingOf(id)) || first);
  const [open, setOpen] = useState(item ? '' : 'what');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const says = useRef(null);
  const { st } = x;
  const put = (p) => setX((o) => ({ ...o, ...p }));
  const know = (f) => setX((o) => ({ ...o, links: { ...o.links, [f.id]: f.link } }));
  useEffect(() => void onDirty(JSON.stringify(write(x)) !== JSON.stringify(write(first))), [x]);
  useEffect(() => {
    if (error) says.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);
  // Another way of breathing brings its name, but never over a name the admin has written.
  const set = (p) => setX((o) => {
    const { name, ...others } = p;
    const way = name != null && Object.keys(others).length > 0;
    const plain = !o.st.name.trim() || READY.includes(o.st.name);
    return { ...o, st: { ...o.st, ...(way ? { ...others, ...(plain && { name: PLAIN.includes(name) ? '' : name }) } : p) } };
  });
  const flip = (q) => () => {
    hush();
    setOpen(open === q ? '' : q);
  };
  const ask = (q, title, answer, children) => <Ask q={title} answer={answer} open={open === q} onOpen={flip(q)}>{children}</Ask>;

  const save = async (live) => {
    hush();
    if (!st.name.trim()) {
      setOpen('what');
      return setError('Give it a name first.');
    }
    setBusy(true);
    setError('');
    try {
      await call(item ? `/admin/items/${id}` : '/admin/items', item ? 'PUT' : 'POST', { body: { ...write(x), live } });
      await renewLibrary();
      toast(!live ? `${st.name} is saved, and only admins see it` : item?.live ? `${st.name} is saved` : `${st.name} is posted`);
      return onSaved();
    } catch (e) {
      setError(e.message);
      return setBusy(false);
    }
  };
  const attempt = () => {
    hush();
    keepTrial({ id, ...x }, { seq: { name: st.name || 'Your new practice', steps: [st] }, care: x.care, links: x.links, back: `/yog/browse?${new URLSearchParams({ edit: id, kind: st.kind, back: 1 })}` });
    go('/sit/draft');
  };
  const total = long(practiceSec(st));
  const steps = x.how.split('\n').filter((s) => s.trim()).length;
  const files = (what, chosen, close) => (
    <Dialog title={what === 'voice' ? 'The recording that guides them' : 'The music under it'} onClose={close}>
      <Upload label="Choose a file" accept="audio/*,.m4a,.mp3,.ogg,.wav" onFiles={([f]) => { know(f); chosen(f); }} />
      <button type="button" className="quiet" onClick={close}>Cancel</button>
    </Dialog>
  );
  const drawn = coverOf({ ...st, cover: x.cover && x.links[x.cover] });
  return (
    <Panel title={st.name || 'New practice'} sub={`${kindName(kindId(st.kind))}, ${total}`} done="Close" onClose={onClose}>
      {ask('what', 'What is it?', st.name || 'Give it a name', (
        <>
          <Pick label="Its shelf" value={kindId(st.kind)} options={KINDS} onPick={(k) => k !== kindId(st.kind) && put({ st: { ...newPart(k), name: st.name }, rest: { ...x.rest, topic: kindName(k) } })} />
          <What st={st} set={set} lib />
        </>
      ))}
      {ask('long', 'How long?', [total, !guideOf(st) && aboutPart({ ...st, bed: 'silence', sound: undefined })].filter(Boolean).join(', '), <HowLong st={st} set={set} />)}
      {ask('hear', 'What do they hear?', insideOf(st) ? `Its own sound${st.voiced === SAMAYAN ? ', and the voice for S-Turn Samayans' : st.voiced ? ', and the voice for all who can open it' : ', and the voice for admins'}` : heard(st), <Hear st={st} set={set} lib={files} />)}
      {st.kind === 'bhajan' && ask('flower', 'Which flower?', flowerWords(st), <Flower st={st} set={set} />)}
      {ask('words', 'What do they read?', [x.summary ? 'A line about it' : 'No line about it yet', steps ? `${steps} ${steps === 1 ? 'step' : 'steps'}` : 'no steps yet', x.care && 'a care note'].filter(Boolean).join(', '), (
        <>
          <Text label="One or two lines about it" area={2} value={x.summary} onChange={(summary) => put({ summary })} maxLength={400} />
          <Text label="How it is done, one step on each line" area={5} value={x.how} onChange={(how) => put({ how })} />
          <Text label="Take care: who should be careful, and when to stop" area={3} value={x.care} onChange={(care) => put({ care })} maxLength={600} />
          <Text label="Its name in Devanagari" value={x.sa} onChange={(sa) => put({ sa })} maxLength={120} lang="sa" />
        </>
      ))}
      {ask('pic', 'Which picture?', x.cover ? 'Your own' : 'Drawn by Trikalay', (
        <>
          <div className="picture"><Cover item={{ id, title: st.name, area: 'yog', cover: drawn }} /></div>
          <Upload label={x.cover ? 'Choose another' : 'Choose your own'} accept="image/*" onFiles={([f]) => { know(f); put({ cover: f.id }); }} />
          {x.cover && <button type="button" className="quiet" onClick={() => put({ cover: null })}>Use the drawn one</button>}
        </>
      ))}
      {ask('who', 'Who can open it?', !x.groups.length ? 'Everyone' : x.groups.includes(SAMAYAN) ? 'S-Turn Samayans only' : 'An earlier private group', (
        <>
          <Pick value={!x.groups.length ? 'all' : x.groups.includes(SAMAYAN) ? 'them' : null} options={[{ id: 'all', name: 'Everyone' }, { id: 'them', name: 'S-Turn Samayans only' }]} onPick={(w) => put({ groups: w === 'all' ? [] : [SAMAYAN] })} />
          {x.groups.includes(SAMAYAN) && <p className="mut">Others see its name with a lock, and can ask to upgrade.</p>}
        </>
      ))}
      <div className="savebar" ref={says}>
        {error && <Problem>{error}</Problem>}
        <div className="act">
          <button type="button" className="btn main" disabled={busy} onClick={() => save(true)}>{busy ? 'Saving…' : item?.live ? 'Save' : 'Post it'}</button>
          {!item?.live && <button type="button" className="btn" disabled={busy} onClick={() => save(false)}>Save as draft</button>}
          <button type="button" className="btn" disabled={busy} onClick={attempt}><Icon name="play" />Try it</button>
        </div>
      </div>
    </Panel>
  );
}
