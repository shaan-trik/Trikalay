import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { PRAHARS, addDays, basePlan, clock, dateKey, lasting } from '../../../shared/day.js';
import { LENGTHS, LONGEST, earlier, lastDay, lastOfMonths, lengthOf, litDays, sankalpOf, stateOf } from '../../../shared/sankalp.js';
import { PATHS } from '../../../shared/track.js';
import { followOf, sitsOf } from '../../../shared/only.js';
import { plansIn, usingOf } from '../../../shared/plans.js';
import { TABS } from '../content.js';
import Icon from '../Icon.jsx';
import { beginToday, bringIn, changeDates, draft, dropIt, endIt, takeIt } from '../lib/sankalp.js';
import { useSession, whenIn } from '../lib/session.js';
import { Back, Waiting } from '../ui/bits.jsx';
import { PlansDialog } from '../yog/Plans.jsx';
import { Num, Pick } from '../ui/numbers.jsx';
import { Lights, daysWord, fullDate, pathsName, shortDate, useSankalp, whenWord } from './bits.jsx';

const nameOf = (id) => TABS.find((t) => t.id === id).name;
const named = (paths) => new Intl.ListFormat('en-GB').format(paths.map(nameOf));
const ALL = PATHS;
// Each level holds the one before it. The words say what the step up brings.
const levelsFor = (path) =>
  [
    { paths: [path], name: path === 'yog' ? 'The base' : 'By itself', about: { yog: 'Your practice, every day.', charya: 'How you live, every day.', gyan: 'What you carry in mind, every day.' }[path] },
    path !== 'gyan' && { paths: ['yog', 'charya'], name: 'Better', about: 'You practise, and you live it for the rest of the day.' },
    { paths: ALL, name: 'The whole path', about: 'You know it, practise it and live it.', best: true },
  ].filter(Boolean);
const isMade = (plan, p) => (p === 'yog' ? sitsOf(plan).length > 0 : plan[p].length > 0);
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

function Lamps({ paths }) {
  return <span className="lamps" aria-hidden="true">{PATHS.map((p) => <i key={p} className={`t-${p}${paths.includes(p) ? ' on' : ''}`} />)}</span>;
}

// What exactly each path holds: the practices of the day, the lines carried, the rules lived by.
function holds(plan, p) {
  if (p === 'gyan') return plan.gyan.map((x) => ({ id: x.id, name: x.name }));
  if (p === 'charya') return plan.charya.toSorted((a, b) => !!b.core - !!a.core).map((x) => ({ id: x.id, name: x.name, note: x.core && 'Core' }));
  if (followOf(plan) === 'sadhana') return sitsOf(plan).map((x) => ({ id: x.id, name: x.name, note: `${PRAHARS[x.prahar].name}, ${lasting(x.dur)}` }));
  return basePlan(plan.yog, plan.starts).filter((x) => x.seq).map((x) => ({ id: x.id, name: x.name, note: `${clock(x.start)}, ${lasting(x.dur)}` }));
}
const inShort = (list) => `${list.slice(0, 2).map((x) => x.name).join(', ')}${list.length > 2 ? `, and ${list.length - 2} more` : ''}`;
const FEW = 5;
const WORDS = {
  gyan: { what: 'The lines you carry', none: 'Choose at least one line to carry through the day.', make: 'Write or choose a line' },
  yog: { what: 'Your sadhana, every day', none: 'Put at least one practice in your day.', make: 'Make my routine' },
  charya: { what: 'The rules you live by', none: 'Choose at least one rule to live by.', make: 'Write or choose a rule' },
};
function Holds({ path, plan, onGo }) {
  const [all, setAll] = useState(false);
  const [plans, setPlans] = useState(false);
  const list = holds(plan, path);
  const w = WORDS[path];
  const only = followOf(plan) === 'sadhana';
  const others = path === 'yog' && !only ? plan.yog.length - list.length : 0;
  return (
    <li className={`holds t-${path}${list.length ? '' : ' empty-path'}`}>
      <header>
        <div><h3>{nameOf(path)}</h3><small>{list.length ? w.what : 'Not chosen yet'}</small></div>
        {list.length > 0 && <Link className="text" to={`/${path}/customise`} onClick={() => onGo()}>Change</Link>}
      </header>
      {list.length > 0 ? (
        <>
          {path === 'yog' && !only && plansIn(plan).length > 1 && <button className="plan-pick" onClick={() => setPlans(true)}>{usingOf(plan).name}<Icon name="down" /></button>}
          <ul>{(all ? list : list.slice(0, FEW)).map((x) => <li key={x.id}><span>{x.name}</span>{x.note && <small>{x.note}</small>}</li>)}</ul>
          {list.length > FEW && <button className="text" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${list.length}`}</button>}
          {others > 0 && <p className="mut">And {others} other {others === 1 ? 'thing' : 'things'} in your day, which {others === 1 ? 'is' : 'are'} not counted.</p>}
        </>
      ) : (
        <>
          <p>{w.none}</p>
          <div className="act">
            <Link className="btn main" to={`/${path}/customise`} onClick={() => onGo()}>{w.make}</Link>
            <Link className="btn" to={`/${path}/browse`} onClick={() => onGo()}>Look in Browse</Link>
          </div>
        </>
      )}
      {plans && <PlansDialog make={false} onClose={() => setPlans(false)} />}
    </li>
  );
}

// How long: a known number, or one's own in days or months.
const TRIAL = [1, 3, 7];
const lastFrom = (from, { n, unit, to }) => (to ? (to < from ? from : to) : unit === 'months' ? lastOfMonths(from, n) : lastDay(from, n));
function Long({ value, onChange, least = 1, trial, from }) {
  const own = value.own;
  const months = value.unit === 'months';
  return (
    <>
      {trial && <Pick label="Try it first" value={value.trial ? value.n : null} options={TRIAL.map((n) => ({ id: n, name: daysWord(n) }))} onPick={(n) => onChange({ n, unit: 'days', trial: true })} />}
      <Pick
        label={trial ? 'Or take it fully' : ''} value={value.trial ? null : value.to ? 'to' : own ? 'own' : value.n}
        options={[...LENGTHS.filter((n) => n >= least && !(trial && TRIAL.includes(n))).map((n) => ({ id: n, name: `${n} days` })), { id: 'to', name: 'Until a date' }, { id: 'own', name: 'My own' }]}
        onPick={(id) => onChange(id === 'own' ? { n: value.n, unit: value.unit || 'days', own: true } : id === 'to' ? { n: value.n, unit: 'days', to: lastFrom(from, value) } : { n: id, unit: 'days' })}
      />
      {value.trial && <p className="mut">A small one, to see how it sits in your day. When it ends you choose whether to go longer.</p>}
      {value.to && (
        <label className="field date"><span>The last day</span>
          <input type="date" value={value.to} min={lastDay(from, least)} max={addDays(from, LONGEST - 1)} onChange={(e) => e.target.value >= lastDay(from, least) && e.target.value <= addDays(from, LONGEST - 1) && onChange({ ...value, to: e.target.value })} />
        </label>
      )}
      {own && (
        <Num label="My own length" value={value.n} min={months ? 1 : least} max={months ? 12 : LONGEST} onChange={(n) => onChange({ ...value, n })}>
          <select aria-label="Days or months" value={value.unit} onChange={(e) => onChange({ own: true, unit: e.target.value, n: e.target.value === 'months' ? 1 : Math.max(21, least) })}>
            <option value="days">days</option>
            <option value="months">months</option>
          </select>
        </Num>
      )}
    </>
  );
}
function When({ value, today, onChange }) {
  const tomorrow = addDays(today, 1);
  const own = value.own || (value.from !== today && value.from !== tomorrow);
  return (
    <>
      <Pick
        label="" value={own ? 'own' : value.from}
        options={[{ id: today, name: 'Today' }, { id: tomorrow, name: 'Tomorrow' }, { id: 'own', name: 'Another day' }]}
        onPick={(id) => onChange(id === 'own' ? { from: value.from, own: true } : { from: id })}
      />
      {own && (
        <label className="field date"><span>The first day</span>
          <input type="date" value={value.from} min={today} max={addDays(today, LONGEST)} onChange={(e) => e.target.value >= today && e.target.value <= addDays(today, LONGEST) && onChange({ from: e.target.value, own: true })} />
        </label>
      )}
    </>
  );
}

function Take({ path, s }) {
  const { plan, key, min } = s;
  const go = useNavigate();
  const [kept] = useState(() => {
    const d = draft.get();
    return d?.path === path ? d : null;
  });
  const [paths, setPaths] = useState(kept?.paths || ALL);
  const [long, setLong] = useState(kept?.long || { n: 21, unit: 'days' });
  const [when, setWhen] = useState(kept?.when?.from >= key ? kept.when : { from: addDays(key, 1) });
  const from = when.from < key ? key : when.from; // the page stayed open past the end of a day
  const tried = s.state === 'over' && s.v.trial ? s.v : null;
  const last = lastFrom(from, long);
  const missing = paths.filter((p) => !isMade(plan, p));
  const others = PATHS.filter((p) => p !== path).map((p) => sankalpOf(plan, p, key)).filter((x) => x.state === 'on' || x.state === 'soon');
  const running = [...new Map(others.map((x) => [x.v.id, x])).values()];
  const ends = running.filter((x) => x.v.paths.some((p) => paths.includes(p)));
  const begin = () =>
    whenIn(() => {
      takeIt({ paths, from, to: last, ...(long.trial && { trial: true }), ...(from === key && { at: min }) }, key);
      draft.set(null);
      go(`/${path}/abhyas`);
    }, 'Sign in to take your sankalp');
  const hold = () => draft.set({ path, paths, long, when });
  return (
    <div className="desk vow">
      <Back to={`/${path}/abhyas`}>{nameOf(path)}</Back>
      <header className="vow-head">
        <Lamps paths={paths} />
        <h1>Take your sankalp</h1>
        <p className="sub">A promise to yourself, for the days you choose. Nothing is asked of you before it begins.</p>
      </header>
      {tried && (
        <section className="joinin">
          <div><b>You tried it for {daysWord(s.n)}, and lived {s.lit}</b><p className="mut">If it sat well in your day, go longer. If it was too much, make it lighter first.</p></div>
          <Link className="btn" to={`/${path}/customise`} onClick={hold}>Make it lighter</Link>
        </section>
      )}
      {running.map(({ v }) => (
        <section key={v.id} className="joinin">
          <div><b>Your {pathsName(v.paths)} sankalp is {stateOf(v, key) === 'on' ? 'going on' : 'set'}</b><p className="mut">Bring {nameOf(path)} into it, until {shortDate(v.to)}. The days you have lived stay lit.</p>{isMade(plan, path) && <p>{inShort(holds(plan, path))}</p>}</div>
          {isMade(plan, path)
            ? <button className="btn main" onClick={() => { bringIn(v, path, key, `${nameOf(path)} is in your sankalp`); draft.set(null); go(`/${path}/abhyas`); }}>Bring {nameOf(path)} in</button>
            : <Link className="btn" to={`/${path}/customise`} onClick={hold}>{WORDS[path].make}</Link>}
        </section>
      ))}
      <section>
        <h2>What do you take on?</h2>
        <div className="steps3" role="radiogroup" aria-label="What do you take on?">
          {levelsFor(path).map((l) => (
            <button key={l.name} type="button" role="radio" aria-checked={same(paths, l.paths)} onClick={() => setPaths(l.paths)}>
              <Lamps paths={l.paths} />
              <span><b>{pathsName(l.paths)}</b><small>{l.about}</small>{l.paths.some((p) => !isMade(plan, p)) && <small className="not-yet">{named(l.paths.filter((p) => !isMade(plan, p)))} not chosen yet</small>}</span>
              <em>{l.name}{l.best && <small>recommended</small>}</em>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2>{missing.length ? `First, choose your ${named(missing)}` : 'This is what you take on'}</h2>
        {missing.length > 0 && <p className="mut first">A sankalp needs something to live. What you choose here waits for you while you do it.</p>}
        <ul className="holdings">{[...missing, ...paths.filter((p) => !missing.includes(p))].map((p) => <Holds key={p} path={p} plan={plan} onGo={hold} />)}</ul>
      </section>
      {!missing.length && (
        <>
          <section>
            <h2>For how long?</h2>
            <Long trial value={long} onChange={setLong} from={from} />
          </section>
          <section>
            <h2>When does it begin?</h2>
            <When value={when} today={key} onChange={setWhen} />
            {from === key && <p className="mut">What your day held before this moment is not asked of you.</p>}
          </section>
          <section className="vow-end">
            <p className="vow-says">{from === key ? 'From today' : from === addDays(key, 1) ? `From tomorrow, ${fullDate(from)},` : `From ${fullDate(from)}`} to {fullDate(last)}. {daysWord(lengthOf({ from, to: last }))}.</p>
            {ends.map(({ v }) => <p key={v.id} className="mut">Your {pathsName(v.paths)} sankalp ends when this one begins. Its days stay in your record.</p>)}
            <button className="btn main" onClick={begin}>I take this sankalp</button>
          </section>
        </>
      )}
    </div>
  );
}

function Dates({ v, state, today, onClose }) {
  const [when, setWhen] = useState({ from: v.from });
  const n = lengthOf(v);
  const [long, setLong] = useState(LENGTHS.includes(n) ? { n, unit: 'days' } : { n, unit: 'days', own: true });
  const from = state === 'soon' && when.from > today ? when.from : state === 'soon' ? addDays(today, 1) : v.from;
  const least = state === 'on' ? lengthOf({ from: v.from, to: today }) : 1;
  const last = lastFrom(from, long);
  return (
    <section className="vow-dates">
      <h2>For how long?</h2>
      <Long value={long} onChange={setLong} least={least} from={from} />
      {state === 'soon' && (
        <label className="field date"><span>The first day</span>
          <input type="date" value={from} min={addDays(today, 1)} max={addDays(today, LONGEST)} onChange={(e) => e.target.value > today && e.target.value <= addDays(today, LONGEST) && setWhen({ from: e.target.value })} />
        </label>
      )}
      <p className="vow-says">{fullDate(from)} to {fullDate(last)}.</p>
      {last < today && <p className="mut">The last day can’t be before today.</p>}
      <div className="act">
        <button className="btn main" disabled={last < today} onClick={() => { changeDates(v, { ...(state === 'soon' && { from }), to: last }); onClose(); }}>Keep these days</button>
        <button className="btn" onClick={onClose}>Leave it as it was</button>
      </div>
    </section>
  );
}

function Standing({ path, s }) {
  const { v, state, key, days, plan, n, at, lit } = s;
  const go = useNavigate();
  const [dates, setDates] = useState(false);
  useEffect(() => draft.set(null), []);
  const out = PATHS.filter((p) => !v.paths.includes(p));
  const next = (plan.sankalps || []).find((x) => x !== v && !x.ended && x.from > key && x.paths.includes(path));
  const past = earlier(plan, path, key);
  const back = () => go(`/${path}/abhyas`);
  return (
    <div className="desk vow">
      <Back to={`/${path}/abhyas`}>{nameOf(path)}</Back>
      <header className="vow-head">
        <Lamps paths={v.paths} />
        <h1>{state === 'on' ? `${v.trial ? 'Trial, day' : 'Day'} ${at} of ${n}` : `Begins ${whenWord(v.from, key)}`}</h1>
        <p className="sub">{pathsName(v.paths)}, {fullDate(v.from)} to {fullDate(v.to)}.</p>
      </header>
      {v.trial && state === 'on' && v.to === key && !next && (
        <section className="joinin">
          <div><b>The last day of your trial</b><p className="mut">How did it sit in your day? If it felt right, the longer one can begin tomorrow.</p></div>
          <div className="chips">{LENGTHS.filter((d) => !TRIAL.includes(d)).map((d) => <button key={d} type="button" onClick={() => takeIt({ paths: v.paths, from: addDays(key, 1), to: lastDay(addDays(key, 1), d) }, key)}>{d} days</button>)}</div>
        </section>
      )}
      {next && <p className="mut">Your next sankalp, {pathsName(next.paths)}, begins {whenWord(next.from, key)}. This one goes on until then. <button className="text" onClick={() => dropIt(next, 'Your next sankalp is put down')}>Put it down</button></p>}
      <section>
        {state === 'on' && <h2>{lit} {lit === 1 ? 'day' : 'days'} lit</h2>}
        <Lights v={v} days={days} today={key} />
        <p className="mut">{v.paths.length > 1 ? 'A day is lit when every path in it was lived.' : 'A day is lit when you showed up.'} A day you miss stays dark, and your sankalp goes on.</p>
      </section>
      {dates ? <Dates v={v} state={state} today={key} onClose={() => setDates(false)} /> : (
        <div className="act">
          {state === 'soon' && <button className="btn main" onClick={() => { beginToday(s); back(); }}>Begin today instead</button>}
          <button className="btn" onClick={() => setDates(true)}>Change the days</button>
        </div>
      )}
      <section>
        <h2>What you live</h2>
        <ul className="holdings">{v.paths.map((p) => <Holds key={p} path={p} plan={plan} onGo={() => draft.set({ path })} />)}</ul>
      </section>
      {out.length > 0 && (
        <section>
          <h2>Take one more path along</h2>
          <ul className="lines-list">
            {out.map((p) => {
              const own = sankalpOf(plan, p, key);
              const has = own.state === 'on' || own.state === 'soon';
              return (
                <li key={p} className={`t-${p}`}>
                  <p><b>{nameOf(p)}</b>{isMade(plan, p) && <span>{inShort(holds(plan, p))}</span>}<small>{!isMade(plan, p) ? 'Not chosen yet' : has ? 'Its own sankalp closes, and it continues here' : `Joins ${state === 'on' ? 'from today' : 'from day 1'}, and your days stay as they are`}</small></p>
                  {isMade(plan, p) ? <button className="btn" onClick={() => bringIn(v, p, key, `${nameOf(p)} is in your sankalp`)}>Bring it in</button> : <Link className="btn" to={`/${p}/customise`} onClick={() => draft.set({ path })}>Choose it</Link>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {past.length > 0 && <Earlier list={past} days={days} />}
      <div className="vow-away">
        {state === 'on' && <button className="text" onClick={() => { endIt(v, key); back(); }}>End it here</button>}
        <button className="text" onClick={() => { dropIt(v, state === 'on' ? 'Your sankalp is deleted. What you marked each day stays.' : 'Your sankalp is put down'); back(); }}>{state === 'on' ? 'Delete it' : 'Put it down'}</button>
      </div>
    </div>
  );
}

export function Earlier({ list, days }) {
  const today = dateKey(new Date());
  return (
    <section>
      <h2>Earlier</h2>
      <ul className="lines-list">
        {list.map((v) => {
          const lit = litDays(v, days, today);
          return <li key={v.id}><p><b>{pathsName(v.paths)}</b><small>{shortDate(v.from)} to {shortDate(v.to)}</small></p><span>{lit} of {daysWord(lengthOf(v))}</span></li>;
        })}
      </ul>
    </section>
  );
}

export default function Sankalp({ path }) {
  const { auth, ready, problem } = useSession();
  const s = useSankalp(path);
  if (auth === 'starting' || (auth === 'in' && !ready && !problem)) return <Waiting />;
  return s.state === 'on' || s.state === 'soon' ? <Standing path={path} s={s} /> : <Take path={path} s={s} />;
}
