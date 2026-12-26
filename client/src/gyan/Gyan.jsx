import { useState } from 'react';
import { Link } from 'react-router';
import Icon from '../Icon.jsx';
import { mark, newId } from '../lib/marks.js';
import { useLibrary } from '../lib/library.js';
import { changePlan, useSession, useToday, whenIn } from '../lib/session.js';
import { DayLine, Gate, useSankalp } from '../sankalp/bits.jsx';
import Yesterday from '../ui/Yesterday.jsx';
import { Empty, Head, Levels, Waiting, toast } from '../ui/bits.jsx';

const useOpening = () => {
  const s = useSession();
  return s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem);
};

export function GyanAbhyas() {
  const { plan } = useSession();
  const { key, day } = useToday();
  const s = useSankalp('gyan');
  if (useOpening()) return <Waiting />;
  if (!plan.gyan.length) {
    return (
      <Empty title="Carry one line through the day" to="/gyan/customise" act="Choose a line">
        Every talk and reading leaves one line behind. Carry it with you, and see how often you remember it.
      </Empty>
    );
  }
  const on = s.state === 'on';
  return (
    <div className="desk">
      {on ? <><DayLine path="gyan" /><Head title="How often did you remember?" /><Yesterday path="gyan" /></> : <Gate path="gyan" s={s} ready="Your lines are ready" />}
      <ul className="vows">
        {plan.gyan.map((x) => (
          <li key={x.id}>
            <blockquote>{x.name}</blockquote>
            {x.from && <Link className="from" to={`/gyan/browse/${x.id}`}>From {x.from}</Link>}
            {on && <Levels big label={x.name} value={day.gyan?.[x.id]} onChange={(v) => mark(key, 'gyan', x.id, v)} />}
          </li>
        ))}
      </ul>
      {on && <Link className="btn end" to="/gyan/track">Close the day with a note</Link>}
    </div>
  );
}

export function GyanCustomise() {
  const { plan } = useSession();
  const { data } = useLibrary();
  const [own, setOwn] = useState('');
  if (useOpening()) return <Waiting />;
  const add = (x) => whenIn(() => changePlan((p) => (p.gyan.some((y) => y.id === x.id) ? p : { ...p, gyan: [...p.gyan, x] })), 'Sign in to carry this line');
  const drop = (x) => {
    const at = plan.gyan.indexOf(x);
    changePlan((p) => ({ ...p, gyan: p.gyan.filter((y) => y.id !== x.id) }));
    toast('Line put down', () => changePlan((p) => ({ ...p, gyan: p.gyan.toSpliced(at, 0, x) })));
  };
  const offers = (data?.items || []).filter((x) => x.area === 'gyan' && x.line && !plan.gyan.some((y) => y.id === x.id));
  return (
    <div className="desk">
      <Head title="Choose the lines you carry">Two or three is plenty. More than that and none of them stays with you.</Head>
      {plan.gyan.length > 0 && (
        <section>
          <h2>You carry</h2>
          <ul className="lines-list">
            {plan.gyan.map((x) => (
              <li key={x.id}><p>{x.name}</p><button className="icon-btn" onClick={() => drop(x)} aria-label={`Put down: ${x.name}`}><Icon name="close" /></button></li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>Write your own</h2>
        <form className="inline" onSubmit={(e) => { e.preventDefault(); const name = own.trim(); if (name) { add({ id: newId(), name }); setOwn(''); } }}>
          <input value={own} onChange={(e) => setOwn(e.target.value)} maxLength={200} placeholder="I notice before I react." aria-label="Your own line" />
          <button className="btn main" disabled={!own.trim()}>Carry it</button>
        </form>
      </section>
      {offers.length > 0 && (
        <section>
          <h2>From the library</h2>
          <ul className="lines-list">
            {offers.map((x) => (
              <li key={x.id}>
                <p>{x.line}<Link to={`/gyan/browse/${x.id}`}>{x.title}</Link></p>
                <button className="icon-btn" onClick={() => add({ id: x.id, name: x.line, from: x.title })} aria-label={`Carry: ${x.line}`}><Icon name="plus" /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
