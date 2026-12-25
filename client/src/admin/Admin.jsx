import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router';
import { Dialog, Problem } from '../account/ui.jsx';
import { forgetLibrary, useLibrary } from '../lib/library.js';
import { call, useSession } from '../lib/session.js';
import { Back, Empty, Waiting, toast } from '../ui/bits.jsx';
import Editor from './Editor.jsx';

const KIND = { audio: 'Audio', reading: 'Reading', practice: 'Practice', conduct: 'Rules' };

function useAdmin(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => call(path).then((d) => { setData(d); setError(''); }, (e) => setError(e.message)), [path]);
  useEffect(() => void load(), [load]);
  return { data, error, load, setData };
}

function Items() {
  const { data, error, load } = useAdmin('/admin/items');
  const { data: library } = useLibrary();
  const [gone, setGone] = useState(null);
  if (error) return <Problem>{error}</Problem>;
  if (!data) return <Waiting />;
  const act = async (fn, text) => {
    try {
      await fn();
      forgetLibrary();
      toast(text);
      await load();
    } catch (e) {
      toast(e.message);
    }
  };
  const names = (x) => x.groups.map((g) => library?.groups.find((y) => y.id === g)?.name || g).join(', ');
  return (
    <>
      <div className="newrow">
        {Object.entries(KIND).map(([t, name]) => <Link key={t} className="btn" to={`/admin/new/${t}`}>New {name.toLowerCase()}</Link>)}
      </div>
      {!data.length && <Empty title="Nothing here yet">Add the first audio, reading, practice or set of rules.</Empty>}
      <ul className="admin-list">
        {data.map((x) => (
          <li key={x.id} className={`t-${x.area}`}>
            <Link to={`/admin/items/${x.id}`}><b>{x.title}</b><small>{KIND[x.type]}{x.series ? `, ${x.series}` : ''}{x.groups.length ? `, only for ${names(x)}` : ', open to all'}</small></Link>
            <button className="btn" onClick={() => act(() => call(`/admin/items/${x.id}`, 'PATCH', { body: { live: !x.live } }), x.live ? `${x.title} is hidden` : `${x.title} is live`)}>{x.live ? 'Hide' : 'Publish'}</button>
            <span className={x.live ? 'good' : 'mut'}>{x.live ? 'Live' : 'Draft'}</span>
            <button className="quiet red" onClick={() => setGone(x)}>Delete</button>
          </li>
        ))}
      </ul>
      {gone && (
        <Dialog title={`Delete ${gone.title}?`} onClose={() => setGone(null)}>
          <p>Its files are deleted too. This can’t be undone. To take it off the site for now, hide it instead.</p>
          <div className="actions">
            <button className="btn" onClick={() => setGone(null)}>Keep it</button>
            <button className="btn danger" onClick={() => { act(() => call(`/admin/items/${gone.id}`, 'DELETE'), 'Deleted'); setGone(null); }}>Delete</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function Requests() {
  const { data, error, load } = useAdmin('/admin/requests');
  const { data: library } = useLibrary();
  if (error) return <Problem>{error}</Problem>;
  if (!data) return <Waiting />;
  const answer = async (r, approve) => {
    try {
      await call(`/admin/requests/${r.id}`, 'POST', { body: { approve } });
      toast(approve ? `${r.person.name} is confirmed` : `${r.person.name} was not confirmed`);
    } catch (e) {
      toast(e.message);
    }
    load();
  };
  if (!data.length) return <Empty title="No one is waiting">When someone asks to open private sadhana, you will see it here.</Empty>;
  return (
    <ul className="requests">
      {data.map((r) => (
        <li key={r.id}>
          <h2>{r.person.name}</h2>
          <p className="mut">{r.person.email}, asks for {library?.groups.find((g) => g.id === r.group)?.name || r.group}</p>
          <blockquote>{r.note}</blockquote>
          <div className="act"><button className="btn main" onClick={() => answer(r, true)}>Approve</button><button className="btn" onClick={() => answer(r, false)}>Decline</button></div>
        </li>
      ))}
    </ul>
  );
}

function People() {
  const [q, setQ] = useState('');
  const [find, setFind] = useState('');
  const { data, error, setData } = useAdmin(`/admin/people?q=${encodeURIComponent(find)}`);
  const { data: library } = useLibrary();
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
      <p className="mut">{find ? `People matching “${find}”` : 'Admins and confirmed sadhaks'}</p>
      {error && <Problem>{error}</Problem>}
      {!data && !error && <Waiting />}
      {data?.length === 0 && <p>No one found.</p>}
      <ul className="people">
        {data?.map((u) => (
          <li key={u.uid}>
            <h2>{u.name}</h2>
            <p className="mut">{u.email}</p>
            <div className="toggles">
              {library?.groups.map((g) => (
                <label key={g.id} className="check"><input type="checkbox" checked={u.groups.includes(g.id)} onChange={(e) => change(u, { groups: e.target.checked ? [...u.groups, g.id] : u.groups.filter((x) => x !== g.id) })} /><span>{g.name}</span></label>
              ))}
              <label className="check"><input type="checkbox" checked={u.admin} disabled={u.uid === user.uid} onChange={(e) => change(u, { admin: e.target.checked })} /><span>Admin</span></label>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function Edit() {
  const { id, type } = useParams();
  const go = useNavigate();
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (id) call(`/admin/items/${id}`).then(setItem, (e) => setError(e.message));
  }, [id]);
  if (error) return <Problem>{error}</Problem>;
  if (id && !item) return <Waiting />;
  return <><Back to="/admin">All content</Back><Editor item={item} type={type} onSaved={() => { forgetLibrary(); go('/admin'); }} /></>;
}

export default function Admin() {
  const { auth, ready, me, problem } = useSession();
  if (auth === 'starting' || (auth === 'in' && !ready && !problem)) return <Waiting />;
  if (!me.admin) return <Empty title="This part is for admins" to="/you" act="Open You">Sign in with an admin account to upload and confirm sadhaks.</Empty>;
  return (
    <div className="desk wide admin">
      <nav className="choice" aria-label="Admin"><NavLink to="/admin" end>Content</NavLink><NavLink to="/admin/requests">Requests</NavLink><NavLink to="/admin/people">People</NavLink></nav>
      <Routes>
        <Route index element={<Items />} />
        <Route path="requests" element={<Requests />} />
        <Route path="people" element={<People />} />
        <Route path="new/:type" element={<Edit />} />
        <Route path="items/:id" element={<Edit />} />
      </Routes>
    </div>
  );
}
