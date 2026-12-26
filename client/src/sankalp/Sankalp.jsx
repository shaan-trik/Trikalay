import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { addDays, dateKey } from '../../../shared/day.js';
import { LENGTHS, LONGEST, earlier, lastDay, lastOfMonths, lengthOf, litDays, sankalpOf, stateOf } from '../../../shared/sankalp.js';
import { PATHS } from '../../../shared/track.js';
import { TABS } from '../content.js';
import { beginToday, bringIn, changeDates, draft, dropIt, endIt, takeIt } from '../lib/sankalp.js';
import { useSession, whenIn } from '../lib/session.js';
import { Back, Waiting } from '../ui/bits.jsx';
import { Num, Pick } from '../ui/numbers.jsx';
import { Lights, daysWord, fullDate, pathsName, shortDate, useSankalp, whenWord } from './bits.jsx';

const nameOf = (id) => TABS.find((t) => t.id === id).name;
const ALL = PATHS;
// Each level holds the one before it. The words say what the step up brings.
const levelsFor = (path) =>
  [
    { paths: [path], name: path === 'yog' ? 'The base' : 'By itself', about: { yog: 'Your practice, every day.', charya: 'How you live, every day.', gyan: 'What you carry in mind, every day.' }[path] },
    path !== 'gyan' && { paths: ['yog', 'charya'], name: 'Better', about: 'You practise, and you live it for the rest of the day.' },
    { paths: ALL, name: 'The whole path', about: 'You know it, practise it and live it.', best: true },
  ].filter(Boolean);
const isMade = (plan, p) => (p === 'yog' ? plan.yog.some((x) => x.seq) : plan[p].length > 0);
const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

function Lamps({ paths }) {
  return <span className="lamps" aria-hidden="true">{PATHS.map((p) => <i key={p} className={`t-${p}${paths.includes(p) ? ' on' : ''}`} />)}</span>;
}

// How long: a known number, or one's own in days or months.
const lastFrom = (from, { n, unit }) => (unit === 'months' ? lastOfMonths(from, n) : lastDay(from, n));
function Long({ value, onChange, least = 1 }) {
  const own = value.own;
  const months = value.unit === 'months';
  return (
    <>
      <Pick
        label="" value={own ? 'own' : value.n}
        options={[...LENGTHS.filter((n) => n >= least).map((n) => ({ id: n, name: `${n} days` })), { id: 'own', name: 'My own' }]}
        onPick={(id) => onChange(id === 'own' ? { ...value, own: true } : { n: id, unit: 'days' })}
      />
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
  const [when, setWhen] = useState(kept && kept.when.from >= key ? kept.when : { from: addDays(key, 1) });
  const from = when.from < key ? key : when.from; // the page stayed open past the end of a day
  const last = lastFrom(from, long);
  const missing = paths.filter((p) => !isMade(plan, p));
  const others = PATHS.filter((p) => p !== path).map((p) => sankalpOf(plan, p, key)).filter((x) => x.state === 'on' || x.state === 'soon');
  const running = [...new Map(others.map((x) => [x.v.id, x])).values()];
  const ends = running.filter((x) => x.v.paths.some((p) => paths.includes(p)));
  const begin = () =>
    whenIn(() => {
      takeIt({ paths, from, to: last, ...(from === key && { at: min }) }, key);
      draft.set(null);
      go(`/${path}/abhyas`);
    }, 'Sign in to take your sankalp');
  const choose = (p) => {
    draft.set({ path, paths, long, when });
    go(`/${p}/customise`);
  };
  return (
    <div className="desk vow">
      <Back to={`/${path}/abhyas`}>{nameOf(path)}</Back>
      <header className="vow-head">
        <Lamps paths={paths} />
        <h1>Take your sankalp</h1>
        <p className="sub">A promise to yourself, for the days you choose. Nothing is asked of you before it begins.</p>
      </header>
      {running.map(({ v }) => (
        <section key={v.id} className="joinin">
          <div><b>Your {pathsName(v.paths)} sankalp is {stateOf(v, key) === 'on' ? 'going on' : 'set'}</b><p className="mut">Bring {nameOf(path)} into it, until {shortDate(v.to)}. The days you have lived stay lit.</p></div>
          {isMade(plan, path)
            ? <button className="btn main" onClick={() => { bringIn(v, path, key, `${nameOf(path)} is in your sankalp`); draft.set(null); go(`/${path}/abhyas`); }}>Bring {nameOf(path)} in</button>
            : <button className="btn" onClick={() => choose(path)}>Choose your {nameOf(path)}</button>}
        </section>
      ))}
      <section>
        <h2>What do you take on?</h2>
        <div className="steps3" role="radiogroup" aria-label="What do you take on?">
          {levelsFor(path).map((l) => (
            <button key={l.name} type="button" role="radio" aria-checked={same(paths, l.paths)} onClick={() => setPaths(l.paths)}>
              <Lamps paths={l.paths} />
              <span><b>{pathsName(l.paths)}</b><small>{l.about}</small></span>
              <em>{l.name}{l.best && <small>recommended</small>}</em>
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2>For how long?</h2>
        <Long value={long} onChange={setLong} />
      </section>
      <section>
        <h2>When does it begin?</h2>
        <When value={when} today={key} onChange={setWhen} />
        {from === key && <p className="mut">What your day held before this moment is not asked of you.</p>}
      </section>
      <section className="vow-end">
        <p className="vow-says">{from === key ? 'From today' : from === addDays(key, 1) ? `From tomorrow, ${fullDate(from)},` : `From ${fullDate(from)}`} to {fullDate(last)}. {daysWord(lengthOf({ from, to: last }))}.</p>
        {ends.map(({ v }) => <p key={v.id} className="mut">Your {pathsName(v.paths)} sankalp ends when this one begins. Its days stay in your record.</p>)}
        {missing.length ? (
          <>
            <p>Your {missing.map(nameOf).join(' and ')} {missing.length > 1 ? 'are' : 'is'} not chosen yet. Your choices here will wait for you.</p>
            <button className="btn main" onClick={() => choose(missing[0])}>Choose your {nameOf(missing[0])}</button>
          </>
        ) : <button className="btn main" onClick={begin}>I take this sankalp</button>}
      </section>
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
      <Long value={long} onChange={setLong} least={least} />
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
  const out = PATHS.filter((p) => !v.paths.includes(p));
  const next = (plan.sankalps || []).find((x) => x !== v && !x.ended && x.from > key && x.paths.includes(path));
  const past = earlier(plan, path, key);
  const back = () => go(`/${path}/abhyas`);
  return (
    <div className="desk vow">
      <Back to={`/${path}/abhyas`}>{nameOf(path)}</Back>
      <header className="vow-head">
        <Lamps paths={v.paths} />
        <h1>{state === 'on' ? `Day ${at} of ${n}` : `Begins ${whenWord(v.from, key)}`}</h1>
        <p className="sub">{pathsName(v.paths)}, {fullDate(v.from)} to {fullDate(v.to)}.</p>
      </header>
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
      {out.length > 0 && (
        <section>
          <h2>Take one more path along</h2>
          <ul className="lines-list">
            {out.map((p) => {
              const own = sankalpOf(plan, p, key);
              const has = own.state === 'on' || own.state === 'soon';
              return (
                <li key={p} className={`t-${p}`}>
                  <p><b>{nameOf(p)}</b><small>{!isMade(plan, p) ? 'Not chosen yet' : has ? 'Its own sankalp closes, and it continues here' : `Joins ${state === 'on' ? 'from today' : 'from day 1'}, and your days stay as they are`}</small></p>
                  {isMade(plan, p) ? <button className="btn" onClick={() => bringIn(v, p, key, `${nameOf(p)} is in your sankalp`)}>Bring it in</button> : <Link className="btn" to={`/${p}/customise`}>Choose it</Link>}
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
