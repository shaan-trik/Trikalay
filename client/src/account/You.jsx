import { useEffect, useState, useSyncExternalStore } from 'react';
import Figure from '../Figure.jsx';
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

export default function You() {
  const { status, user, synced, accounts } = useSyncExternalStore(subscribe, getState);
  useEffect(() => void start(), []);
  const inside = status === 'in';
  const since = user?.since && new Date(user.since).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return (
    <div className="stage you">
      <section className="hero">
        <p className="tag">{inside && since ? `With Trikalay since ${since}` : 'You'}</p>
        <h1>{inside ? user.name : 'Enter your sadhana'}</h1>
        <p className="sub">{inside ? user.email : 'Sign in to keep your practice, your streak and your journal together on every device.'}</p>
      </section>
      <div className="desk">
        {status === 'loading' && <p className="mut" role="status">Opening…</p>}
        {status === 'closed' && <p className="mut">Accounts are being built. Signing in will open here soon.</p>}
        {status === 'unreachable' && (
          <p className="mut" role="alert">Trikalay can’t be reached right now. <button className="quiet" onClick={start}>Try again</button></p>
        )}
        {status === 'out' && <Out accounts={accounts} />}
        {inside && <Account user={user} synced={synced} accounts={accounts} />}
      </div>
      <Figure name="you" />
    </div>
  );
}
