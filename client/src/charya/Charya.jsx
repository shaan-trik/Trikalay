import { useState } from 'react';
import { Link } from 'react-router';
import Icon from '../Icon.jsx';
import { mark, markMany, newId } from '../lib/marks.js';
import { useItem } from '../lib/library.js';
import { changePlan, useSession, useToday, whenIn } from '../lib/session.js';
import { DayLine, Gate, useSankalp } from '../sankalp/bits.jsx';
import Yesterday from '../ui/Yesterday.jsx';
import { Empty, Head, Levels, Waiting, toast } from '../ui/bits.jsx';
import { groupsOf, viewsOf, withCore } from './layout.js';

const MAX_CORE = 5;
const setsOf = (rules) => {
  const out = new Map();
  for (const r of rules) {
    const k = r.set || 'own';
    if (!out.has(k)) out.set(k, { id: k, name: r.set ? r.setName : 'Your own rules', rules: [] });
    out.get(k).rules.push(r);
  }
  return [...out.values()];
};

function Rule({ r, day, dayKey }) {
  return (
    <li>
      <b>{r.name}</b>
      {(r.text || r.ask) && <p>{r.text || r.ask}</p>}
      <Levels label={r.name} value={day.charya?.[r.id]} onChange={(v) => mark(dayKey, 'charya', r.id, v)} />
    </li>
  );
}

// A large set such as Samay, seen through the layout the person chose for it.
function Large({ set, day, dayKey }) {
  const { plan } = useSession();
  const { data } = useItem(set.id);
  if (!data) return <ul className="rules">{set.rules.map((r) => <Rule key={r.id} r={r} day={day} dayKey={dayKey} />)}</ul>;
  const views = viewsOf(data.body);
  const at = Math.min(plan.layouts?.[set.id] ?? 0, Math.max(0, views.length - 1));
  const by = new Map(set.rules.map((r) => [r.id.slice(set.id.length + 1), r]));
  const groups = groupsOf(data.body, views[at], new Set(by.keys()));
  return (
    <>
      {groups.map((g, i) => {
        const ids = [...new Set(g.parts.flatMap((p) => p.rules.map((r) => by.get(r.id).id)))];
        const left = ids.filter((id) => day.charya?.[id] == null);
        const body = g.parts.map((p, j) => (
          <div key={j}>
            {p.name && <h4>{p.name}</h4>}
            {p.ask && <p className="ask">{p.ask}</p>}
            <ul className="rules">{p.rules.map((r) => <Rule key={r.id} r={by.get(r.id)} day={day} dayKey={dayKey} />)}</ul>
          </div>
        ));
        if (!g.name) return <div key={i}>{body}</div>;
        return (
          <details key={i} className="group">
            <summary><b>{g.name}</b><small>{left.length ? `${ids.length - left.length} of ${ids.length}` : 'All marked'}</small></summary>
            {g.about && <p className="mut">{g.about}</p>}
            {body}
            {left.length > 1 && <button className="btn" onClick={() => markMany(dayKey, 'charya', left, 3)}>Mark the other {left.length} as Fully</button>}
          </details>
        );
      })}
    </>
  );
}

export function CharyaAbhyas() {
  const s = useSession();
  const { plan } = s;
  const { key, day } = useToday();
  const [focus, setFocus] = useState(0);
  const vow = useSankalp('charya');
  if (s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem)) return <Waiting />;
  if (!plan.charya.length) {
    return (
      <Empty title="Choose what you will live by" to="/charya/customise" act="Choose my first rule">
        One rule that matters to you, kept with open eyes, changes more than twenty you forget.
      </Empty>
    );
  }
  if (vow.state !== 'on') {
    return (
      <div className="desk">
        <Gate path="charya" s={vow} ready="Your rules are ready" />
        {setsOf(plan.charya).map((set) => (
          <section key={set.id}>
            <h2>{set.name}</h2>
            <ul className="lines-list">{set.rules.map((r) => <li key={r.id}><p>{r.name}</p></li>)}</ul>
          </section>
        ))}
      </div>
    );
  }
  const core = plan.charya.filter((r) => r.core);
  const heart = core.length ? core : plan.charya.length > MAX_CORE ? [] : plan.charya;
  const at = Math.min(focus, heart.length - 1);
  const now = heart[at];
  const others = plan.charya.filter((r) => !heart.includes(r));
  return (
    <div className="desk wide">
      <DayLine path="charya" />
      <Yesterday path="charya" />
      {!now && (
        <Head title="Which rules do you forget most?" action={null}>Choose 3 to 5 as your core, and they will stand here in front of you all day. <Link className="text" to="/charya/customise">Choose my core</Link></Head>
      )}
      {now && <section className="core" aria-label="Your core rules">
        <p>Before you act, remember</p>
        <h1 key={now.id}>{now.name}</h1>
        {(now.ask || now.text) && <p className="ask">{now.ask || now.text}</p>}
        <Levels big label={now.name} value={day.charya?.[now.id]} onChange={(v) => { mark(key, 'charya', now.id, v); }} />
        {heart.length > 1 && (
          <ol className="core-list">
            {heart.map((r, i) => (
              <li key={r.id}><button aria-current={i === at ? 'true' : undefined} onClick={() => setFocus(i)}><span>{r.name}</span>{day.charya?.[r.id] != null && <Icon name="check" />}</button></li>
            ))}
          </ol>
        )}
      </section>}
      {setsOf(others).map((set) => (
        <section key={set.id} className="set">
          <h2>{set.name}</h2>
          {set.id !== 'own' && set.rules.length > 7
            ? <Large set={set} day={day} dayKey={key} />
            : <ul className="rules">{set.rules.map((r) => <Rule key={r.id} r={r} day={day} dayKey={key} />)}</ul>}
        </section>
      ))}
      <Link className="btn end" to="/charya/track">Close the day with a note</Link>
    </div>
  );
}

const IDEAS = ['No phone while I eat', 'In bed by 10:30', 'One day a week without sugar', 'I don’t answer in anger', 'Ten minutes of walking'];

export function CharyaCustomise() {
  const s = useSession();
  const { plan } = s;
  const [own, setOwn] = useState('');
  if (s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem)) return <Waiting />;
  const cores = plan.charya.filter((r) => r.core).length;
  const add = (name) => whenIn(() => changePlan((p) => ({ ...p, charya: withCore(p.charya, [{ id: newId(), name }]) })), 'Sign in to live by this');
  const drop = (ids, text) => {
    const before = plan.charya;
    changePlan((p) => ({ ...p, charya: p.charya.filter((r) => !ids.includes(r.id)) }));
    toast(text, () => changePlan((p) => ({ ...p, charya: before })));
  };
  const star = (r) => {
    if (!r.core && cores >= MAX_CORE) return toast(`${MAX_CORE} core rules is the most. Take one out first.`);
    changePlan((p) => ({ ...p, charya: p.charya.map((y) => (y.id === r.id ? { ...y, core: !y.core } : y)) }));
  };
  const free = IDEAS.filter((x) => !plan.charya.some((r) => r.name === x));
  return (
    <div className="desk">
      <Head title="Choose what you live by">Mark 3 to 5 as core. Those stand in front of you all day.</Head>
      <section>
        <h2>Write your own rule</h2>
        <form className="inline" onSubmit={(e) => { e.preventDefault(); if (own.trim()) { add(own.trim()); setOwn(''); } }}>
          <input value={own} onChange={(e) => setOwn(e.target.value)} maxLength={120} placeholder="I speak softly at home" aria-label="Your own rule" />
          <button className="btn main" disabled={!own.trim()}>Add</button>
        </form>
        {plan.charya.length < 3 && <div className="ideas">{free.map((x) => <button key={x} onClick={() => add(x)}><Icon name="plus" />{x}</button>)}</div>}
      </section>
      {setsOf(plan.charya).map((set) => (
        <section key={set.id}>
          <div className="row-head"><h2>{set.name}</h2>{set.id !== 'own' && <button className="text" onClick={() => drop(set.rules.map((r) => r.id), `${set.name} put down`)}>Put all down</button>}</div>
          <ul className="lines-list">
            {set.rules.map((r) => (
              <li key={r.id}>
                <p>{r.name}</p>
                <button className={`core-btn${r.core ? ' on' : ''}`} aria-pressed={!!r.core} onClick={() => star(r)}>Core</button>
                <button className="icon-btn" onClick={() => drop([r.id], 'Rule put down')} aria-label={`Put down: ${r.name}`}><Icon name="close" /></button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Link className="btn" to="/charya/browse">Look through ready-made sets</Link>
    </div>
  );
}
