import { useState } from 'react';
import { deleteAccount, refreshVerified, resetPassword, sendVerification, signOutHere, switchTo, sync } from './accounts.js';
import SignIn from './SignIn.jsx';
import { Dialog, Field, Problem, useAction } from './ui.jsx';

function Verify({ email }) {
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  return (
    <div className="notice">
      <p><b>Confirm your email.</b> Open the link we sent to {email}. Check spam too.</p>
      {note && <p className="good" role="status">{note}</p>}
      {error && <Problem>{error}</Problem>}
      <div className="links">
        <button disabled={busy} onClick={() => run(async () => { if (!(await refreshVerified())) setNote('Not confirmed yet.'); })}>I have confirmed it</button>
        <button disabled={busy} onClick={() => run(async () => { await sendVerification(); setNote('Sent again.'); })}>Send it again</button>
      </div>
    </div>
  );
}

function NameDialog({ user, onClose }) {
  const [name, setName] = useState(user.name);
  const { busy, error, run } = useAction();
  return (
    <Dialog title="Your name" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); run(async () => { await sync(name.trim()); onClose(); }); }}>
        <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} pattern=".*\S.*" title="Your name" autoComplete="name" required />
        {error && <Problem>{error}</Problem>}
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn main" disabled={busy}>Save</button>
        </div>
      </form>
    </Dialog>
  );
}

function DeleteDialog({ user, onClose }) {
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const { busy, error, run } = useAction();
  return (
    <Dialog title="Delete your account?" onClose={onClose}>
      <p>This removes {user.email} and everything Trikalay has saved for it. It can’t be undone.</p>
      <form onSubmit={(e) => { e.preventDefault(); run(() => deleteAccount(password)); }}>
        {user.password
          ? <Field label="Your password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          : <p>Google will ask you to confirm it’s you.</p>}
        <Field label="Type DELETE to confirm" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" autoCapitalize="characters" required />
        {error && <Problem>{error}</Problem>}
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Keep my account</button>
          <button className="btn danger" disabled={busy || word.trim() !== 'DELETE'}>{busy ? 'Deleting…' : 'Delete account'}</button>
        </div>
      </form>
    </Dialog>
  );
}

export function AccountList({ accounts, currentUid, onExpired }) {
  const { busy, error, run } = useAction();
  return (
    <>
      <ul className="accounts">
        {accounts.map((a) => (
          <li key={a.uid}>
            <button className="who" disabled={busy || a.uid === currentUid} onClick={() => run(async () => { if (!(await switchTo(a.uid))) onExpired(a.email); })}>
              <b>{a.name}</b>
              <span>{a.email}</span>
            </button>
            {a.uid === currentUid
              ? <span className="current">Using now</span>
              : <button className="quiet" disabled={busy} onClick={() => run(() => signOutHere(a.uid))} aria-label={`Sign out ${a.email}`}>Sign out</button>}
          </li>
        ))}
      </ul>
      {error && <Problem>{error}</Problem>}
    </>
  );
}

export default function Account({ user, synced, accounts }) {
  const [open, setOpen] = useState(null); // name | delete | { add: email }
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  const close = () => setOpen(null);
  return (
    <div className="account">
      {!synced && (
        <div className="notice">
          <p><b>We can’t reach your saved account right now.</b> You are signed in, but changes won’t be saved.</p>
          <div className="links"><button disabled={busy} onClick={() => run(() => sync())}>Try again</button></div>
        </div>
      )}
      {!user.verified && <Verify key={user.uid} email={user.email} />}

      <section>
        <h2>Accounts on this device</h2>
        <AccountList accounts={accounts} currentUid={user.uid} onExpired={(email) => setOpen({ add: email })} />
        <button className="quiet" onClick={() => setOpen({ add: '' })}>Add another account</button>
      </section>

      <section>
        <h2>Your account</h2>
        <ul className="rows">
          <li><button onClick={() => setOpen('name')}>Change name</button></li>
          {user.password && <li><button disabled={busy} onClick={() => run(async () => { await resetPassword(user.email); setNote(`A link to change your password is on its way to ${user.email}.`); })}>Change password</button></li>}
          <li><button disabled={busy} onClick={() => run(() => signOutHere(user.uid))}>Sign out</button></li>
          <li><button className="red" onClick={() => setOpen('delete')}>Delete account</button></li>
        </ul>
        {note && <p className="good" role="status">{note}</p>}
        {error && <Problem>{error}</Problem>}
      </section>

      {open === 'name' && <NameDialog user={user} onClose={close} />}
      {open === 'delete' && <DeleteDialog user={user} onClose={close} />}
      {open?.add !== undefined && (
        <Dialog title={open.add ? 'Please sign in again' : 'Add an account'} onClose={close}>
          <SignIn email={open.add} onDone={close} />
          <button className="quiet" onClick={close}>Cancel</button>
        </Dialog>
      )}
    </div>
  );
}
