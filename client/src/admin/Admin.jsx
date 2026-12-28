import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router';
import { Problem } from '../account/ui.jsx';
import { post, removeItem, setAdminMode } from '../lib/admin.js';
import { call, pull, useSession } from '../lib/session.js';
import { SAMAYAN } from '../ui/Samayan.jsx';
import { Empty, Waiting, toast } from '../ui/bits.jsx';

const KIND = { audio: ['Audio', 'gyan'], reading: ['Reading', 'gyan'], practice: ['Practice', 'yog'], conduct: ['Rules', 'charya'] };

function useAdmin(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => call(path).then((d) => { setData(d); setError(''); }, (e) => setError(e.message)), [path]);
  useEffect(() => void load(), [load]);
  return { data, error, load, setData };
}

// Everything on the site in one list, the newest first. It is changed in Browse, where it is seen.
function Items() {
  const { data, error, load } = useAdmin('/admin/items');
  if (error) return <Problem>{error}</Problem>;
  if (!data) return <Waiting />;
  const whose = (x) => (!x.groups.length ? 'open to all' : x.groups.includes(SAMAYAN) ? 'S-Turn Samayans only' : 'hidden, open it to choose who sees it');
  const on = () => setAdminMode(true);
  return (
    <>
      <p className="mut">Tap one to change it in Browse, with admin mode on.</p>
      <div className="newrow">
        {Object.entries(KIND).map(([t, [name, area]]) => <Link key={t} className="btn" onClick={on} to={`/${area}/browse?edit=new&type=${t}`}>New {name.toLowerCase()}</Link>)}
      </div>
      {!data.length && <Empty title="Nothing here yet">Add the first audio, reading, practice or set of rules.</Empty>}
      <ul className="admin-list">
        {data.map((x) => (
          <li key={x.id} className={`t-${x.area}`}>
            <Link onClick={on} to={`/${x.area}/browse?edit=${x.id}`}><b>{x.title}</b><small>{KIND[x.type][0]}{x.series ? `, ${x.series}` : ''}, {whose(x)}</small></Link>
            <button className="btn" onClick={() => post(x, !x.live, load)}>{x.live ? 'Hide' : 'Post'}</button>
            <span className={x.live ? 'good' : 'mut'}>{x.live ? 'Live' : 'Draft'}</span>
            <button className="quiet red" onClick={() => removeItem(x, load)}>Delete</button>
          </li>
        ))}
      </ul>
    </>
  );
}

const sameEmail = (r) => !r.email || r.email.toLowerCase() === (r.person.email || '').toLowerCase();
// Opens the admin's own mail app, with the first lines written.
const letter = (r) => {
  const subject = 'Your request on Trikalay';
  const text = `Namaste ${r.name || r.person.name},\n\nYou asked to upgrade to S-Turn Samayan on Trikalay${r.batch ? `, from batch ${r.batch}` : ''}. Before I approve it, please tell me a little more about yourself.\n\n`;
  return `mailto:${encodeURI(r.email || r.person.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text.replaceAll('\n', '\r\n'))}`;
};

function Requests() {
  const { data, error, load } = useAdmin('/admin/requests');
  if (error) return <Problem>{error}</Problem>;
  if (!data) return <Waiting />;
  const answer = async (r, approve) => {
    try {
      await call(`/admin/requests/${r.id}`, 'POST', { body: { approve } });
      toast(approve ? `${r.name || r.person.name} is a Samayan now` : `${r.name || r.person.name} was not approved`);
    } catch (e) {
      toast(e.message);
    }
    load();
    pull(); // the count in You
  };
  if (!data.length) return <Empty title="No one is waiting">When someone asks to upgrade to S-Turn Samayan, you will see it here.</Empty>;
  return (
    <ul className="requests">
      {data.map((r) => (
        <li key={r.id}>
          <h2>{r.name || r.person.name}</h2>
          <p>{r.batch ? `S-Turn batch ${r.batch}` : 'An earlier request, without a batch'}{r.email && `, ${r.email}`}</p>
          <p className="mut">Asked on {new Date(r.when).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</p>
          {r.note && <blockquote>{r.note}</blockquote>}
          {!sameEmail(r) && <p className="care-line">Look closely: they sign in as {r.person.name} with another email, {r.person.email || 'none'}.</p>}
          <div className="act"><button className="btn main" onClick={() => answer(r, true)}>Approve</button><button className="btn" onClick={() => answer(r, false)}>Decline</button><a className="btn" href={letter(r)}>Email them</a></div>
        </li>
      ))}
    </ul>
  );
}

function People() {
  const [q, setQ] = useState('');
  const [find, setFind] = useState('');
  const { data, error, setData } = useAdmin(`/admin/people?q=${encodeURIComponent(find)}`);
  const { user } = useSession();
  const change = async (u, body) => {
    try {
      const next = await call(`/admin/people/${encodeURIComponent(u.uid)}`, 'PATCH', { body });
      setData((all) => all.map((x) => (x.uid === u.uid ? next : x)));
      toast(`${u.name} is updated`);
    } catch (e) {
      toast(e.message);
    }
  };
  return (
    <>
      <form className="inline" onSubmit={(e) => { e.preventDefault(); setFind(q.trim()); }}>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or email" aria-label="Find a person" />
        <button className="btn main">Find</button>
      </form>
      <p className="mut">{find ? `People matching “${find}”` : 'Admins and S-Turn Samayans'}</p>
      {error && <Problem>{error}</Problem>}
      {!data && !error && <Waiting />}
      {data?.length === 0 && <p>No one found.</p>}
      <ul className="people">
        {data?.map((u) => (
          <li key={u.uid}>
            <h2>{u.name}</h2>
            <p className="mut">{u.email}</p>
            <div className="toggles">
              <label className="check"><input type="checkbox" checked={u.groups.includes(SAMAYAN)} onChange={(e) => change(u, { groups: e.target.checked ? [...u.groups, SAMAYAN] : u.groups.filter((x) => x !== SAMAYAN) })} /><span>S-Turn Samayan</span></label>
              <label className="check"><input type="checkbox" checked={u.admin} disabled={u.uid === user.uid} onChange={(e) => change(u, { admin: e.target.checked })} /><span>Admin</span></label>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Admin() {
  const { auth, ready, me, problem } = useSession();
  if (auth === 'starting' || (auth === 'in' && !ready && !problem)) return <Waiting />;
  if (!me.admin) return <Empty title="This part is for admins" to="/you" act="Open You">Sign in with an admin account to upload and approve Samayans.</Empty>;
  return (
    <div className="desk wide admin">
      <nav className="choice" aria-label="Admin"><NavLink to="/admin" end>Content</NavLink><NavLink to="/admin/requests">Requests</NavLink><NavLink to="/admin/people">People</NavLink></nav>
      <Routes>
        <Route index element={<Items />} />
        <Route path="requests" element={<Requests />} />
        <Route path="people" element={<People />} />
      </Routes>
    </div>
  );
}
