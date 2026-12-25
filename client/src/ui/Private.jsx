import { useState } from 'react';
import { Dialog, Problem } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { askToJoin, useSession, whenIn } from '../lib/session.js';

export function AskDialog({ group, onClose }) {
  const [note, setNote] = useState('');
  const [state, setState] = useState('');
  const send = async (e) => {
    e.preventDefault();
    setState('busy');
    try {
      await askToJoin(group.id, note.trim());
      onClose();
    } catch {
      setState('error');
    }
  };
  return (
    <Dialog title={`Open ${group.name}`} onClose={onClose}>
      <p>These are given only to sadhaks of {group.name}. Tell us who you are, so an admin can confirm you.</p>
      <form onSubmit={send}>
        <label className="field">
          <span>Your name, and when you joined</span>
          <textarea rows={3} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} required />
        </label>
        {state === 'error' && <Problem>That did not send. Please try again.</Problem>}
        <div className="actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn main" disabled={state === 'busy' || !note.trim()}>Send request</button>
        </div>
      </form>
    </Dialog>
  );
}

export function GroupLine({ group, count, what }) {
  const { me, auth } = useSession();
  const [open, setOpen] = useState(false);
  const said = auth === 'in' ? me.requests[group.id] : null;
  const mine = me.groups.includes(group.id);
  return (
    <li>
      <Icon name={mine ? 'check' : 'lock'} />
      <div>
        <b>{group.name}</b>
        <span>
          {mine ? 'You are confirmed.' : said === 'waiting' ? 'Your request is with an admin.' : said === 'declined' ? 'Not confirmed. You can ask again.' : count ? `${count} private ${what}` : 'For confirmed sadhaks'}
        </span>
      </div>
      {!mine && said !== 'waiting' && <button className="btn" onClick={() => whenIn(() => setOpen(true), 'Sign in to ask')}>Ask to open</button>}
      {open && <AskDialog group={group} onClose={() => setOpen(false)} />}
    </li>
  );
}

// What is here for initiated sadhaks: that it exists and how to open it, never its name.
export function PrivateShelf({ area, library, what }) {
  const locked = library.locked[area] || {};
  const groups = library.groups.filter((g) => locked[g.id]);
  if (!groups.length) return null;
  return (
    <section className="private">
      <h2>Private sadhana</h2>
      <p>Given only to those who have received it. It opens once an admin has confirmed you.</p>
      <ul>{groups.map((g) => <GroupLine key={g.id} group={g} count={locked[g.id]} what={what} />)}</ul>
    </section>
  );
}
export function Locked({ error, library }) {
  const groups = library?.groups.filter((g) => error.data?.groups?.includes(g.id)) || [];
  return (
    <section className="private alone">
      <h1>This is private</h1>
      <p>It is given only to those who have received it. Ask, and it opens once an admin has confirmed you.</p>
      <ul>{groups.map((g) => <GroupLine key={g.id} group={g} />)}</ul>
    </section>
  );
}
