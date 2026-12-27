import { useState } from 'react';
import { Link } from 'react-router';
import { addDays } from '../../../shared/day.js';
import { allSits } from '../../../shared/only.js';
import { LEVELS, PATHS, dayScore, growth } from '../../../shared/track.js';
import { earlier, isLit, lengthOf, litDays, sankalpOf } from '../../../shared/sankalp.js';
import { Lights, daysWord, pageOf, pathsName, shortDate, useSankalp, whenWord } from '../sankalp/bits.jsx';
import { changeDay, useSession, useToday } from '../lib/session.js';
import { Empty, Note, Waiting } from '../ui/bits.jsx';

const dateOf = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export const dayName = (key, today) =>
  key === today ? 'Today' : key === addDays(today, -1) ? 'Yesterday' : dateOf(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

const WAITING = {
  none: () => ['Your growth begins with your sankalp', 'Take one, and each day you live shows here.'],
  soon: ({ v, key }) => [`Your first day is ${whenWord(v.from, key).replace('on ', '')}`, 'From then on, each day you live shows here.'],
  over: ({ lit, n }) => [`You lived ${lit} of ${daysWord(n)}`, 'Rest in it for a moment. Then take the next one.'],
};
// What the comparison means, in words. A lower day is met kindly and points to one thing to do.
function words({ now, before, change }) {
  if (now == null && before == null) return ['Your first mark is waiting', 'Mark one thing in Abhyas, and your growth begins to show here.'];
  if (now == null) return ['Today is still open', `Your last marked day was ${before}%. One small step is enough to go past it.`];
  if (change == null) return ['You have begun', 'Tomorrow there will be a yesterday to be better than.'];
  if (change > 0) return ['Better than yesterday', `${change} points above your last marked day.`];
  if (change === 0) return [now === 100 ? 'Fully, again' : 'As steady as yesterday', 'Steady is how it grows.'];
  return ['A quieter day', 'Note what pulled you away. That is what tomorrow needs to know.'];
}

export function Notes({ path, dayKey }) {
  const { days } = useSession();
  const n = days[dayKey]?.notes?.[path] || {};
  const save = (k) => (v) => changeDay(dayKey, (d) => ({ ...d, notes: { ...d.notes, [path]: { ...d.notes?.[path], [k]: v.trim() } } }));
  return (
    <div className="notes" key={dayKey}>
      <Note label="Where did I slip, and why?" hint="I checked the phone right after sitting, because it was next to me." value={n.slip} onSave={save('slip')} />
      <Note label="What got better?" hint="I noticed the anger before I spoke." value={n.better} onSave={save('better')} />
    </div>
  );
}

function Chart({ keys, days, today, path, pick, onPick }) {
  return (
    <div className="chart" role="group" aria-label="Your days">
      {keys.map((k) => {
        const s = dayScore(days[k], path);
        return (
          <button key={k} disabled={k > today} aria-pressed={pick === k} onClick={() => onPick(k)} aria-label={`${dayName(k, today)}, ${s == null ? 'nothing marked' : `${s}%`}`}>
            <i className={s == null ? 'none' : ''} style={{ '--v': s == null ? 0 : Math.max(4, s) }} />
          </button>
        );
      })}
    </div>
  );
}

// Where the sankalp of a path stands. Without a path: every sankalp the person is in.
function One({ path }) {
  const s = useSankalp(path);
  const { v, state, key, days, n, at, lit } = s;
  const live = state === 'on' || state === 'soon';
  const past = earlier(s.plan, path, key).slice(0, 5);
  return (
    <section className="streak">
      {state === 'none' ? <p className="num"><b>–</b></p> : <p className="num"><b>{state === 'over' ? lit : state === 'on' ? at : n}</b> {state === 'soon' ? 'days' : `of ${n}`}</p>}
      <div>
        <h2>{state === 'none' ? 'No sankalp yet' : state === 'over' ? 'Your sankalp is complete' : `Your ${pathsName(v.paths)} sankalp`}</h2>
        <p className="mut">
          {state === 'none' && 'Your days begin to count when you take one.'}
          {state === 'soon' && `Begins ${whenWord(v.from, key)}.`}
          {state === 'on' && `${daysWord(lit)} lit so far. ${isLit(v, days, key) ? 'Today is one of them.' : 'Today is still open.'}`}
          {state === 'over' && `${daysWord(lit)} lit, ${shortDate(v.from)} to ${shortDate(v.to)}.`}
        </p>
        {state !== 'none' && <Lights v={v} days={days} today={key} />}
        {!live && past.length > 0 && <p className="mut">Before this: {past.map((x) => `${pathsName(x.paths)}, ${litDays(x, days, key)} of ${daysWord(lengthOf(x))}`).join('; ')}.</p>}
        <Link className="btn" to={pageOf(path)}>{live ? 'Open your sankalp' : state === 'over' ? 'Take your next sankalp' : 'Take your sankalp'}</Link>
      </div>
    </section>
  );
}
export function Standings({ path }) {
  const { plan } = useSession();
  const { key } = useToday();
  if (path) return <One path={path} />;
  const seen = new Set();
  const each = PATHS.filter((p) => {
    const { v } = sankalpOf(plan, p, key);
    return v && !seen.has(v.id) && seen.add(v.id);
  });
  return (each.length ? each : ['yog']).map((p) => <One key={p} path={p} />);
}

export default function Track({ tab }) {
  const s = useSession();
  const { plan, days } = s;
  const { key } = useToday();
  const [pick, setPick] = useState(null);
  const vow = useSankalp(tab);
  if (s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem)) return <Waiting />;
  if (s.auth !== 'in') {
    return <Empty title="Watch yourself grow" to={`/${tab}/browse`} act="Find something to begin with">Mark each day by level, write one honest line, and be a little better than yesterday. It starts with the first thing you choose.</Empty>;
  }
  const at = pick || key;
  const score = (d) => dayScore(d, tab);
  const g = growth(days, key, score);
  const on = vow.state === 'on';
  const [title, text] = on ? words(g) : WAITING[vow.state](vow);
  // While a sankalp goes on, the chart holds its days. Before and after, simply the last four weeks.
  const first = on && vow.v.from > addDays(key, -27) ? vow.v.from : addDays(key, -27);
  const keys = Array.from({ length: 28 }, (_, i) => addDays(first, i)).filter((k) => !on || k <= vow.v.to || k <= key);
  const any = on || keys.some((k) => score(days[k]) != null);
  const seen = days[at] || {};
  const mine = tab === 'yog' ? allSits(plan) : plan[tab];
  const week = Array.from({ length: 7 }, (_, i) => addDays(key, i - 6));
  const rows = mine.filter((x) => week.some((k) => days[k]?.[tab]?.[x.id] != null));
  const sat = tab === 'yog' ? seen.sat || [] : [];
  return (
    <div className="desk wide track">
      <section className="grow">
        <div>
          <h1>{title}</h1>
          <p className="sub">{text}</p>
        </div>
        {on && (g.now != null || g.before != null) && (
          <dl>
            <div className="was"><dt>Last time</dt><dd>{g.before ?? '–'}{g.before != null && <small>%</small>}</dd></div>
            <div><dt>Today</dt><dd>{g.now ?? '–'}{g.now != null && <small>%</small>}</dd></div>
          </dl>
        )}
      </section>

      <Standings path={tab} />

      {any && <section>
        <h2>{on && first === vow.v.from ? 'The days of your sankalp' : 'Your last 28 days'}</h2>
        <Chart keys={keys} days={days} today={key} path={tab} pick={at} onPick={(k) => setPick(k === key ? null : k)} />
        <p className="chart-at"><b>{dayName(at, key)}</b><span>{score(seen) == null ? 'Nothing marked' : `${score(seen)}%`}</span></p>
        {sat.length > 0 && <p className="mut">Sat: {sat.map((x) => `${x.name}, ${Math.max(1, Math.round(x.sec / 60))} min`).join('; ')}</p>}
      </section>}

      <section>
        <h2>{at === key ? 'Today’s note' : `Note, ${dayName(at, key)}`}</h2>
        <p className="mut">Only you can read this. {at === key ? 'It will meet you tomorrow morning.' : ''}</p>
        <Notes key={at} path={tab} dayKey={at} />
      </section>

      {rows.length > 0 && (
        <section>
          <h2>This week, one by one</h2>
          <div className="weekgrid" role="table" aria-label="This week">
            <div role="row"><span role="columnheader" />{week.map((k) => <small key={k} role="columnheader">{dateOf(k).toLocaleDateString(undefined, { weekday: 'narrow' })}</small>)}</div>
            {rows.map((x) => (
              <div role="row" key={x.id}>
                <span role="rowheader">{x.name}</span>
                {week.map((k) => {
                  const v = days[k]?.[tab]?.[x.id];
                  return <i key={k} role="cell" className={v == null ? '' : `v${v}`} aria-label={v == null ? 'Not marked' : LEVELS[v].name} title={v == null ? 'Not marked' : LEVELS[v].name} />;
                })}
              </div>
            ))}
          </div>
          <p className="legend">{LEVELS.map((l) => <span key={l.v}><i className={`v${l.v}`} />{l.name}</span>)}</p>
        </section>
      )}
      {!mine.length && <Link className="btn main" to={`/${tab}/customise`}>Choose what to live</Link>}
    </div>
  );
}
