// The one thing in the day that is open: an item, a prahar, or sleep.
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { DAY, PRAHARS, beginAt, clock, hhmm, isTime, lasting, onDay, toMin } from '../../../shared/day.js';
import { SHORTEST_SLEEP, TYPES, begin, moveTo, placeAt, sleepFrom, takeOut, typeOf } from '../../../shared/shape.js';
import { TIERS, tierOf } from '../../../shared/refit.js';
import Icon from '../Icon.jsx';
import { usingOf } from '../../../shared/plans.js';
import { useSession } from '../lib/session.js';
import { Length, Pick } from '../ui/numbers.jsx';
import { toast } from '../ui/bits.jsx';
import { TierPick } from './Refit.jsx';
import { Ask, Panel } from './Part.jsx';

export function Time({ label, value, onChange, onLeave }) {
  // A time field gives nothing back while it is half typed, so it keeps its own text until it is whole.
  const [text, setText] = useState(null);
  return (
    <label className="field time">
      <span>{label}</span>
      <input type="time" value={text ?? value} onChange={(e) => { setText(e.target.value); if (isTime(e.target.value)) onChange(e.target.value); }} onBlur={() => { setText(null); onLeave?.(); }} />
    </label>
  );
}

function When({ x, change }) {
  const { plan } = useSession();
  const { yog, starts } = plan;
  const same = yog.filter((y) => y.prahar === x.prahar);
  const i = same.findIndex((y) => y.id === x.id);
  const own = isTime(x.at);
  const put = (next) => change((p) => ({ ...p, yog: next }));
  const at = (time, pin) => put(placeAt(yog, starts, x.id, time, pin));
  const follow = () => put(yog.map(({ at: a, pin, ...y }) => (y.id === x.id ? y : { ...y, ...(a && { at: a }), ...(pin && { pin }) })));
  const to = (n) => put(moveTo(yog, starts, x.id, x.prahar, n));
  return (
    <>
      <Pick
        value={own ? 'own' : 'after'} onPick={(id) => (id === 'own' ? !own && at(hhmm(x.start)) : own && follow())}
        options={[{ id: 'after', name: i ? `After ${same[i - 1].name}` : `As ${PRAHARS[x.prahar].name} begins` }, { id: 'own', name: 'At a time' }]}
      />
      {own && (
        <>
          <Time label="It starts at" value={x.at} onChange={(t) => at(t, x.pin)} />
          <label className="check"><input type="checkbox" checked={!!x.pin} onChange={(e) => at(x.at, e.target.checked)} /><span>Always at this time, like a class or a job</span></label>
        </>
      )}
      {!x.pin && (
        <>
          <Pick label="Part of the day" value={x.prahar} options={PRAHARS.map((p, n) => ({ id: n, name: p.name }))} onPick={(p) => p !== x.prahar && put(moveTo(yog, starts, x.id, p, yog.filter((y) => y.prahar === p).length))} />
          {same.length > 1 && (
            <div className="act near">
              <button type="button" className="btn" disabled={!i} onClick={() => to(i - 1)}><Icon name="up" />Earlier</button>
              <button type="button" className="btn" disabled={i === same.length - 1} onClick={() => to(i + 1)}><Icon name="down" />Later</button>
            </div>
          )}
        </>
      )}
    </>
  );
}

export function ItemPanel({ x, line, fresh, trouble, change, onClose }) {
  const { plan } = useSession();
  const { lock } = usingOf(plan);
  const [open, setOpen] = useState(fresh ? 'what' : x.seq ? 'when' : 'long');
  const flip = (id) => () => setOpen(open === id ? '' : id);
  const set = (p) => change((q) => ({ ...q, yog: q.yog.map((y) => (y.id === x.id ? { ...y, ...p } : y)) }));
  const same = line.filter((y) => y.prahar === x.prahar);
  const before = same[same.findIndex((y) => y.id === x.id) - 1];
  const when = isTime(x.at) ? `${x.pin ? 'Always at' : 'At'} ${clock(x.start)}` : before ? `${clock(x.start)}, after ${before.name}` : `${clock(x.start)}, as ${PRAHARS[x.prahar].name} begins`;
  const until = (t) => {
    const e = onDay(t, plan.starts);
    const dur = (e > x.start ? e : e + DAY) - x.start;
    set({ dur });
  };
  return (
    <Panel title={x.name || 'Unnamed'} sub={`${PRAHARS[x.prahar].name}, ${clock(x.start)} to ${clock(x.end)}`} onClose={onClose}>
      {trouble}
      {x.seq ? (
        <div className="open-practice">
          <Link className="btn main" to={`/yog/customise/${x.seq}`}>Open the practice</Link>
          <p className="mut">{lasting(x.dur)}, set by its parts.</p>
        </div>
      ) : (
        <Ask q="What is it?" answer={x.name || 'Give it a name'} open={open === 'what'} onOpen={flip('what')} locked={lock}>
          <Pick value={typeOf(x)} options={TYPES} onPick={(type) => set({ type, ...(TYPES.some((t) => t.first === x.name) && { name: TYPES.find((t) => t.id === type).first }) })} />
          <label className="field"><span>Its name</span><input value={x.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} /></label>
        </Ask>
      )}
      <Ask q="When?" answer={when} open={open === 'when'} onOpen={flip('when')} locked={lock}><When x={x} change={change} /></Ask>
      {!x.seq && (
        <Ask q="How long?" answer={`${lasting(x.dur)}, until ${clock(x.end)}`} open={open === 'long'} onOpen={flip('long')} locked={lock}>
          <Length label="It takes" sec={x.dur * 60} min={60} max={57600} units={[3600, 60]} onChange={(sec) => set({ dur: Math.max(1, Math.round(sec / 60)) })} />
          <Time label="Or it ends at" value={hhmm(x.end)} onChange={until} />
          {!x.pin && x.dur > 5 && <label className="check"><input type="checkbox" checked={!!x.least} onChange={(e) => set({ least: e.target.checked ? Math.max(5, Math.round(x.dur / 10) * 5) : undefined })} /><span>It can get shorter on a tight day</span></label>}
          {!!x.least && !x.pin && <Length label="But at least" sec={Math.min(x.least, x.dur) * 60} min={300} max={x.dur * 60} units={[3600, 60]} onChange={(sec) => set({ least: Math.round(sec / 60) })} />}
        </Ask>
      )}
      <Ask q="How much does it matter?" answer={`${tierOf(x)}, ${TIERS.find((t) => t.id === tierOf(x)).name.toLowerCase()}`} open={open === 'tier'} onOpen={flip('tier')} locked={lock}>
        <TierPick name={x.name} value={tierOf(x)} onPick={(t) => set({ t })} />
        <p className="mut">{TIERS.find((t) => t.id === tierOf(x)).about}.</p>
      </Ask>
      <details className="fine" open={!!x.note || undefined}>
        <summary>Keep in mind</summary>
        <fieldset disabled={lock}>
          <label className="field"><span>One line you will see when its time comes</span><textarea rows={2} maxLength={200} value={x.note || ''} onChange={(e) => set({ note: e.target.value })} /></label>
          {plan.charya.length > 0 && !x.note && (
            <div className="chips" role="group" aria-label="From your Charya">
              {plan.charya.filter((r) => r.core).map((r) => <button key={r.id} type="button" onClick={() => set({ note: r.name })}>{r.name}</button>)}
            </div>
          )}
        </fieldset>
      </details>
      {!lock && <footer>
        <button type="button" className="quiet red" onClick={() => { onClose(); change((p) => ({ ...p, yog: takeOut(p.yog, p.starts, x.id) }), `${x.name} is out of your day`); }}>Remove from my day</button>
      </footer>}
    </Panel>
  );
}

// Where one prahar begins, which is also where the one before it ends. If another has to give way, it says so and can be undone.
function Begins({ i, label, change }) {
  const { plan } = useSession();
  const before = useRef(null); // the day as it was before typing, so a half typed time moves nothing for good
  const to = (t) => {
    before.current ??= { starts: plan.starts, yog: plan.yog };
    const { starts, yog } = before.current;
    const next = beginAt(starts, i, t);
    const moved = PRAHARS.flatMap((p, n) => (n !== i && next[n] !== starts[n] ? [`${p.name} now begins at ${clock(toMin(next[n]))}`] : []));
    toast('');
    change((p) => ({ ...p, starts, yog }));
    change((p) => begin(p, i, t), moved.join('. '));
  };
  return <Time label={label} value={plan.starts[i]} onChange={to} onLeave={() => { before.current = null; }} />;
}

export function PraharPanel({ i, change, onAdd, onClose }) {
  const { plan } = useSession();
  const { lock } = usingOf(plan);
  const p = PRAHARS[i];
  const inside = plan.yog.filter((x) => x.prahar === i);
  const end = i < 2 ? onDay(plan.starts[i + 1], plan.starts) : onDay(plan.starts[0], plan.starts) + DAY;
  const start = onDay(plan.starts[i], plan.starts);
  return (
    <Panel title={p.name} sub={`${clock(start)} to ${clock(end)}, ${lasting(end - start)}`} onClose={onClose}>
      <fieldset className="plain" disabled={lock}>
        <p className="sa" lang="sa">{p.sa}</p>
        <Begins i={i} label={i ? 'It begins at' : 'It begins, and you wake, at'} change={change} />
        <Begins i={(i + 1) % 3} label={i < 2 ? `It ends, and ${PRAHARS[i + 1].name} begins, at` : 'It ends, and Pratah begins, at'} change={change} />
        <button type="button" className="btn" onClick={onAdd}><Icon name="plus" />Add to {p.name}</button>
      </fieldset>
      {inside.length > 0 && !lock && <footer><button type="button" className="quiet red" onClick={() => { onClose(); change((q) => ({ ...q, yog: q.yog.filter((x) => x.prahar !== i) }), `${p.name} is empty now`); }}>Empty {p.name}</button></footer>}
    </Panel>
  );
}

export function SleepPanel({ sleep, trouble, change, onClose }) {
  const { lock } = usingOf(useSession().plan);
  return (
    <Panel title="Sleep" sub={`${clock(sleep.start)} to ${clock(sleep.end)}, ${lasting(sleep.dur)}`} onClose={onClose}>
      {trouble}
      <fieldset className="plain" disabled={lock}>
        <Length label="You sleep for" sec={sleep.dur * 60} min={SHORTEST_SLEEP * 60} max={57600} units={[3600]} onChange={(sec) => change((p) => ({ ...p, sleep: { dur: Math.round(sec / 60) } }))} />
        <Time label="Or you go to bed at" value={hhmm(sleep.start)} onChange={(t) => change((p) => sleepFrom(p, t))} />
        <Begins i={0} label="You wake, and Pratah begins, at" change={change} />
      </fieldset>
      {!lock && <footer><button type="button" className="quiet red" onClick={() => { onClose(); change((p) => ({ ...p, sleep: null }), 'Sleep is out of your day'); }}>Remove sleep</button></footer>}
    </Panel>
  );
}
