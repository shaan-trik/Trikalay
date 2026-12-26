import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router';
import { addDays } from '../../../shared/day.js';
import { dayScore } from '../../../shared/track.js';
import { TABS } from '../content.js';
import { useLibrary } from '../lib/library.js';
import { changeDay, changePlan, openAccounts, useSession, useToday } from '../lib/session.js';
import { Standings, dayName } from '../track/Track.jsx';
import { stands } from '../sankalp/bits.jsx';
import { GroupLine } from '../ui/Private.jsx';
import { Note } from '../ui/bits.jsx';
import Account, { AccountList } from './Account.jsx';
import SignIn from './SignIn.jsx';
import { getState, start, subscribe } from './accounts.js';

function Out({ accounts }) {
  const [again, setAgain] = useState('');
  return (
    <>
      {accounts.length > 0 && (
        <section className="account">
          <h2>Continue as</h2>
          <AccountList accounts={accounts} onExpired={setAgain} />
        </section>
      )}
      {again && <p className="problem" role="alert">Please sign in to {again} again.</p>}
      <SignIn key={again} email={again} />
    </>
  );
}

// Three arcs around one centre: how fully each path was lived today.
function Tracker() {
  const { plan } = useSession();
  const { day, key } = useToday();
  return (
    <section className="tracker">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {TABS.map((t, i) => {
          const r = 88 - i * 22;
          const c = 2 * Math.PI * r;
          return (
            <g key={t.id} className={`t-${t.id}`} transform="rotate(-90 100 100)" fill="none" strokeWidth="13" strokeLinecap="round">
              <circle cx="100" cy="100" r={r} stroke="var(--accent)" strokeOpacity=".16" />
              {dayScore(day, t.id) > 0 && <circle className="arc" cx="100" cy="100" r={r} stroke="var(--accent)" strokeDasharray={`${(c * dayScore(day, t.id)) / 100} ${c}`} />}
            </g>
          );
        })}
      </svg>
      <ul>
        {TABS.map((t) => {
          const v = dayScore(day, t.id);
          return <li key={t.id} className={`t-${t.id}`}><Link to={plan[t.id].length ? `/${t.id}/track` : `/${t.id}`}><b>{t.name}</b><span>{v == null ? (plan[t.id].length ? stands(plan, t.id, key) || 'Not marked yet' : 'Nothing chosen yet') : `${v}%`}</span></Link></li>;
        })}
      </ul>
    </section>
  );
}

function Journal() {
  const { days } = useSession();
  const { key } = useToday();
  const [n, setN] = useState(7);
  const past = Object.keys(days).filter((k) => k < key && (days[k].journal || Object.values(days[k].notes || {}).some((x) => x.slip || x.better))).sort().reverse();
  return (
    <section>
      <h2>Journal</h2>
      <Note key={key} rows={4} max={8000} label="Today" hint="What moved in you today?" value={days[key]?.journal} onSave={(v) => changeDay(key, (d) => ({ ...d, journal: v }))} />
      <ul className="journal">
        {past.slice(0, n).map((k) => (
          <li key={k}>
            <h3>{dayName(k, key)}</h3>
            {days[k].journal && <p>{days[k].journal}</p>}
            {TABS.map((t) => {
              const x = days[k].notes?.[t.id];
              return (x?.slip || x?.better) && <p key={t.id} className={`t-${t.id}`}><b>{t.name}</b> {[x.slip, x.better].filter(Boolean).join(' ')}</p>;
            })}
          </li>
        ))}
      </ul>
      {past.length > n && <button className="btn" onClick={() => setN(n + 14)}>Earlier days</button>}
      {!past.length && days[addDays(key, -1)] && <p className="mut">Your notes from each path gather here too.</p>}
    </section>
  );
}

function Inside({ user, synced, accounts }) {
  const { plan, me, ready } = useSession();
  const { data } = useLibrary();
  return (
    <>
      {ready && (
        <>
          <Tracker />
          <Standings />
          <section>
            <h2>Why I do this</h2>
            <Note rows={3} label="In your own words. You will need it on the days you don’t feel like it." hint="I want my children to grow up with a calm father." value={plan.why} onSave={(why) => changePlan((p) => ({ ...p, why }))} />
          </section>
          <Journal />
          {data && (
            <section className="private">
              <h2>Private sadhana</h2>
              <p>Given only to those who have received it. Ask, and it opens once an admin has confirmed you.</p>
              <ul>{data.groups.map((g) => <GroupLine key={g.id} group={g} />)}</ul>
            </section>
          )}
          {me.admin && <section><h2>Admin</h2><p className="mut">Upload and post, confirm sadhaks, and choose who else is an admin.</p><Link className="btn main" to="/admin">Open admin</Link></section>}
        </>
      )}
      <Account user={user} synced={synced} accounts={accounts} />
      <section className="makers">
        <h2>The makers</h2>
        <p className="mut">Trikalay is made by Shaan Trik, for anyone who wants to live their sadhana.</p>
      </section>
    </>
  );
}

export default function You() {
  const { status, user, synced, accounts } = useSyncExternalStore(subscribe, getState);
  useEffect(() => void openAccounts(), []);
  const inside = status === 'in';
  const since = user?.since && new Date(user.since).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return (
    <div className={`desk you${inside ? '' : ' out'}`}>
      <header className="head">
        <div>
          <h1>{inside ? user.name : 'Enter your sadhana'}</h1>
          <p className="sub">{inside ? (since ? `With Trikalay since ${since}` : user.email) : 'Sign in to keep your practice, your sankalp and your journal together on every device.'}</p>
        </div>
      </header>
      {status === 'loading' && <p className="mut" role="status">Opening…</p>}
      {status === 'closed' && <p className="mut">Signing in is not open yet. Everything in Browse is.</p>}
      {status === 'unreachable' && <p className="mut" role="alert">Trikalay can’t be reached right now. <button className="text" onClick={start}>Try again</button></p>}
      {status === 'out' && <Out accounts={accounts} />}
      {inside && <Inside user={user} synced={synced} accounts={accounts} />}
    </div>
  );
}
