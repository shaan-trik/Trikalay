import { useEffect, useState, useSyncExternalStore } from 'react';
import SignIn from '../account/SignIn.jsx';
import { getState, start, subscribe } from '../account/accounts.js';
import { Dialog } from '../account/ui.jsx';
import { closeGate, openAccounts, useSession } from '../lib/session.js';

// Browsing is open to all. Signing in is asked only when there is something to keep, and then that thing is done.
export default function Gate() {
  const s = useSession();
  const { status } = useSyncExternalStore(subscribe, getState);
  const [begun] = useState(s.gate);
  useEffect(() => void openAccounts(), []);
  const ready = s.auth === 'in' && s.ready;
  useEffect(() => {
    if (!ready) return;
    begun.action();
    closeGate();
  }, [ready]);
  return (
    <Dialog title={begun.why || 'Sign in to keep this'} onClose={closeGate}>
      {s.auth === 'in' ? (
        <p role="status">{s.problem ? 'We can’t reach your saved account right now. Please try again in a little while.' : 'Opening your sadhana…'}</p>
      ) : (
        <>
          <p>{begun.about || 'It stays with you on every device, and only you can see it.'}</p>
          {status === 'loading' && <p role="status">Opening…</p>}
          {status === 'closed' && <p>Signing in is not open yet.</p>}
          {status === 'unreachable' && <p role="alert">Trikalay can’t be reached right now. <button className="text" onClick={start}>Try again</button></p>}
          {status === 'out' && <SignIn />}
        </>
      )}
      <button className="quiet" onClick={closeGate}>Not now</button>
    </Dialog>
  );
}
