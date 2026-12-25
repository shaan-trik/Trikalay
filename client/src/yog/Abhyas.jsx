import { useState } from 'react';
import { Link } from 'react-router';
import { PRAHARS, clock, lasting, onDay, praharAt } from '../../../shared/day.js';
import { LEVELS } from '../../../shared/track.js';
import { Dialog } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { mark, shiftToday } from '../lib/marks.js';
import { useSession, useToday } from '../lib/session.js';
import Yesterday from '../ui/Yesterday.jsx';
import { Empty, Head, Levels, Waiting } from '../ui/bits.jsx';
import { sleepOf } from '../../../shared/shape.js';
import { plansIn, usingOf } from '../../../shared/plans.js';
import { PlansDialog } from './Plans.jsx';
import { dayNow } from './sequences.js';

const isDone = (x, day) => x.done || day.yog?.[x.id] != null;

function Change({ x, min, day, dayKey, live, onClose }) {
  const c = day.live?.[x.id] || {};
  const move = (at) => {
    shiftToday(dayKey, x.id, { at });
    onClose();
  };
  return (
    <Dialog title={x.name} onClose={onClose}>
      <p>For today only. Your plan stays as it is.</p>
      <div className="stack">
        {x.start > min && <button className="btn" onClick={() => move(min)}>Do it now</button>}
        {[10, 30, 60].map((n) => <button key={n} className="btn" onClick={() => move(Math.max(min, x.start) + n)}>{lasting(n)} later, {clock(Math.max(min, x.start) + n)}</button>)}
        {!x.seq && !x.pin && live.length > 1 && (
          <button className="btn" onClick={() => { shiftToday(dayKey, x.id, { flex: !c.flex }); onClose(); }}>{c.flex ? 'Keep its full time' : 'Shorten it if I run late'}</button>
        )}
        {c.at != null && <button className="btn" onClick={() => move(null)}>Back to its own time</button>}
        <button className="btn" onClick={() => { shiftToday(dayKey, x.id, { skip: true }); onClose(); }}>Leave it out today</button>
      </div>
      {x.seq && (
        <div className="marked-by-hand">
          <p>Already sat, without Trikalay?</p>
          <Levels label={`How fully you did ${x.name}`} value={day.yog?.[x.id]} onChange={(v) => { mark(dayKey, 'yog', x.id, v); onClose(); }} />
        </div>
      )}
      <button className="quiet" onClick={onClose}>Close</button>
    </Dialog>
  );
}

export default function YogAbhyas() {
  const s = useSession();
  const { plan } = s;
  const { key, min, day } = useToday();
  const [open, setOpen] = useState(null);
  const [plans, setPlans] = useState(false);
  const many = plansIn(plan).length > 1;
  const choose = many && <button className="plan-pick" onClick={() => setPlans(true)}>{usingOf(plan).name}<Icon name="down" /></button>;
  const chooser = plans && <PlansDialog make={false} onClose={() => setPlans(false)} />;
  if (s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem)) return <Waiting />;
  if (!plan.yog.length) {
    return (
      <>
        {many && <div className="desk wide">{choose}</div>}
        <Empty title="Give your sadhana a place in the day" to="/yog/browse" act="Find a practice">
          Choose one practice and one part of the day. A few minutes that you truly keep is a real beginning.
        </Empty>
        {chooser}
      </>
    );
  }
  const { base, live } = dayNow(plan, day);
  const waiting = live.filter((x) => !isDone(x, day));
  const next = waiting.find((x) => x.seq) || waiting[0];
  const late = next ? min - next.start : 0;
  const skipped = base.filter((x) => day.live?.[x.id]?.skip);
  const opened = live.find((x) => x.id === open);
  const finish = (x) => shiftToday(key, x.id, isDone(x, day) ? { s: null, f: null } : { s: Math.min(x.start, min), f: Math.min(x.end, Math.max(min, x.start)) });
  const sleep = sleepOf(plan);
  const bed = sleep && Math.max(sleep.start, ...live.map((x) => x.end));
  const nowPrahar = praharAt(min, plan.starts);

  return (
    <div className="desk wide">
      {choose}
      <Yesterday path="yog" />
      {next ? (
        <section className="nextup">
          <p>{late > 5 ? `It was set for ${clock(next.was)}` : late >= -5 ? 'Now' : `At ${clock(next.start)}, in ${lasting(next.start - min)}`}</p>
          <h1>{next.name}</h1>
          <p className="sub">{lasting(next.end - next.start)}{late > 5 ? '. Begin now, and the rest of your day will move with you.' : ''}</p>
          {next.note && <p className="mind">{next.note}</p>}
          <div className="act">
            {next.seq ? <Link className="btn main" to={`/sit/day-${next.id}`}><Icon name="play" />Begin</Link> : <button className="btn main" onClick={() => finish(next)}>Done</button>}
            <button className="btn" onClick={() => setOpen(next.id)}>Not now</button>
          </div>
        </section>
      ) : (
        <Head title="Today’s sadhana is complete">Let it rest in you. <Link className="text" to="/yog/track">Write one line about today</Link></Head>
      )}

      <div className="day">
        {PRAHARS.map((p, i) => {
          const items = live.filter((x) => x.prahar === i);
          const sits = items.filter((x) => x.seq);
          const lit = sits.length > 0 && sits.every((x) => isDone(x, day)); // its symbol lights up when every practice in it is done
          return (
            <section key={p.id} className={i === nowPrahar ? 'here' : ''}>
              <header><span className={`symbol${lit ? ' lit' : ''}`} role={lit ? 'img' : undefined} aria-label={lit ? 'Every practice done' : undefined}><Icon name={p.id} /></span><h2>{p.name}</h2><small>{i === nowPrahar ? 'Now' : `from ${clock(onDay(plan.starts[i], plan.starts))}`}</small></header>
              {!items.length && !(i === 2 && sleep) && <p className="mut">Free</p>}
              <ul>
                {items.map((x) => {
                  const done = isDone(x, day);
                  const level = day.yog?.[x.id];
                  return (
                    <li key={x.id} className={`${done ? 'done' : ''}${x.seq ? ' sadhana' : ''}`}>
                      <button className="slot" onClick={() => (x.seq || !done ? setOpen(x.id) : finish(x))}>
                        <time>{clock(x.start)}</time>
                        <span>
                          <b>{x.name}</b>
                          <small>
                            {level != null ? LEVELS[level].name : done ? 'Done' : lasting(x.end - x.start)}
                            {!done && x.start !== x.was && ` · moved from ${clock(x.was)}`}
                          </small>
                          {x.clash > 0 && !done && <small className="warn">{x.pin ? `The one before runs ${lasting(x.clash)} into this fixed time` : `Runs ${lasting(x.clash)} past the end of your day`}</small>}
                        </span>
                        {done && <Icon name="check" />}
                        {!done && x.pin && <Icon name="pin" />}
                      </button>
                    </li>
                  );
                })}
                {i === 2 && sleep && bed < sleep.end && <li><p className="slot"><time>{clock(bed)}</time><span><b>Sleep</b><small>{lasting(sleep.end - bed)}, until {clock(sleep.end)}</small></span></p></li>}
              </ul>
            </section>
          );
        })}
      </div>
      {skipped.length > 0 && (
        <p className="mut skipped">Left out today: {skipped.map((x) => <button key={x.id} className="text" onClick={() => shiftToday(key, x.id, { skip: null })}>{x.name}, bring back</button>)}</p>
      )}
      {chooser}
      {opened && <Change x={opened} min={min} day={day} dayKey={key} live={live} onClose={() => setOpen(null)} />}
    </div>
  );
}
