// What a person can change about one thing today. The plan itself is never touched here.
import { useState } from 'react';
import { Link } from 'react-router';
import { blockSec, long, minutesOf, practiceSec, practicesIn } from '../../../shared/breath.js';
import { PRAHARS, clock, hhmm, isTime, lasting, livePlan, onDay } from '../../../shared/day.js';
import { isGroup } from '../../../shared/groups.js';
import { leftOf, onlyParts } from '../../../shared/some.js';
import { finish, isDoing, isDone, moved, start, wayOut } from '../../../shared/follow.js';
import { Dialog } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { mark, setToday, shiftToday } from '../lib/marks.js';
import { useSession } from '../lib/session.js';
import { Levels } from '../ui/bits.jsx';
import { blockName, dayNow } from './sequences.js';

const LATER = [10, 30, 60, 120];
const MORE = [5, 10, 15, 20, 30, 45, 60];

export const begin = ({ key, day, live, min }, x) => setToday(key, start(day.live || {}, live, day, x.id, min));
export const done = ({ key, day, min }, x) => setToday(key, finish(day.live || {}, x, min), `${x.name} is done`);
export const undone = ({ key }, x) => shiftToday(key, x.id, { s: null, f: null });
export const leaveOut = ({ key, day }, x) => setToday(key, { ...day.live, [x.id]: { ...day.live?.[x.id], skip: true, rest: undefined, s: undefined } }, `${x.name} is left out today`);

// One choice of minutes, and at once what it does to the rest of the day. Nothing changes until the button is pressed.
function Shift({ x, more, now, onClose }) {
  const { plan } = useSession();
  const { key, min, day } = now;
  const changes = day.live || {};
  const mine = changes[x.id] || {};
  const from = Math.max(min, x.start);
  const [by, setBy] = useState(10);
  const [time, setTime] = useState(null); // a time of the person's own, as they type it
  const { base, end, live } = dayNow(plan, day, min);
  const to = time != null ? (isTime(time) ? onDay(time, plan.starts) : null) : from + by;
  const late = !more && (to == null || to < min);
  const wish = more ? { ...mine, more: (mine.more || 0) + by } : { ...mine, at: to, s: undefined, laid: undefined, want: undefined };
  const next = { ...changes, [x.id]: wish };
  const out = late ? null : wayOut(base, next, end, min);
  const others = late ? [] : moved(live, livePlan(base, out?.next || next, end, min), x.id);
  const act = (c, text) => {
    setToday(key, c, text);
    onClose();
  };
  const said = more ? `${lasting(by)} more for ${x.name}` : late ? '' : `${x.name} is at ${clock(to)}`;
  return (
    <Dialog title={more ? 'How much more?' : `${x.name}, when?`} onClose={onClose}>
      {!more && plan.why && <p className="whyline"><span>Why you began</span>{plan.why}</p>}
      <div className="chips" role="group" aria-label={more ? 'More time' : 'Later by'}>
        {(more ? MORE : LATER).map((n) => <button key={n} type="button" aria-pressed={time == null && by === n} onClick={() => { setBy(n); setTime(null); }}>{more ? lasting(n) : `In ${lasting(n)}`}</button>)}
        {!more && <button type="button" aria-pressed={time != null} onClick={() => setTime(hhmm(from + by))}>At a time</button>}
      </div>
      {time != null && <label className="field time"><span>It starts at</span><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>}
      <div className="moves" aria-live="polite">
        {late ? <p>{to == null ? 'Choose a time.' : 'That time has passed. Choose a later one.'}</p> : out ? (
          <p>This runs {lasting(out.over)} into {out.stuck.pin ? `${out.wall.name} at ${clock(out.wall.at)}, which keeps its time.` : `${out.wall.name}.`} {out.next ? 'It can fit like this:' : 'No task before it can give that much, and a practice is never cut short.'}</p>
        ) : <p>{others.length ? 'This moves with it, for today:' : 'Nothing else has to move.'}</p>}
        {others.length > 0 && <ul>{others.map((m) => <li key={m.id}><b>{m.name}</b><span>{m.text}</span></li>)}</ul>}
      </div>
      <div className="act">
        <button type="button" className="btn main" disabled={late} onClick={() => act(out?.next || next, said)}>{late ? 'Move it' : out && !out.next ? (more ? 'Take it anyway' : 'Move it anyway') : more ? `Take ${lasting(by)}` : `Move to ${clock(to)}`}</button>
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
      </div>
      {!more && <button type="button" className="quiet" onClick={() => { leaveOut(now, x); onClose(); }}>Leave it out today</button>}
    </Dialog>
  );
}

function About({ x, now, saved, only, onShift, onClose }) {
  const { plan } = useSession();
  const { key, min, day } = now;
  const c = day.live?.[x.id] || {};
  const finished = isDone(x, day);
  const doing = isDoing(x, day, min);
  const seq = x.seq && plan.sequences.find((q) => q.id === x.seq);
  const parts = seq ? practicesIn(seq) : [];
  const left = leftOf(seq, x.id, day); // of a practice sat only in part
  const part = (p) => <li key={p.id}><b>{p.name}</b><span>{left.length > 0 && !left.includes(p.id) ? 'Sat today' : long(practiceSec(p))}</span></li>;
  const and = (fn) => () => {
    fn(now, x);
    onClose();
  };
  const levels = (v) => {
    mark(key, 'yog', x.id, v);
    if (v == null) return undone(now, x);
    if (!finished) setToday(key, finish(day.live || {}, x, min));
    return onClose();
  };
  return (
    <Dialog title={x.name} onClose={onClose}>
      <p>{PRAHARS[x.prahar].name}{!only ? `, ${clock(x.start)} to ${clock(x.end)}` : x.timed ? `, from ${clock(x.start)}` : ''}, {lasting(x.end - x.start)}</p>
      {x.note && <p className="mind">{x.note}</p>}
      {parts.length > 1 && (seq.blocks.some(isGroup) ? (
        <div className="madeup">
          {seq.blocks.filter((b) => b.steps.length).map((b) => (isGroup(b) ? (
            <details key={b.id} name="made"><summary><b>{blockName(b)}</b><span>{long(blockSec({ ...b, ready: 0 }, plan.settle))}</span></summary><ol>{b.steps.map(part)}</ol></details>
          ) : <ol key={b.id}>{b.steps.map(part)}</ol>))}
        </div>
      ) : <ol className="madeup">{parts.map(part)}</ol>)}
      <div className="act">
        {!finished && x.seq && <Link className="btn main" to={`/sit/day-${x.id}`}><Icon name="play" />{saved ? 'Continue' : 'Begin'}</Link>}
        {finished && left.length > 0 && <Link className="btn main" to={`/sit/day-${x.id}`}><Icon name="play" />Sit what is left, {lasting(minutesOf(onlyParts(seq, left), plan.settle))}</Link>}
        {!finished && !x.seq && (doing
          ? <button type="button" className="btn main" onClick={and(done)}>Done</button>
          : <><button type="button" className="btn main" onClick={and(begin)}>Start now</button>{x.start <= min && <button type="button" className="btn" onClick={and(done)}>Already done</button>}</>)}
        {finished && !x.seq && <button type="button" className="btn" onClick={and(undone)}>Not done yet</button>}
      </div>
      {x.seq && (
        <div className="marked-by-hand">
          <p>{finished ? 'How fully were you in it?' : 'Already sat without Trikalay? How fully?'}</p>
          <Levels label={`How fully you did ${x.name}`} value={day.yog?.[x.id]} onChange={levels} />
        </div>
      )}
      {!finished && (
        <>
          <h3>For today only</h3>
          <ul className="picklist">
            {!only && !doing && <li><button type="button" onClick={() => onShift(x, false)}><b>Another time</b><Icon name="next" /></button></li>}
            {!only && <li><button type="button" onClick={() => onShift(x, true)}><b>More time</b><Icon name="next" /></button></li>}
            {!only && (c.at != null || c.more) && <li><button type="button" onClick={() => { shiftToday(key, x.id, { at: null, more: null, laid: null, want: null }); onClose(); }}><b>Back to its own time</b></button></li>}
            <li><button type="button" onClick={and(leaveOut)}><b>Leave it out</b></button></li>
          </ul>
          {!x.seq && !x.pin && <label className="check"><input type="checkbox" checked={!!c.flex} onChange={(e) => shiftToday(key, x.id, { flex: e.target.checked })} /><span>Shorten this first if I run late</span></label>}
        </>
      )}
      <div className="foot">
        {x.extra ? <span className="mut">Only in today</span> : <Link className="text" to={`/yog/customise?open=${x.id}`}>Change it for every day</Link>}
        <button type="button" className="quiet" onClick={onClose}>Close</button>
      </div>
    </Dialog>
  );
}

export function TodaySheet({ sheet, ...rest }) {
  return sheet.how === 'about' ? <About x={sheet.x} {...rest} /> : <Shift key={sheet.how} x={sheet.x} more={sheet.how === 'more'} {...rest} />;
}
