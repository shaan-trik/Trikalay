import { useState } from 'react';
import { Link } from 'react-router';
import { practicesIn } from '../../../shared/breath.js';
import { PRAHARS, basePlan, clock, lasting, onDay, praharAt } from '../../../shared/day.js';
import { arcs, finish, inFront, isDoing, isDone, wayOut } from '../../../shared/follow.js';
import { plansIn, usingOf } from '../../../shared/plans.js';
import { sleepOf, typeOf } from '../../../shared/shape.js';
import { LEVELS } from '../../../shared/track.js';
import Icon from '../Icon.jsx';
import { setToday, shiftToday } from '../lib/marks.js';
import { beforeBegan } from '../../../shared/sankalp.js';
import { savedSitting } from '../lib/paused.js';
import { changeDay, useSession, useToday } from '../lib/session.js';
import { DayLine, WaitingActs, useSankalp, waitingWords } from '../sankalp/bits.jsx';
import Yesterday from '../ui/Yesterday.jsx';
import { Empty, Note, Waiting } from '../ui/bits.jsx';
import DayCircle from './DayCircle.jsx';
import { PlansDialog } from './Plans.jsx';
import { TodaySheet, begin, done } from './Today.jsx';
import { blockName, dayNow } from './sequences.js';

const SLIGHT = 5; // minutes of overlap that are not worth a word
const SOON = 10; // minutes before its time, when Begin becomes the main thing to do

// The words in the middle of the circle: when, what, how long.
function telling({ x, how }, { min, day }) {
  const len = lasting(x.end - x.start);
  if (how === 'doing') {
    const c = day.live[x.id];
    const left = c.s + x.dur + (c.more || 0) - min;
    return [`Since ${clock(c.s)}`, left > 0 ? `${lasting(left)} left` : left < 0 ? `${lasting(-left)} over` : 'Its time is complete'];
  }
  if (how === 'now') return min - x.start > 5 && x.seq ? [`It was set for ${clock(x.start)}`, len] : ['Now', `${len}, until ${clock(x.end)}`];
  if (how === 'open') return [`It was set for ${clock(x.start)}`, len];
  return [`At ${clock(x.start)}, in ${lasting(x.start - min)}`, len];
}

function Acts({ front, now, saved, onSheet }) {
  const { x, how } = front;
  const { min } = now;
  if (how === 'doing' && !x.seq) {
    return (
      <>
        <button className="btn main" onClick={() => done(now, x)}><Icon name="check" />Done</button>
        <button className="btn" onClick={() => onSheet({ x, how: 'more' })}>Need more time</button>
      </>
    );
  }
  const early = how === 'next' && x.start - min > SOON;
  const word = saved ? 'Continue' : `${x.seq ? 'Begin' : 'Start'}${early ? ' early' : ''}`;
  const look = `btn${early ? '' : ' main'}`;
  return (
    <>
      {x.seq ? <Link className={look} to={`/sit/day-${x.id}`}><Icon name="play" />{word}</Link> : <button className={look} onClick={() => begin(now, x)}>{word}</button>}
      {how === 'doing' ? <button className="btn" onClick={() => onSheet({ x, how: 'about' })}>I have finished</button>
        : !(early && x.pin) && <button className="btn" onClick={() => onSheet({ x, how: 'later' })}>{early ? 'Move it' : 'Not now'}</button>}
    </>
  );
}

// One prahar of the thread. What is behind folds away, unless a practice in it is still open.
function Prahar({ i, part, items, now, front, here, sleep, onOpen }) {
  const { min, day, key } = now;
  const { plan } = useSession();
  const past = here > i;
  const [open, setOpen] = useState(null);
  const shown = open ?? (!past || items.some((x) => x.seq && !isDone(x, day)));
  const p = PRAHARS[i];
  const face = (x) => (x.seq ? plan.sequences.find((q) => q.id === x.seq)?.blocks[0]?.kind || 'dhyan' : typeOf(x));
  const nextUp = items.findIndex((x) => x.start > min);
  const count = items.filter((x) => isDone(x, day)).length;
  const line = here === i && front && !(front?.start <= min && front.end > min) && <li key="now" className="nowline"><time>{clock(min)}</time><i /><span>Now</span></li>;
  return (
    <>
      <li className={`prahar${part.lit ? ' lit' : ''}`}>
        <button type="button" className="prahar-name" aria-expanded={items.length ? shown : undefined} disabled={!items.length} onClick={() => setOpen(!shown)}>
          <time>{clock(part.from)}</time><Icon name={p.id} /><h2>{p.name}</h2>
          <small>{part.lit ? 'Lit' : part.sits > 1 ? `${part.kept} of ${part.sits} practices` : !shown && items.length ? `${count} of ${items.length} done` : ''}</small>
          {items.length > 0 && <Icon name={shown ? 'up' : 'down'} />}
        </button>
      </li>
      {shown && items.flatMap((x, n) => {
        const finished = isDone(x, day);
        const level = day.yog?.[x.id];
        const isFront = front?.id === x.id;
        const doing = isDoing(x, day, min);
        const missed = x.seq && !finished && !doing && x.end <= min;
        const about = [
          level != null ? LEVELS[level].name : finished ? 'Done' : missed ? 'Still open' : lasting(x.end - x.start),
          doing ? 'going on' : isFront && x.start <= min && !missed && 'now',
          !finished && !doing && x.start !== x.was && `moved from ${clock(x.was)}`,
          !finished && x.end - x.start < x.dur && `${lasting(x.dur - (x.end - x.start))} shorter`,
        ].filter(Boolean);
        return [
          n === nextUp && line,
          <li key={x.id} className="row">
            <button type="button" className={`bead at${x.seq ? '' : ' still'}${finished ? ' done' : ''}${isFront ? ' front' : ''}`} onClick={() => onOpen(x)}>
              <time>{clock(x.start)}</time>
              <i><Icon name={face(x)} /></i>
              <span><b>{x.name}</b><small>{about.join(', ')}</small></span>
              {!finished && x.pin && <Icon name="pin" />}
              {x.seq && finished && level > 0 && <Icon name="check" />}
            </button>
            {!x.seq && (finished || x.start <= min) && (
              <button type="button" className={`tick${finished ? ' on' : ''}`} aria-pressed={finished} aria-label={`${x.name} is done`} onClick={() => (finished ? shiftToday(key, x.id, { s: null, f: null }) : setToday(key, finish(day.live || {}, x, min)))}><Icon name="check" /></button>
            )}
          </li>,
        ];
      })}
      {shown && nextUp < 0 && line}
      {i === 2 && sleep}
    </>
  );
}

function Rest({ day, dayKey, tomorrow, kept, sits, open, onOpen }) {
  const keep = (better) => changeDay(dayKey, (d) => ({ ...d, notes: { ...d.notes, yog: { ...d.notes?.yog, better: better.trim() } } }));
  return (
    <div className="resting">
      {sits > 0 && kept < sits && open.length > 0 && <p className="mut">One sitting is a complete day. If you still want to sit, <button className="text" onClick={() => onOpen(open[0])}>{open[0].name}</button> is here.</p>}
      <Note rows={2} max={400} label="One line about today, for tomorrow’s you" hint="I sat before looking at the phone." value={day.notes?.yog?.better || ''} onSave={keep} />
      {tomorrow && <p className="mut">Tomorrow opens with {tomorrow.name} at {clock(tomorrow.start)}.</p>}
    </div>
  );
}

// The day as it was made, before its sankalp begins: nothing in it is late, and any practice can still be sat.
function Ahead({ s, choose }) {
  const { plan, day, min } = s;
  const { base } = dayNow(plan, {}, min);
  const [when, title, text] = waitingWords(s);
  const face = (x) => (x.seq ? plan.sequences.find((q) => q.id === x.seq)?.blocks[0]?.kind || 'dhyan' : typeOf(x));
  const sleep = sleepOf(plan);
  const row = (x) => {
    const level = day.yog?.[x.id];
    const inside = <><time>{clock(x.start)}</time><i><Icon name={face(x)} /></i><span><b>{x.name}</b><small>{lasting(x.dur)}{level != null && `, sat today: ${LEVELS[level].name}`}</small></span></>;
    return <li key={x.id} className="row">{x.seq ? <Link className="bead at" to={`/sit/day-${x.id}`}>{inside}<Icon name="play" /></Link> : <p className="bead at still">{inside}</p>}</li>;
  };
  return (
    <div className="desk abhyas">
      <section className="present" aria-label="Your sankalp">
        <DayCircle parts={arcs(plan, base, {})} live={base} kept={() => false} min={min} still>
          <p>{when}</p>
          <h1 className={title.length > 11 ? 'long' : ''}>{title}</h1>
          <small>{text}</small>
        </DayCircle>
        <div className="act"><WaitingActs path="yog" s={s} /></div>
      </section>
      <section className="thread" aria-label="Your day">
        <header><h2>Your day</h2>{choose}</header>
        <ol className="beads daythread">
          {PRAHARS.flatMap((p, i) => [
            <li key={p.id} className="prahar"><p className="prahar-name"><time>{clock(onDay(plan.starts[i], plan.starts))}</time><Icon name={p.id} /><b>{p.name}</b></p></li>,
            ...base.filter((x) => x.prahar === i).map(row),
          ])}
          {sleep && <li className="row"><p className="bead at still"><time>{clock(sleep.start)}</time><i><Icon name="moon" /></i><span><b>Sleep</b><small>{lasting(sleep.end - sleep.start)}</small></span></p></li>}
        </ol>
      </section>
    </div>
  );
}

export default function YogAbhyas() {
  const s = useSession();
  const { plan } = s;
  const { key, min, day } = useToday();
  const [sheet, setSheet] = useState(null);
  const [plans, setPlans] = useState(false);
  const vow = useSankalp('yog');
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
  if (vow.state !== 'on') return <><Ahead s={vow} choose={choose} />{chooser}</>;
  const { base, end, live: whole } = dayNow(plan, day, min);
  // On a first day begun in the middle, what came before is left out, unless it was lived anyway.
  const before = base.filter((y) => beforeBegan(vow.v, key, y) && !isDone(y, day) && !isDoing(y, day, min));
  const live = whole.filter((y) => !before.some((z) => z.id === y.id));
  const now = { key, min, day, live };
  const changes = day.live || {};
  const sleep = sleepOf(plan);
  const bed = sleep ? Math.max(sleep.start, ...live.map((x) => x.end)) : Infinity;
  const here = praharAt(min, plan.starts);
  const front = inFront(live, day, min, { bed, here });
  const { x } = front;
  const parts = arcs(plan, live, day);
  const sits = parts.reduce((a, p) => a + p.sits, 0);
  const kept = parts.reduce((a, p) => a + p.kept, 0);
  const complete = sits > 0 && kept === sits;
  const saved = x && savedSitting(key, x.id);
  const blocks = x?.seq ? plan.sequences.find((q) => q.id === x.seq).blocks : [];
  const [when, length] = x ? telling(front, now) : [];
  const out = wayOut(base, changes, end, min);
  const away = base.filter((y) => !whole.some((z) => z.id === y.id));
  const shifted = Object.values(changes).some((c) => (c.at != null || c.more || c.skip) && c.f == null);
  const asPlanned = () => setToday(key, Object.fromEntries(Object.entries(changes).filter(([, c]) => c.s != null).map(([id, c]) => [id, { s: c.s, ...(c.f != null && { f: c.f }) }])), 'Today is as you planned it');
  const opened = sheet && live.find((y) => y.id === sheet.x.id);
  const open = (y) => setSheet({ x: y, how: 'about' });

  return (
    <div className="desk abhyas">
      <section className="present" aria-label="Now">
        <DayLine path="yog" />
        <DayCircle parts={parts} live={live} kept={(y) => (y.seq ? day.yog?.[y.id] > 0 : isDone(y, day))} front={x} min={min}>
          {x ? (
            <>
              <p>{when}</p>
              <h1 className={x.name.length > 13 ? 'long' : ''}>{x.name}</h1>
              <small>{length}</small>
            </>
          ) : (
            <>
              <p>{kept ? `${kept} of ${sits} practices` : 'The day is done'}</p>
              <h1>{complete ? 'All is lit' : 'Rest well'}</h1>
              <small>{complete ? 'Let it rest in you' : 'Tomorrow is a fresh morning'}</small>
            </>
          )}
        </DayCircle>
        {x && blocks.length > 1 && <p className="made-of">{blocks.map(blockName).join(', ')}</p>}
        {x?.note && <p className="mind">{x.note}</p>}
        {x ? <div className="act"><Acts front={front} now={now} saved={saved} onSheet={setSheet} /></div>
          : <Rest day={day} dayKey={key} kept={kept} sits={sits} open={front.open} onOpen={open} tomorrow={basePlan(plan.yog, plan.starts)[0]} />}
        {x && complete && <p className="complete">Today’s sadhana is complete.</p>}
        {x && front.open.length > 0 && (
          <button className="still-open" onClick={() => open(front.open[0])}>
            <Icon name={PRAHARS[front.open[0].prahar].id} />
            <span>{front.open[0].name} is still open{front.open.length > 1 && `, and ${front.open.length - 1} more`}</span>
            <Icon name="next" />
          </button>
        )}
        {x && <Yesterday path="yog" />}
      </section>

      <section className="thread" aria-label="Your day">
        <header><h2>Today</h2>{choose}</header>
        {out?.over >= SLIGHT && (
          <p className="trouble">
            <span>{out.stuck.pin ? `Your day now runs ${lasting(out.over)} into ${out.wall.name} at ${clock(out.wall.at)}` : `Your day now runs ${lasting(out.over)} into tomorrow`}</span>
            {out.next ? <button type="button" onClick={() => setToday(key, out.next, 'Your day fits again')}>{out.label}</button> : <button type="button" onClick={() => open(live.findLast((y) => !isDone(y, day) && y.start < out.wall.at && y !== out.stuck) || out.stuck)}>See what can move</button>}
          </p>
        )}
        <ol className="beads daythread">
          {parts.map((part, i) => {
            const slept = i === 2 && sleep && bed < sleep.end && (
              <li key="sleep" className="row"><p className="bead at still"><time>{clock(bed)}</time><i><Icon name="moon" /></i><span><b>Sleep</b><small>{lasting(sleep.end - bed)}, until {clock(sleep.end)}{bed > sleep.start && `, moved from ${clock(sleep.start)}`}</small></span></p></li>
            );
            return <Prahar key={i} i={i} part={part} items={live.filter((y) => y.prahar === i)} now={now} front={x} here={here} sleep={slept} onOpen={open} />;
          })}
        </ol>
        {before.length > 0 && <p className="mut">{new Intl.ListFormat('en-GB').format(before.map((y) => y.name))} came before you began, so {before.length > 1 ? 'they join' : 'it joins'} tomorrow.</p>}
        {(away.length > 0 || shifted) && (
          <div className="today-foot">
            {away.map((y) => <p key={y.id} className="mut">{y.name} is left out today. <button className="text" onClick={() => shiftToday(key, y.id, { skip: null, flex: null })}>Bring it back</button></p>)}
            {shifted && <button className="text" onClick={asPlanned}>Put today back as planned</button>}
          </div>
        )}
      </section>
      {chooser}
      {opened && <TodaySheet sheet={{ ...sheet, x: opened }} now={now} saved={savedSitting(key, opened.id)} onShift={(y, more) => setSheet({ x: y, how: more ? 'more' : 'later' })} onClose={() => setSheet(null)} />}
    </div>
  );
}
