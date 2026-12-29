import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { KINDS, blockOf, breathsIn, long, practiceSec, practicesIn, ratioText } from '../../../shared/breath.js';
import { PRAHARS, praharAt } from '../../../shared/day.js';
import { addInto } from '../../../shared/groups.js';
import { followOf } from '../../../shared/only.js';
import { hasNaam, leadOf, letGo, take, takenOf } from '../../../shared/ready.js';
import { Dialog } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { useAdminMode } from '../lib/admin.js';
import { useItem, useLibrary } from '../lib/library.js';
import { changePlan, useSession, useToday, whenIn } from '../lib/session.js';
import Cover from '../ui/Cover.jsx';
import Faces from '../ui/Faces.jsx';
import { ForPractice, Locked, LockedCard, SamayanFoot, forThem } from '../ui/Samayan.jsx';
import { Back, Broken, Empty, Waiting, toast } from '../ui/bits.jsx';
import Preview from './Preview.jsx';
import { coverOf } from './pictures.js';
import { aboutPart, addToDay, blockWith, dayOpen, editSequence, madeFrom, newSequence, saveSequence, seqLength, sequenceFrom, stepOf, tookFrom } from './sequences.js';
import { warmUp } from './warm.js';

const partsWord = (list) => (list.length === 1 ? '1 part' : `${list.length} parts`);
const kindName = (id) => KINDS.find((k) => k.id === id)?.name;

// Taking a practice from Browse. When they came from a sequence, it goes straight into it and they are back there.
function useTaking() {
  const { plan } = useSession();
  const { data } = useLibrary();
  const [params] = useSearchParams();
  const go = useNavigate();
  const seq = plan.sequences.find((q) => q.id === params.get('for') && !q.lock);
  const { all, used } = takenOf(plan, (data?.items || []).filter((x) => x.area === 'yog'));
  const has = (x) => all.some((y) => y.id === x.id);
  const put = (x) => {
    const swap = params.get('swap');
    const into = params.get('into');
    const st = { ...stepOf(x), ...(swap && practicesIn(seq).some((s) => s.id === swap) && { id: swap }) };
    changePlan((p) => take(p, x.id));
    editSequence(seq.id, (q) => {
      const was = practicesIn(q);
      const follows = st.id === swap ? was.length === 1 && was[0].name === q.name : !was.length && q.name === 'My practice';
      const blocks = st.id === swap
        ? q.blocks.map((b) => (b.steps.some((s) => s.id === swap) ? { ...b, ...(b.steps.length === 1 && !b.group && { kind: blockOf(st.kind).id }), steps: b.steps.map((s) => (s.id === swap ? st : s)) } : b))
        : q.blocks.some((b) => b.id === into) ? addInto(q.blocks, into, st) : [...q.blocks, blockWith(st)];
      return { ...q, blocks, ...(follows && { name: st.name }) };
    });
    toast(`${x.title} is in ${seq.name}, and in your practices`);
    go(`/yog/customise/${seq.id}?part=${st.id}`, { replace: true });
  };
  return {
    seq, has,
    query: seq ? `?${params}` : '',
    word: (x) => (seq ? `Add to ${seq.name}` : has(x) ? 'In my practices' : 'Add to my practices'),
    add: (x) => (seq ? put(x) : whenIn(() => {
      changePlan((p) => take(p, x.id));
      toast(`${x.title} is in your practices. You will see it wherever you add ${blockOf(x.kind).name.toLowerCase()}.`, () => changePlan((p) => letGo(p, x.id)));
    }, 'Sign in to keep it in your practices')),
    // What a sequence still uses stays.
    drop: (x) => (used.has(x.id) ? null : () => { changePlan((p) => letGo(p, x.id)); toast(`${x.title} is out of your practices`, () => changePlan((p) => take(p, x.id))); }),
  };
}

export function YogBrowse() {
  const { data, error, retry } = useLibrary();
  const { auth, ready, problem, plan } = useSession();
  const taking = useTaking();
  const [params] = useSearchParams();
  const [kind, setKind] = useState(() => params.get('kind') || 'all');
  if (error) return <Broken error={error} retry={retry} />;
  // What they already have decides which practice is in front, so it is waited for.
  if (!data || auth === 'starting' || (auth === 'in' && !ready && !problem)) return <Waiting />;
  const yog = data.items.filter((x) => x.area === 'yog');
  const all = yog.filter((x) => x.type === 'practice');
  const shut = data.locked.filter((x) => x.area === 'yog');
  // Someone looking for a part of their own practice is shown single practices only.
  const wholes = taking.seq ? [] : [...yog, ...shut].filter((x) => x.type === 'sequence').toSorted((a, b) => a.at - b.at);
  const kinds = KINDS.filter((k) => [...all, ...shut].some((x) => x.kind === k.id));
  const lead = leadOf(plan, all);
  const names = [...(wholes.length ? [{ id: 'sequence', name: 'Sequences' }] : []), ...kinds];
  const some = names.some((k) => k.id === kind);
  const shown = kinds.filter((k) => !some || kind === k.id);
  if (!names.length) return <Empty title="The first practices are on their way">You can already build your own under Customise.</Empty>;
  return (
    <div className="browse">
      <ForPractice />
      {taking.seq ? (
        <section className="forseq">
          <h1>For {taking.seq.name}</h1>
          <p className="sub">What you add goes straight into it. <Link to={`/yog/customise/${taking.seq.id}`}>Go back</Link></p>
        </section>
      ) : lead && <section className="lead">
        <Cover item={{ ...lead, cover: coverOf(lead) }} wide="max(100vw, 115vh)" />
        <div>
          {lead.sa && <p className="sa" lang="sa">{lead.sa}</p>}
          <h1>{lead.title}</h1>
          <p className="sub">{lead.summary}</p>
          <div className="act">
            <Link className="btn main" to={`/sit/item-${lead.id}`}><Icon name="play" />Sit now, {lead.minutes} min</Link>
            <Link className="btn" to={`/sit/look-${lead.id}`} state={{ back: '/yog/browse' }}><Icon name="gyan" />Preview</Link>
            <Link className="btn" to={`/yog/browse/${lead.id}`}>How it is done</Link>
          </div>
        </div>
      </section>}
      {names.length > 1 && (
        <div className="choice" role="group" aria-label="Show">
          <button aria-pressed={!some} onClick={() => setKind('all')}>Everything</button>
          {names.map((k) => <button key={k.id} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.name}</button>)}
        </div>
      )}
      {wholes.length > 0 && (!some || kind === 'sequence') && (
        <section className="shelf">
          <h2>Sequences <small>Several practices, one after another</small></h2>
          <div className="row">
            {wholes.map((x) => (shut.includes(x) ? <LockedCard key={x.id} item={x} /> : (
              <div key={x.id} className="card whole">
                <Link to={`/yog/browse/${x.id}`}>
                  <span className="pic"><Faces item={x} /></span>
                  <b>{x.title}</b>
                  <small>{x.minutes} min, {partsWord(x.parts)}{forThem(x)}</small>
                  <span className="inorder">{x.parts.map((p) => p.name).join(', then ')}</span>
                </Link>
                <Link className="peek" to={`/sit/look-${x.id}`} state={{ back: '/yog/browse' }} aria-label={`Preview ${x.title}`}><Icon name="gyan" />Preview</Link>
              </div>
            )))}
          </div>
        </section>
      )}
      {shown.map((k) => (
        <section key={k.id} className="shelf">
          <h2>{k.name} <small>{k.about}</small></h2>
          <div className="row">
            {[...all, ...shut].filter((x) => x.kind === k.id).toSorted((a, b) => a.at - b.at).map((x) => (shut.includes(x) ? <LockedCard key={x.id} item={x} /> : (
              <div key={x.id} className="card">
                <Link to={`/yog/browse/${x.id}${taking.query}`}>
                  <span className="pic"><Cover item={{ ...x, cover: coverOf(x) }} /></span>
                  <b>{x.title}</b>
                  <small>{x.minutes} min{x.breath ? `, ${ratioText(x.breath.ratio)}` : ''}{forThem(x)}</small>
                </Link>
                <Link className="peek" to={`/sit/look-${x.id}`} state={{ back: `/yog/browse${taking.query}` }} aria-label={`Preview ${x.title}`}><Icon name="gyan" />Preview</Link>
                <button type="button" className="take" disabled={!taking.seq && taking.has(x)} onClick={() => taking.add(x)}>{!taking.seq && taking.has(x) ? <><Icon name="check" />In my practices</> : <><Icon name="plus" />Add</>}</button>
              </div>
            )))}
          </div>
        </section>
      ))}
      <SamayanFoot count={shut.length} />
    </div>
  );
}

export function PraharDialog({ title, onPick, onClose }) {
  const { min } = useToday();
  const { plan } = useSession();
  const now = praharAt(min, plan.starts);
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="pick3">
        {PRAHARS.map((p, i) => (
          <button key={p.id} onClick={() => onPick(i)}><span lang="sa">{p.sa}</span><b>{p.name}</b><small>{i === now ? 'Now' : ' '}</small></button>
        ))}
      </div>
      <button className="quiet" onClick={onClose}>Cancel</button>
    </Dialog>
  );
}

// One whole sequence: what is in it, in order, and what can be done with it.
function WholeSequence({ x }) {
  const { plan } = useSession();
  const go = useNavigate();
  const [pick, setPick] = useState(false);
  const admin = useAdminMode();
  const { body } = x;
  const mine = tookFrom(plan, x.id);
  const own = () => {
    if (mine) return mine;
    const seq = sequenceFrom(x);
    saveSequence(seq);
    return seq;
  };
  const add = (prahar) => {
    const seq = own();
    addToDay({ name: seq.name, seq: seq.id, prahar, dur: seqLength(seq, plan.settle) });
    setPick(false);
    toast(`${seq.name} is in your ${PRAHARS[prahar].name}`);
  };
  const cares = [body.care, ...body.cares].filter(Boolean);
  let n = -1;
  return (
    <div className="item practice">
      <Back to="/yog/browse">All of Yog</Back>
      <div className="split">
        <figure><Faces item={x} most={4} /></figure>
        <div>
          {x.sa && <p className="sa" lang="sa">{x.sa}</p>}
          <h1>{x.title}</h1>
          <p className="by">A sequence, {x.minutes} min, {partsWord(x.parts)}</p>
          {x.summary && <p className="sub">{x.summary}</p>}
          <div className="act">
            <Link className="btn main" to={`/sit/item-${x.id}`}><Icon name="play" />Sit now</Link>
            <Link className="btn" to={`/sit/look-${x.id}`} state={{ back: `/yog/browse/${x.id}` }}><Icon name="gyan" />Preview it first</Link>
            <button className="btn" onClick={() => whenIn(() => dayOpen() && setPick(true), 'Sign in to add it to your day')}>{followOf(plan) === 'sadhana' ? 'Add to my sadhana' : 'Add to my day'}</button>
            <button className="btn" onClick={() => whenIn(() => go(`/yog/customise/${own().id}`), 'Sign in to make it yours')}>{mine ? 'Open mine' : 'Make it mine'}</button>
          </div>
          {admin && <Link className="text" to={`/yog/browse?edit=${x.id}`}>Change this sequence</Link>}
        </div>
      </div>
      <section className="within">
        <h2>What is in it</h2>
        <ol>
          {body.blocks.map((b) => (
            <li key={b.id}>
              {b.group && b.name && <h3>{b.name}</h3>}
              {b.steps.map((st) => {
                n += 1;
                return (
                  <div key={st.id} className="partline">
                    <span className="pic"><Cover item={{ id: st.id, title: st.name, area: 'yog', cover: coverOf(x.parts[n]) }} /></span>
                    <span><b>{st.name}</b><small>{aboutPart(st)}</small></span>
                    <time>{long(practiceSec(st))}</time>
                  </div>
                );
              })}
            </li>
          ))}
        </ol>
      </section>
      {body.how.length > 0 && (
        <section className="how">
          <h2>How it is done</h2>
          <ol>{body.how.map((h, i) => <li key={i}>{h}</li>)}</ol>
        </section>
      )}
      {cares.length > 0 && <section className="care"><h2>Take care</h2>{cares.map((c) => <p key={c}>{c}</p>)}</section>}
      {pick && <PraharDialog title="In which part of your day?" onPick={add} onClose={() => setPick(false)} />}
    </div>
  );
}

export function YogItem({ id }) {
  const { data: x, error, retry } = useItem(id);
  const { plan } = useSession();
  const go = useNavigate();
  const [pick, setPick] = useState(false);
  const taking = useTaking();
  const admin = useAdminMode();
  useEffect(() => { if (x?.body && x.type !== 'sequence') warmUp({ steps: [stepOf(x)] }, 10); }, [x]);
  if (error?.status === 403) return <Locked error={error} />;
  if (error) return <Broken error={error} retry={retry} />;
  if (!x) return <Waiting />;
  if (x.type === 'sequence') return <WholeSequence x={x} />;
  const { body } = x;
  const mine = madeFrom(plan, x.id);
  const own = () => mine || newSequence(x.title, [stepOf(x)]);
  const add = (prahar) => {
    const seq = own();
    if (!mine) saveSequence(seq);
    addToDay({ name: seq.name, seq: seq.id, prahar, dur: seqLength(seq, plan.settle) });
    setPick(false);
    toast(`${x.title} is in your ${PRAHARS[prahar].name}`);
  };
  const adjust = () => {
    const seq = own();
    if (!mine) changePlan((p) => ({ ...p, sequences: [...p.sequences, seq] }));
    go(`/yog/customise/${seq.id}`);
  };
  const look = { to: `/sit/look-${x.id}`, state: { back: `/yog/browse/${x.id}${taking.query}` } };
  return (
    <div className="item practice">
      <Back to={`/yog/browse${taking.query}`}>{taking.seq ? 'Back to Browse' : 'All of Yog'}</Back>
      <div className="split">
        <figure>{!x.cover && coverOf(x) ? <Preview key={x.id} item={x} /> : <Cover item={x} wide="(max-width: 800px) 100vw, 60vw" />}</figure>
        <div>
          {x.sa && <p className="sa" lang="sa">{x.sa}</p>}
          <h1>{x.title}</h1>
          <p className="by">{[kindName(body.kind), `${x.minutes} min`, body.breath && `${body.breath.ratio.filter(Boolean).join('-')}, ${breathsIn(body.breath)} rounds`].filter(Boolean).join(', ')}</p>
          {x.summary && <p className="sub">{x.summary}</p>}
          {taking.seq ? <div className="act"><button className="btn main" onClick={() => taking.add(x)}>{taking.word(x)}</button></div> : <div className="act">
            <Link className="btn main" to={`/sit/item-${x.id}`}><Icon name="play" />Sit now</Link>
            <Link className="btn" {...look}><Icon name="gyan" />Preview it first</Link>
            {!taking.has(x) && <button className="btn" onClick={() => taking.add(x)}>{taking.word(x)}</button>}
            <button className="btn" onClick={() => whenIn(() => dayOpen() && setPick(true), 'Sign in to add it to your day')}>{followOf(plan) === 'sadhana' ? 'Add to my sadhana' : 'Add to my day'}</button>
            <button className="btn" onClick={() => whenIn(adjust, 'Sign in to make it yours')}>{body.breath ? 'Set my own ratio' : hasNaam(body) ? 'Choose my naam' : 'Make it mine'}</button>
          </div>}
          {admin && !taking.seq && <Link className="text" to={`/yog/browse?edit=${x.id}`}>Change this practice</Link>}
          {!taking.seq && taking.has(x) && <p className="taken"><Icon name="check" />In your practices. {taking.drop(x) && <button type="button" onClick={taking.drop(x)}>Take it out</button>}</p>}
        </div>
      </div>
      {body.how.length > 0 && (
        <section className="how">
          <h2>How it is done</h2>
          <ol>{body.how.map((h, i) => <li key={i}>{h}</li>)}</ol>
        </section>
      )}
      {body.care && <section className="care"><h2>Take care</h2><p>{body.care}</p></section>}
      {pick && <PraharDialog title="In which part of your day?" onPick={add} onClose={() => setPick(false)} />}
    </div>
  );
}
