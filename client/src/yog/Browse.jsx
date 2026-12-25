import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { KINDS, ratioText } from '../../../shared/breath.js';
import { PRAHARS, praharAt } from '../../../shared/day.js';
import { Dialog } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { useItem, useLibrary } from '../lib/library.js';
import { changePlan, useSession, useToday, whenIn } from '../lib/session.js';
import Cover from '../ui/Cover.jsx';
import { Locked, PrivateShelf } from '../ui/Private.jsx';
import { Back, Broken, Empty, Waiting, toast } from '../ui/bits.jsx';
import { addToDay, newSequence, saveSequence, seqLength, stepOf } from './sequences.js';

const kindName = (id) => KINDS.find((k) => k.id === id)?.name;

export function YogBrowse() {
  const { data, error, retry } = useLibrary();
  const [kind, setKind] = useState('all');
  if (error) return <Broken error={error} retry={retry} />;
  if (!data) return <Waiting />;
  const all = data.items.filter((x) => x.area === 'yog');
  const kinds = KINDS.filter((k) => all.some((x) => x.kind === k.id));
  const lead = all[0];
  const shown = kinds.filter((k) => kind === 'all' || kind === k.id);
  if (!lead) return <><Empty title="The first practices are on their way">You can already build your own under Customise.</Empty><PrivateShelf area="yog" library={data} what="practices" /></>;
  return (
    <div className="browse">
      <section className="lead">
        <Cover item={lead} />
        <div>
          {lead.sa && <p className="sa" lang="sa">{lead.sa}</p>}
          <h1>{lead.title}</h1>
          <p className="sub">{lead.summary}</p>
          <div className="act">
            <Link className="btn main" to={`/sit/item-${lead.id}`}><Icon name="play" />Sit now, {lead.minutes} min</Link>
            <Link className="btn" to={`/yog/browse/${lead.id}`}>How it is done</Link>
          </div>
        </div>
      </section>
      {kinds.length > 1 && (
        <div className="choice" role="group" aria-label="Show">
          <button aria-pressed={kind === 'all'} onClick={() => setKind('all')}>Everything</button>
          {kinds.map((k) => <button key={k.id} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.name}</button>)}
        </div>
      )}
      {shown.map((k) => (
        <section key={k.id} className="shelf">
          <h2>{k.name} <small>{k.about}</small></h2>
          <div className="row">
            {all.filter((x) => x.kind === k.id).map((x) => (
              <Link key={x.id} to={`/yog/browse/${x.id}`} className="card">
                <span className="pic"><Cover item={x} /></span>
                <b>{x.title}</b>
                <small>{x.minutes} min{x.breath ? `, ${ratioText(x.breath.ratio)}` : ''}</small>
              </Link>
            ))}
          </div>
        </section>
      ))}
      <PrivateShelf area="yog" library={data} what="practices" />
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

export function YogItem({ id }) {
  const { data: x, error, retry } = useItem(id);
  const { data: library } = useLibrary();
  const { plan } = useSession();
  const go = useNavigate();
  const [pick, setPick] = useState(false);
  if (error?.status === 403) return <Locked error={error} library={library} />;
  if (error) return <Broken error={error} retry={retry} />;
  if (!x) return <Waiting />;
  const { body } = x;
  const mine = plan.sequences.find((s) => s.steps.length === 1 && s.steps[0].from === x.id);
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
  return (
    <div className="item practice">
      <Back to="/yog/browse">All of Yog</Back>
      <div className="split">
        <figure><Cover item={x} /></figure>
        <div>
          {x.sa && <p className="sa" lang="sa">{x.sa}</p>}
          <h1>{x.title}</h1>
          <p className="by">{[kindName(body.kind), `${x.minutes} min`, body.breath && `${body.breath.ratio.filter(Boolean).join('-')}, ${body.breath.rounds} rounds`].filter(Boolean).join(', ')}</p>
          {x.summary && <p className="sub">{x.summary}</p>}
          <div className="act">
            <Link className="btn main" to={`/sit/item-${x.id}`}><Icon name="play" />Sit now</Link>
            <button className="btn" onClick={() => whenIn(() => setPick(true), 'Sign in to add it to your day')}>Add to my day</button>
            <button className="btn" onClick={() => whenIn(adjust, 'Sign in to make it yours')}>{body.breath ? 'Set my own ratio' : 'Set my own length'}</button>
          </div>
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
