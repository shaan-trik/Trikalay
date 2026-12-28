// Some practices are only for S-Turn Samayans. Everyone sees that they are there; they open once Shaan has approved the person.
import { useState } from 'react';
import { Dialog, Field, Problem } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { askToBeSamayan, askUpgrade, closeUpgrade, useSession } from '../lib/session.js';
import Cover from './Cover.jsx';

export const SAMAYAN = 'sturn';
export const forThem = (x) => (x.groups?.includes(SAMAYAN) ? ', for Samayans' : '');
export const isSamayan = (me) => me.admin || me.groups.includes(SAMAYAN);
const WAITING = 'Your request is with Shaan. If something has to be asked, you will get an email.';

// Shown over whatever page the person is on, so signing in on the way does not lose it.
export default function Upgrade() {
  const { me, user, upgrade } = useSession();
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', batch: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const put = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await askToBeSamayan({ name: form.name.trim(), email: form.email.trim(), batch: Number(form.batch) });
    } catch (err) {
      setError(err.status === 400 ? err.message : 'That did not send. Please try again.');
    }
    setBusy(false);
  };
  if (isSamayan(me)) {
    return (
      <Dialog title="You are an S-Turn Samayan" onClose={closeUpgrade}>
        <p>All Samayan practices are open for you.</p>
        <button className="btn main" onClick={closeUpgrade}>Good</button>
      </Dialog>
    );
  }
  if (me.requests[SAMAYAN] === 'waiting') {
    return (
      <Dialog title="Your request is with Shaan" onClose={closeUpgrade}>
        <p>Once it is approved, every Samayan practice opens here by itself. If something has to be asked, you will get an email.</p>
        <button className="btn main" onClick={closeUpgrade}>Good</button>
      </Dialog>
    );
  }
  return (
    <Dialog title="Upgrade to S-Turn Samayan" onClose={closeUpgrade}>
      <p>{upgrade.title ? `${upgrade.title} is for S-Turn Samayans.` : 'Some practices are for S-Turn Samayans.'} Tell us who you are. Once Shaan approves, all of them open for you.</p>
      <form onSubmit={send}>
        <Field label="Your name" value={form.name} onChange={put('name')} maxLength={60} autoComplete="name" required />
        <Field label="Email you registered with in S-Turn" type="email" value={form.email} onChange={put('email')} maxLength={200} autoComplete="email" required />
        <Field label="Your S-Turn batch" type="number" inputMode="numeric" min={1} max={999} step={1} placeholder="A number, like 3" value={form.batch} onChange={put('batch')} required />
        {error && <Problem>{error}</Problem>}
        <div className="actions">
          <button type="button" className="btn" onClick={closeUpgrade}>Not now</button>
          <button className="btn main" disabled={busy}>{busy ? 'Sending…' : 'Send request'}</button>
        </div>
      </form>
    </Dialog>
  );
}

export function LockedCard({ item, title = item.title }) {
  return (
    <button type="button" className="card shut" onClick={() => askUpgrade(title)}>
      <span className="pic"><Cover item={item} /><i><Icon name="lock" /></i></span>
      <b>{title}</b>
      <small>For S-Turn Samayans</small>
    </button>
  );
}

// Where the person stands, with the one thing they can do about it. Used in Browse, on a locked page and in You.
export function SamayanLine({ count, title }) {
  const { me, auth } = useSession();
  const said = auth === 'in' ? me.requests[SAMAYAN] : null;
  const mine = isSamayan(me);
  const waits = said === 'waiting';
  return (
    <div className="samayan">
      <Icon name={mine ? 'check' : 'lock'} />
      <div>
        <b>S-Turn Samayan</b>
        <span>
          {me.groups.includes(SAMAYAN) ? 'All Samayan practices are open for you.'
            : mine ? 'You are an admin, so everything is open for you.'
            : waits ? WAITING
            : said === 'declined' ? 'Your request was not approved. You can ask again.'
            : count ? `${count} here ${count === 1 ? 'opens' : 'open'} when you upgrade.` : 'If you have done S-Turn, open the practices kept for Samayans.'}
        </span>
      </div>
      {!mine && !waits && <button className="btn" onClick={() => askUpgrade(title)}>Upgrade to S-Turn Samayan</button>}
    </div>
  );
}

// The foot of each Browse page, only while something in it is locked.
export const SamayanFoot = ({ count }) => (count > 0 ? <section className="private"><SamayanLine count={count} /></section> : null);

export function Locked({ error }) {
  const card = error.data?.card;
  return (
    <section className="private alone">
      <h1>{card?.title || 'This is private'}</h1>
      <p>{card ? 'This is kept for S-Turn Samayans.' : 'It is not open to you.'}</p>
      {card && <SamayanLine title={card.title} />}
    </section>
  );
}

// Said at the top of Browse and on the home page.
export const ForPractice = () => (
  <p className="forpractice"><b>Trikalay is for practice, not for learning.</b> <span>Learn each sadhana properly from its true source first. Then come here and live it every day.</span></p>
);
