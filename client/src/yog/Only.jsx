// Living only one's sadhana: choosing it, the page of today, and shaping it. The logic is in shared/only.js.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { practicesIn } from '../../../shared/breath.js';
import { PRAHARS, clock, hhmm, isTime, lasting, onDay, praharAt } from '../../../shared/day.js';
import { arcs, isDone } from '../../../shared/follow.js';
import { bare, choices, dropOnly, followDay, followOf, followOnly, nextSit, nudgeOnly, onlyNow, onlyOf, timeOnly, toPrahar } from '../../../shared/only.js';
import { usingOf } from '../../../shared/plans.js';
import { leftOf } from '../../../shared/some.js';
import { LEVELS } from '../../../shared/track.js';
import { Dialog } from '../account/ui.jsx';
import Icon from '../Icon.jsx';
import { newId, rechoose, setDay, setToday } from '../lib/marks.js';
import { savedSitting } from '../lib/paused.js';
import { changePlan, getSession, useSession, useToday, whenIn } from '../lib/session.js';
import { DayLine, WaitingActs, waitingWords } from '../sankalp/bits.jsx';
import Yesterday from '../ui/Yesterday.jsx';
import { Empty, toast } from '../ui/bits.jsx';
import { Pick } from '../ui/numbers.jsx';
import { SitCircle } from './DayCircle.jsx';
import { Ask, Panel } from './Part.jsx';
import { Rest } from './Rest.jsx';
import { TodaySheet, leaveOut } from './Today.jsx';
import { Time } from './Item.jsx';
import { blockName, changeOnly, faceOf } from './sequences.js';

const WAYS = [
  { id: 'sadhana', name: 'Only my sadhana', about: 'One practice or several, and nothing else. Times are up to you.', hint: 'Good to begin with' },
  { id: 'day', name: 'My whole day', about: 'Practices, meals, work and sleep, each at its time.' },
];
const nameOf = (id) => WAYS.find((w) => w.id === id).name;

function Cards({ value, onPick, hints }) {
  return (
    <div className="steps3 ways" role="group" aria-label="What your Abhyas follows">
      {WAYS.map((w) => (
        <button key={w.id} type="button" aria-pressed={value === w.id} onClick={() => onPick(w.id)}>
          <Icon name={w.id === 'day' ? 'madhyan' : 'dhyan'} />
          <span><b>{w.name}</b><small>{w.about}</small></span>
          {(value === w.id || (hints && w.hint)) && <em>{value === w.id ? 'Now' : w.hint}</em>}
        </button>
      ))}
    </div>
  );
}

// Which practices, when there is more than one to choose from.
function Which({ onDone, onClose }) {
  const { plan } = useSession();
  const [list] = useState(() => choices(plan, newId));
  const [on, setOn] = useState(() => list.filter((x) => x.on).map((x) => x.id));
  const flip = (id) => setOn(on.includes(id) ? on.filter((x) => x !== id) : [...on, id]);
  return (
    <Dialog title="Which practices?" onClose={onClose}>
      <ul className="beads ticks">
        {list.map((x) => (
          <li key={x.id}>
            <button type="button" className="bead" aria-pressed={on.includes(x.id)} onClick={() => flip(x.id)}>
              <i className="tickmark"><Icon name="check" /></i>
              <span><b>{x.name}</b><small>{PRAHARS[x.prahar].name}, {lasting(x.dur)}</small></span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mut">You can add, move or remove them any time in Customise.</p>
      <div className="act stays">
        <button type="button" className="btn main" disabled={!on.length} onClick={() => onDone(list.filter((x) => on.includes(x.id)).map(bare))}>{on.length === 1 ? 'Follow this one' : `Follow these${on.length ? ` ${on.length}` : ''}`}</button>
        <button type="button" className="btn" onClick={onClose}>Cancel</button>
      </div>
    </Dialog>
  );
}

// The lasting choice. Marks and sankalp stay as they are, and today's own switch is let go.
function useWays(onDone) {
  const { plan } = useSession();
  const { key } = useToday();
  const [which, setWhich] = useState(false);
  const settle = (fn, text) => {
    changePlan(fn);
    setDay(key, { follow: undefined });
    rechoose(key);
    toast(text);
    onDone?.();
  };
  const only = (list) => settle((p) => followOnly(p, list), 'Your Abhyas now follows only your sadhana');
  const pick = (id) => whenIn(() => {
    const p = getSession().plan; // signing in may just have brought it
    if (id === 'day') {
      const out = p.only && usingOf(p).lock ? onlyOf(p).filter((x) => !x.in && !p.yog.some((y) => y.id === x.id)) : [];
      return settle(followDay, out.length ? `${usingOf(p).name} is locked, so ${out[0].name}${out.length > 1 ? ` and ${out.length - 1} more` : ''} waits outside it` : 'Your Abhyas now follows your whole day');
    }
    return choices(p, newId).length > 1 ? setWhich(true) : only(choices(p, newId).map(bare));
  }, 'Sign in to begin your Abhyas');
  return { plan, key, pick, which: which && <Which onDone={only} onClose={() => { setWhich(false); onDone?.(); }} /> };
}

// Asked once, at the start.
export function AskWay() {
  const { pick, which } = useWays();
  return (
    <div className="desk vow">
      <header className="vow-head">
        <h1>What will your Abhyas follow?</h1>
        <p className="sub">You can change this any time. Nothing you have made is lost.</p>
      </header>
      <Cards onPick={pick} hints />
      {which}
    </div>
  );
}

// The same choice later on, and the switch for today alone.
export function Ways({ onClose }) {
  const { plan, key, pick, which } = useWays(onClose);
  const { day } = useToday();
  const lasting = followOf(plan);
  const other = lasting === 'day' ? 'sadhana' : 'day';
  const today = followOf(plan, day) !== lasting;
  const can = other === 'day' ? plan.yog.length > 0 : onlyOf(plan).some((x) => !x.empty);
  if (which) return which;
  return (
    <Dialog title="What your Abhyas follows" onClose={onClose}>
      <Cards value={lasting} onPick={(id) => (id === lasting ? onClose() : pick(id))} />
      {can && (
        <label className="check">
          <input type="checkbox" checked={today} onChange={(e) => { justToday(key, e.target.checked && other); onClose(); }} />
          <span>Today, {other === 'day' ? 'my whole day' : 'only my sadhana'}<small>For a day of travel, or any day unlike the others. Tomorrow is as usual.</small></span>
        </label>
      )}
      <button type="button" className="quiet" onClick={onClose}>Close</button>
    </Dialog>
  );
}
function justToday(key, follow) {
  setDay(key, { follow: follow || undefined });
  rechoose(key);
  toast(follow ? `${nameOf(follow)}, for today` : 'Today is as usual again');
}
// Said on the page while today is lived in the other way.
export function JustToday() {
  const { plan } = useSession();
  const { key, day } = useToday();
  if (followOf(plan, day) === followOf(plan)) return null;
  return <p className="just-today"><span>{nameOf(followOf(plan, day))}, for today</span><button type="button" className="text" onClick={() => justToday(key, null)}>Back to {nameOf(followOf(plan)).toLowerCase()}</button></p>;
}

const howLong = (x) => `${isTime(x.at) ? `${clock(onDay(x.at, ['00:00']))}, ` : ''}${lasting(x.dur)}`;

function Acts({ front, saved, onOpen }) {
  const { x, how } = front;
  const ahead = how === 'next';
  return (
    <div className="act">
      <Link className={`btn${ahead ? '' : ' main'}`} to={`/sit/day-${x.id}`}><Icon name="play" />{saved ? 'Continue' : ahead ? 'Begin early' : 'Begin'}</Link>
      {how === 'doing' && <button className="btn" onClick={() => onOpen(x)}>I have finished</button>}
    </div>
  );
}
function telling({ x, how }, day) {
  if (how === 'doing') return `Since ${clock(day.live[x.id].s)}`;
  if (how === 'waits') return 'It waits for you';
  if (how === 'next') return x.timed ? `At ${clock(x.start)}` : `In ${PRAHARS[x.prahar].name}`;
  return x.timed ? `Any time from ${clock(x.start)}` : PRAHARS[x.prahar].name;
}

// Today, with only the chosen practices in it. `ahead` is the page before its sankalp begins.
export function OnlyToday({ vow, ahead }) {
  const { plan } = useSession();
  const { key, min, day } = useToday();
  const [sheet, setSheet] = useState(null);
  const [ways, setWays] = useState(false);
  const { base, live: all } = onlyNow(plan, day);
  const live = ahead ? base : all;
  const page = plan.page || {};
  const foot = <div className="page-foot"><Link className="text" to="/yog/customise">Change my sadhana</Link><button className="text" onClick={() => setWays(true)}>Follow my whole day</button></div>;
  if (!base.length) {
    return (
      <>
        <Empty title="Choose your sadhana" to="/yog/customise" act="Choose a practice">One practice is enough. A few minutes that you truly keep is a real beginning.</Empty>
        <div className="desk only-foot"><button className="text" onClick={() => setWays(true)}>Follow my whole day instead</button></div>
        {ways && <Ways onClose={() => setWays(false)} />}
      </>
    );
  }
  const front = nextSit(live, day, min, praharAt(min, plan.starts));
  const { x } = front;
  const kept = live.filter((y) => day.yog?.[y.id] > 0).length;
  const complete = live.length > 0 && kept === live.length;
  const parts = arcs(plan, live, day);
  const away = base.filter((y) => !live.includes(y));
  const now = { key, min, day, live, base };
  const seqOf = (y) => plan.sequences.find((q) => q.id === y.seq);
  const blocks = x ? seqOf(x).blocks.filter((b) => b.steps.length) : [];
  const [when, title, text] = ahead ? waitingWords(vow) : x ? [telling(front, day), x.name, lasting(x.dur)] : [kept ? `${kept} of ${live.length} practices` : 'The day is done', complete ? 'All is lit' : 'Rest well', complete ? 'Let it rest in you' : 'Tomorrow is a fresh morning'];
  const open = (y) => setSheet({ x: y, how: 'about' });
  const opened = sheet && live.find((y) => y.id === sheet.x.id);
  const back = (y) => { const { [y.id]: { skip: _s, rest: _r, ...c }, ...rest } = day.live; setToday(key, { ...rest, ...(Object.keys(c).length && { [y.id]: c }) }, `${y.name} is back`); };

  const row = (y) => {
    const level = day.yog?.[y.id];
    const finished = isDone(y, day);
    const left = finished ? leftOf(seqOf(y), y.id, day).length : 0;
    const about = [level != null ? LEVELS[level].name : howLong(y), left > 0 && `${left} ${left === 1 ? 'part' : 'parts'} left`, !finished && !ahead && y === x && front.how === 'doing' && 'going on'].filter(Boolean).join(', ');
    const inside = <><i><Icon name={faceOf(seqOf(y))} /></i><span><b>{y.name}</b><small>{about}</small></span></>;
    return (
      <li key={y.id} className="row">
        {ahead ? <Link className="bead" to={`/sit/day-${y.id}`}>{inside}<Icon name="play" /></Link>
          : <button type="button" className={`bead${finished ? ' done' : ''}${y === x ? ' front' : ''}`} onClick={() => open(y)}>{inside}{finished && level > 0 && <Icon name="check" />}</button>}
      </li>
    );
  };
  return (
    <div className={`desk abhyas only${page.first === 'list' ? ' list-first' : ''}`}>
      <section className="present" aria-label="Now">
        {!ahead && <DayLine path="yog" />}
        {!ahead && page.why && plan.why && <p className="whyline"><span>Why you began</span>{plan.why}</p>}
        <SitCircle items={live} kept={(y) => day.yog?.[y.id] > 0} front={ahead ? null : x}>
          <p>{when}</p>
          <h1 className={title.length > (ahead ? 11 : 13) ? 'long' : ''}>{title}</h1>
          <small>{text}</small>
        </SitCircle>
        {ahead ? <div className="act"><WaitingActs path="yog" s={vow} /></div> : (
          <>
            {x && blocks.length > 1 && <p className="made-of">{blocks.map(blockName).join(', ')}</p>}
            {x?.note && <p className="mind">{x.note}</p>}
            {x ? <Acts front={front} saved={savedSitting(key, x.id)} onOpen={open} /> : <Rest day={day} dayKey={key} tomorrow={base[0]} />}
            {front.open.length > 0 && (
              <button className="still-open" onClick={() => open(front.open[0])}>
                <Icon name={PRAHARS[front.open[0].prahar].id} />
                <span>{front.open[0].name} waits for you{front.open.length > 1 && `, and ${front.open.length - 1} more`}</span>
                <Icon name="next" />
              </button>
            )}
            {x && <Yesterday path="yog" />}
          </>
        )}
      </section>
      <section className="thread" aria-label="Your sadhana">
        <header><h2>My sadhana</h2>{!ahead && <span className="mut">{kept} of {live.length}</span>}</header>
        <JustToday />
        {PRAHARS.map((p, i) => {
          const items = live.filter((y) => y.prahar === i);
          return items.length > 0 && (
            <div key={p.id} className={`own-part${parts[i].lit ? ' lit' : ''}`}>
              <h3><Icon name={p.id} />{p.name}{parts[i].lit && <em>Lit</em>}</h3>
              <ol className="beads">{items.map(row)}</ol>
            </div>
          );
        })}
        {!ahead && away.map((y) => <p key={y.id} className="mut">{y.name} is left out today. <button className="text" onClick={() => back(y)}>Bring it back</button></p>)}
        {foot}
      </section>
      {ways && <Ways onClose={() => setWays(false)} />}
      {opened && <TodaySheet only sheet={{ ...sheet, x: opened }} now={now} saved={savedSitting(key, opened.id)} onLeave={() => leaveOut(now, opened)} onClose={() => setSheet(null)} />}
    </div>
  );
}

function OnlyPanel({ x, same, onClose }) {
  const [open, setOpen] = useState('when');
  const flip = (id) => () => setOpen(open === id ? '' : id);
  const own = isTime(x.at);
  const i = same.findIndex((y) => y.id === x.id);
  const opening = () => hhmm(onDay(getSession().plan.starts[x.prahar], ['00:00']));
  return (
    <Panel title={x.name} sub={`${PRAHARS[x.prahar].name}, ${howLong(x)}`} onClose={onClose}>
      <div className="open-practice">
        <Link className="btn main" to={`/yog/customise/${x.seq}`}>Open the practice</Link>
        <p className="mut">{x.empty ? 'It has no parts yet.' : `${lasting(x.dur)}, set by its parts.`}</p>
      </div>
      <Ask q="When?" answer={`${PRAHARS[x.prahar].name}${own ? `, ${clock(onDay(x.at, ['00:00']))}` : ', any time'}`} open={open === 'when'} onOpen={flip('when')}>
        <Pick label="Part of the day" value={x.prahar} options={PRAHARS.map((p, n) => ({ id: n, name: p.name }))} onPick={(p) => p !== x.prahar && changeOnly((q) => toPrahar(q, x.id, p))} />
        <Pick label="A time, if you want one" value={own} options={[{ id: false, name: 'Any time' }, { id: true, name: 'At a time' }]} onPick={(yes) => yes !== own && changeOnly((q) => timeOnly(q, x.id, yes ? opening() : null))} />
        {own && <Time label="From" value={x.at} onChange={(t) => changeOnly((q) => timeOnly(q, x.id, t))} />}
        {own && <p className="mut">It never makes you late. The practice waits for you.</p>}
        {same.length > 1 && (
          <div className="act near">
            <button type="button" className="btn" disabled={!i} onClick={() => changeOnly((q) => nudgeOnly(q, x.id, -1))}><Icon name="up" />Earlier</button>
            <button type="button" className="btn" disabled={i === same.length - 1} onClick={() => changeOnly((q) => nudgeOnly(q, x.id, 1))}><Icon name="down" />Later</button>
          </div>
        )}
      </Ask>
      <footer><button type="button" className="quiet red" onClick={() => { onClose(); changeOnly((q) => dropOnly(q, x.id), `${x.name} is out of your sadhana`); }}>Remove from my sadhana</button></footer>
    </Panel>
  );
}

// Customise, when only the sadhana is followed: three parts of the day, and practices in them.
export function OnlyCustomise({ onAdd, children }) {
  const { plan } = useSession();
  const [params, setParams] = useSearchParams();
  const [ways, setWays] = useState(false);
  const list = onlyOf(plan);
  const opened = list.find((x) => x.id === params.get('open'));
  const full = list.filter((x) => !x.empty);
  return (
    <div className={`desk maker only${opened ? ' opened' : ''}`}>
      <div className="thread">
        <div className="maker-head"><h1>My sadhana</h1></div>
        <p className="sub">{full.length ? `${full.length === 1 ? '1 practice' : `${full.length} practices`}, ${lasting(full.reduce((a, x) => a + x.dur, 0))} each day.` : 'Begin with one practice, in any part of the day.'}</p>
        {PRAHARS.map((p, i) => (
          <div key={p.id} className="own-part">
            <h3><Icon name={p.id} />{p.name}<button type="button" className="icon-btn" aria-label={`Add to ${p.name}`} onClick={() => onAdd(i)}><Icon name="plus" /></button></h3>
            <ol className="beads">
              {list.filter((x) => x.prahar === i).map((x) => {
                const q = plan.sequences.find((y) => y.id === x.seq);
                const n = practicesIn(q).length;
                return (
                  <li key={x.id}>
                    <button type="button" className="bead" aria-current={opened?.id === x.id || undefined} onClick={() => setParams({ open: x.id }, { replace: true, preventScrollReset: true })}>
                      <i><Icon name={faceOf(q)} /></i><span><b>{x.name}</b><small>{x.empty ? 'Not begun yet' : `${howLong(x)}${n > 1 ? `, ${n} parts` : ''}`}</small></span><Icon name="next" />
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
        <div className="page-foot"><button type="button" className="text" onClick={() => setWays(true)}>Follow my whole day</button></div>
        {children}
      </div>
      {opened && <OnlyPanel key={opened.id} x={opened} same={list.filter((x) => x.prahar === opened.prahar)} onClose={() => setParams({}, { replace: true, preventScrollReset: true })} />}
      {ways && <Ways onClose={() => setWays(false)} />}
    </div>
  );
}
