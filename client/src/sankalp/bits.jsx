// The sankalp as the other pages show it: which day it is, and the way to begin one.
import { Link } from 'react-router';
import { addDays, clock, onDay } from '../../../shared/day.js';
import { followOf } from '../../../shared/only.js';
import { askedOn, gapOf, isLit, lengthOf, litDays, sankalpOf } from '../../../shared/sankalp.js';
import { PATHS, showedUp } from '../../../shared/track.js';
import { TABS } from '../content.js';
import Icon from '../Icon.jsx';
import { beginToday } from '../lib/sankalp.js';
import { useSession, useToday } from '../lib/session.js';

const nameOf = (id) => TABS.find((t) => t.id === id).name;
export const pathsName = (paths) => PATHS.filter((p) => paths.includes(p)).map(nameOf).join(' + ');
export const daysWord = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const dateOf = (key) => new Date(`${key}T12:00`);
export const shortDate = (key) => dateOf(key).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(dateOf(key).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
export const fullDate = (key) => dateOf(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
export const whenWord = (key, today) => (key === today ? 'today' : key === addDays(today, 1) ? 'tomorrow' : `on ${fullDate(key)}`);
export const pageOf = (path) => `/sankalp/${path}`;

// In a few words, for a path that is chosen but not being lived yet.
export function stands(plan, path, key) {
  const { v, state } = sankalpOf(plan, path, key);
  return { none: 'Not begun yet', soon: v && `Begins ${whenWord(v.from, key)}`, over: 'Complete', on: '' }[state];
}

export function useSankalp(path) {
  const { plan, days } = useSession();
  const { key, min, day } = useToday();
  const { v, state } = sankalpOf(plan, path, key);
  return { v, state, key, min, day, days, plan, n: v ? lengthOf(v) : 0, at: v ? gapOf(v.from, key) + 1 : 0, lit: v ? litDays(v, days, key) : 0 };
}

// "Day 6 of 21", at the top of each Abhyas. With more than one path in it, each path shows whether it is lived today.
export function DayLine({ path }) {
  const { v, state, key, day, n, at } = useSankalp(path);
  if (state !== 'on') return null;
  const asked = askedOn(v, key);
  return (
    <div className="dayline">
      <Link to={pageOf(path)} aria-label={`Day ${at} of ${n}. Open your sankalp`}>
        <b>{v.trial ? 'Trial, day' : 'Day'} {at}</b> of {n}{v.trial && v.to === key && '. How does it feel?'}<Icon name="next" />
      </Link>
      {asked.length > 1 && (
        <ul>
          {asked.map((p) => (
            <li key={p} className={`t-${p}${showedUp(day, p) ? ' on' : ''}`}><Link to={`/${p}/abhyas`} aria-label={`${nameOf(p)}, ${showedUp(day, p) ? 'lived today' : 'still open today'}`}><i />{nameOf(p)}</Link></li>
          ))}
        </ul>
      )}
    </div>
  );
}

// The words and buttons while no sankalp is going on. Yog puts the words inside its circle.
export function waitingWords({ v, state, key, n, lit, plan }) {
  if (state === 'soon') return [`Begins ${whenWord(v.from, key)}`, `Day 1 of ${n}`, `Your day opens at ${clock(onDay(plan.starts[0], plan.starts))}`];
  if (state === 'over') return [v.trial ? 'Your trial is complete' : 'Your sankalp is complete', `${lit} of ${daysWord(n)}`, lit === n ? 'Every day lit' : 'lived and lit'];
  return [followOf(plan) === 'sadhana' ? 'Your sadhana is ready' : 'Your day is ready', 'Not begun yet', 'Nothing counts until you begin'];
}
export function WaitingActs({ path, s }) {
  if (s.state === 'soon') {
    return (
      <>
        <button className="btn" onClick={() => beginToday(s)}>Begin today</button>
        <Link className="btn" to={pageOf(path)}>Change it</Link>
      </>
    );
  }
  return <Link className="btn main" to={pageOf(path)}>{s.state === 'over' ? (s.v.trial ? 'Go on, or change it' : 'Take your next sankalp') : 'Take your sankalp'}</Link>;
}
export function Gate({ path, s, ready }) {
  const [when, title, text] = waitingWords(s);
  return (
    <section className="gate">
      <p>{s.state === 'none' ? ready : when}</p>
      <h1>{title}</h1>
      {s.state !== 'soon' && <p className="sub">{text}{s.state === 'none' ? '. Choose for how long, and from which day.' : '.'}</p>}
      <div className="act"><WaitingActs path={path} s={s} /></div>
    </section>
  );
}

// Every day of it as a light. How bright a light is says how many of its paths were lived.
export function Lights({ v, days, today }) {
  const n = lengthOf(v);
  const lit = litDays(v, days, today);
  return (
    <div className={`lights${n > 120 ? ' many' : ''}`} role="img" aria-label={`${lit} of ${daysWord(n)} lit`}>
      {Array.from({ length: n }, (_, i) => {
        const k = addDays(v.from, i);
        const asked = askedOn(v, k);
        const part = asked.filter((p) => showedUp(days[k], p)).length / asked.length;
        return <i key={k} title={fullDate(k)} className={`${isLit(v, days, k) ? 'lit' : k > today ? 'ahead' : ''}${k === today ? ' today' : ''}`} style={part > 0 && part < 1 ? { '--part': part } : undefined} />;
      })}
    </div>
  );
}
