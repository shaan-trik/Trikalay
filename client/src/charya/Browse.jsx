import { useState } from 'react';
import { Link } from 'react-router';
import Icon from '../Icon.jsx';
import { useItem, useLibrary } from '../lib/library.js';
import { changePlan, useSession, whenIn } from '../lib/session.js';
import Cover from '../ui/Cover.jsx';
import { ForPractice, Locked, LockedCard, SamayanFoot, forThem } from '../ui/Samayan.jsx';
import { Back, Broken, Empty, Waiting, toast } from '../ui/bits.jsx';
import { entryOf, groupsOf, ruleId, viewsOf, withCore } from './layout.js';

export function CharyaBrowse() {
  const { data, error, retry } = useLibrary();
  if (error) return <Broken error={error} retry={retry} />;
  if (!data) return <Waiting />;
  const all = data.items.filter((x) => x.area === 'charya');
  const shut = data.locked.filter((x) => x.area === 'charya');
  const topics = [...new Set([...all, ...shut].map((x) => x.topic || 'More to explore'))];
  return (
    <div className="browse">
      <ForPractice />
      <header className="head pad"><div><h1>Find a way to live</h1><p className="sub">Take a whole set, or only the one rule that speaks to you.</p></div></header>
      {!topics.length && <Empty title="The first sets are on their way" to="/charya/customise" act="Write your own rule">You don’t need them to begin.</Empty>}
      {topics.map((t) => (
        <section key={t} className="shelf">
          <h2>{t}</h2>
          <div className="row">
            {all.filter((x) => (x.topic || 'More to explore') === t).map((x) => (
              <Link key={x.id} to={`/charya/browse/${x.id}`} className="card">
                <span className="pic"><Cover item={x} /></span>
                <b>{x.title}</b>
                <small>{x.rules} rules{forThem(x)}</small>
              </Link>
            ))}
            {shut.filter((x) => (x.topic || 'More to explore') === t).map((x) => <LockedCard key={x.id} item={x} />)}
          </div>
        </section>
      ))}
      <SamayanFoot count={shut.length} />
    </div>
  );
}

export function CharyaItem({ id }) {
  const { data: x, error, retry } = useItem(id);
  const { plan } = useSession();
  const [seen, setSeen] = useState(null);
  if (error?.status === 403) return <Locked error={error} />;
  if (error) return <Broken error={error} retry={retry} />;
  if (!x) return <Waiting />;
  const views = viewsOf(x.body);
  const used = Math.min(plan.layouts?.[id] ?? 0, Math.max(0, views.length - 1));
  const at = seen ?? used;
  const mine = new Set(plan.charya.map((r) => r.id));
  const has = (r) => mine.has(ruleId(id, r));
  const count = x.body.rules.filter(has).length;
  const add = (rules) => whenIn(() => {
    const added = [];
    changePlan((p) => {
      const known = new Set(p.charya.map((r) => r.id));
      const fresh = rules.map((r) => entryOf(x, r)).filter((r) => !known.has(r.id));
      added.push(...fresh.map((r) => r.id));
      return { ...p, charya: x.body.rules.length > 7 ? [...p.charya, ...fresh] : withCore(p.charya, fresh) };
    });
    if (rules.length > 1) toast(`${added.length} rules are yours to live`, () => changePlan((p) => ({ ...p, charya: p.charya.filter((r) => !added.includes(r.id)) })));
  }, 'Sign in to live by this');
  const drop = (r) => changePlan((p) => ({ ...p, charya: p.charya.filter((y) => y.id !== ruleId(id, r)) }));
  return (
    <div className="item conduct">
      <Back to="/charya/browse">All of Charya</Back>
      <div className="split">
        <figure><Cover item={x} /></figure>
        <div>
          {x.sa && <p className="sa" lang="sa">{x.sa}</p>}
          <h1>{x.title}</h1>
          <p className="sub">{x.summary}</p>
          <div className="act">
            {count === x.body.rules.length
              ? <Link className="btn main" to="/charya/abhyas">You live by this. Open Abhyas</Link>
              : <button className="btn main" onClick={() => add(x.body.rules)}>Take all {x.body.rules.length} rules</button>}
          </div>
          {count > 0 && count < x.body.rules.length && <p className="mut">You have taken {count} of {x.body.rules.length}.</p>}
        </div>
      </div>
      {views.length > 1 && (
        <div className="views">
          <div className="choice wrap" role="group" aria-label="Ways to see these rules">
            {views.map((v, i) => <button key={v.name} aria-pressed={at === i} onClick={() => setSeen(i)}>{v.name}</button>)}
          </div>
          {views[at].about && <p className="sub">{views[at].about}</p>}
          {at !== used && count > 0 && <button className="btn" onClick={() => { changePlan((p) => ({ ...p, layouts: { ...p.layouts, [id]: at } })); toast(`Your Abhyas now shows ${views[at].name}`); }}>Use this in my Abhyas</button>}
        </div>
      )}
      {groupsOf(x.body, views[at]).map((g, i) => (
        <section key={i} className="ruleset">
          {g.name && <h2>{g.name}</h2>}
          {g.about && <p className="mut">{g.about}</p>}
          {g.parts.map((p, j) => (
            <div key={j}>
              {p.name && <h3>{p.name}</h3>}
              {p.ask && <p className="ask">{p.ask}</p>}
              <ul>
                {p.rules.map((r) => (
                  <li key={r.id}>
                    <div><b>{r.name}</b>{r.text && <p>{r.text}</p>}</div>
                    <button className={`icon-btn${has(r) ? ' on' : ''}`} aria-pressed={has(r)} onClick={() => (has(r) ? drop(r) : add([r]))} aria-label={has(r) ? `Put down: ${r.name}` : `Take: ${r.name}`}><Icon name={has(r) ? 'check' : 'plus'} /></button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
