import { useState } from 'react';
import { Link } from 'react-router';
import { addDays } from '../../../shared/day.js';
import { LEVELS, PATHS, bestStreak, dayScore, growth, streak } from '../../../shared/track.js';
import { TABS } from '../content.js';
import { changeDay, changePlan, useSession, useToday } from '../lib/session.js';
import { Empty, Note, Waiting } from '../ui/bits.jsx';

const dateOf = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export const dayName = (key, today) =>
  key === today ? 'Today' : key === addDays(today, -1) ? 'Yesterday' : dateOf(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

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

function Chart({ days, today, path, pick, onPick }) {
  const keys = Array.from({ length: 28 }, (_, i) => addDays(today, i - 27));
  return (
    <div className="chart" role="group" aria-label="The last 28 days">
      {keys.map((k) => {
        const s = dayScore(days[k], path);
        return (
          <button key={k} aria-pressed={pick === k} onClick={() => onPick(k)} aria-label={`${dayName(k, today)}, ${s == null ? 'nothing marked' : `${s}%`}`}>
            <i className={s == null ? 'none' : ''} style={{ '--v': s == null ? 0 : Math.max(4, s) }} />
          </button>
        );
      })}
    </div>
  );
}

export function Streaks({ path }) {
  const { days, plan } = useSession();
  const { key } = useToday();
  const each = plan.streak === 'each';
  const paths = each && path ? [path] : PATHS;
  const n = streak(days, key, paths);
  const best = bestStreak(days, paths);
  const name = path && TABS.find((t) => t.id === path).name;
  const keptToday = paths.every((p) => Object.values(days[key]?.[p] || {}).some((v) => v > 0));
  return (
    <section className="streak">
      <p className="num"><b>{n}</b> {n === 1 ? 'day' : 'days'}</p>
      <div>
        <h2>{each && path ? `${name} in a row` : 'All three in a row'}</h2>
        <p className="mut">
          {keptToday ? 'Today is in it.' : n ? 'Show up today and it goes on.' : 'It begins the day you show up.'}{best > n ? ` Your longest is ${best}.` : ''}
        </p>
        {path && (
          <div className="choice" role="group" aria-label="What the streak counts">
            <button aria-pressed={!each} onClick={() => changePlan((p) => ({ ...p, streak: 'three' }))}>All three <small>recommended</small></button>
            <button aria-pressed={each} onClick={() => changePlan((p) => ({ ...p, streak: 'each' }))}>Each path by itself</button>
          </div>
        )}
      </div>
    </section>
  );
}

export default function Track({ tab }) {
  const s = useSession();
  const { plan, days } = s;
  const { key } = useToday();
  const [pick, setPick] = useState(null);
  if (s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem)) return <Waiting />;
  if (s.auth !== 'in') {
    return <Empty title="Watch yourself grow" to={`/${tab}/browse`} act="Find something to begin with">Mark each day by level, write one honest line, and be a little better than yesterday. It starts with the first thing you choose.</Empty>;
  }
  const at = pick || key;
  const score = (d) => dayScore(d, tab);
  const g = growth(days, key, score);
  const [title, text] = words(g);
  const seen = days[at] || {};
  const mine = tab === 'yog' ? plan.yog.filter((x) => x.seq) : plan[tab];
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
        {(g.now != null || g.before != null) && (
          <dl>
            <div className="was"><dt>Last time</dt><dd>{g.before ?? '–'}{g.before != null && <small>%</small>}</dd></div>
            <div><dt>Today</dt><dd>{g.now ?? '–'}{g.now != null && <small>%</small>}</dd></div>
          </dl>
        )}
      </section>

      <section>
        <h2>Your last 28 days</h2>
        <Chart days={days} today={key} path={tab} pick={at} onPick={(k) => setPick(k === key ? null : k)} />
        <p className="chart-at"><b>{dayName(at, key)}</b><span>{score(seen) == null ? 'Nothing marked' : `${score(seen)}%`}</span></p>
        {sat.length > 0 && <p className="mut">Sat: {sat.map((x) => `${x.name}, ${Math.max(1, Math.round(x.sec / 60))} min`).join('; ')}</p>}
      </section>

      <section>
        <h2>{at === key ? 'Today’s note' : `Note, ${dayName(at, key)}`}</h2>
        <p className="mut">Only you can read this. {at === key ? 'It will meet you tomorrow morning.' : ''}</p>
        <Notes key={at} path={tab} dayKey={at} />
      </section>

      <Streaks path={tab} />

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
