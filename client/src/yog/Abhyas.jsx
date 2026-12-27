import { useState } from 'react';
import { Link } from 'react-router';
import { PRAHARS, basePlan, clock, lasting, praharAt } from '../../../shared/day.js';
import { arcs, finish, inFront, isDoing, isDone, wayOut } from '../../../shared/follow.js';
import { asks, followOf } from '../../../shared/only.js';
import { plansIn, usingOf } from '../../../shared/plans.js';
import { roseLate } from '../../../shared/refit.js';
import { leftOf } from '../../../shared/some.js';
import { sleepOf, typeOf } from '../../../shared/shape.js';
import { LEVELS } from '../../../shared/track.js';
import Icon from '../Icon.jsx';
import { setDay, setToday, shiftToday } from '../lib/marks.js';
import { beforeBegan } from '../../../shared/sankalp.js';
import { savedSitting } from '../lib/paused.js';
import { changePlan, useSession, useToday } from '../lib/session.js';
import { DayLine, WaitingActs, useSankalp, waitingWords } from '../sankalp/bits.jsx';
import Yesterday from '../ui/Yesterday.jsx';
import { Empty, Waiting } from '../ui/bits.jsx';
import PraharHead, { Free, Times } from './PraharHead.jsx';
import DayCircle from './DayCircle.jsx';
import { AskWay, JustToday, OnlyToday, Ways } from './Only.jsx';
import { PlansDialog } from './Plans.jsx';
import { Arrange, Changed, Door, Preview, Tier, Tiers } from './Refit.jsx';
import { Rest } from './Rest.jsx';
import { TodaySheet, begin, done, leaveOut } from './Today.jsx';
import { blockName, dayNow, faceOf } from './sequences.js';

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

// One prahar of the thread. Only one is open at a time, so the whole day stays in sight.
function Prahar({ i, part, items, now, front, here, sleep, sleepAt, shown, onToggle, onOpen }) {
  const { min, day, key } = now;
  const { plan } = useSession();
  const face = (x) => (x.seq ? faceOf(plan.sequences.find((q) => q.id === x.seq)) : typeOf(x));
  const nextUp = items.findIndex((x) => x.start > min);
  const count = items.filter((x) => isDone(x, day)).length;
  const line = here === i && front && !(front?.start <= min && front.end > min) && <li key="now" className="nowline"><time>{clock(min)}</time><i /><span>Now</span></li>;
  return (
    <>
      <PraharHead
        i={i} from={part.from} to={part.to} items={items} open={shown} onToggle={onToggle} className={part.lit ? 'lit' : ''} more={sleepAt && `sleep at ${clock(sleepAt)}`}
        status={part.lit ? 'Lit' : part.sits > 1 ? `${part.kept} of ${part.sits}` : !shown && count > 0 ? `${count} of ${items.length} done` : ''}
      />
      {shown && items.flatMap((x, n) => {
        const finished = isDone(x, day);
        const level = day.yog?.[x.id];
        const isFront = front?.id === x.id;
        const doing = isDoing(x, day, min);
        const missed = x.seq && !finished && !doing && x.end <= min;
        const left = finished ? leftOf(x.seq && plan.sequences.find((q) => q.id === x.seq), x.id, day).length : 0;
        const about = [
          level != null ? LEVELS[level].name : finished ? 'Done' : missed ? 'Still open' : lasting(x.end - x.start),
          left > 0 && `${left} ${left === 1 ? 'part' : 'parts'} left`,
          doing ? 'going on' : isFront && x.start <= min && !missed && 'now',
          !finished && !doing && x.start !== x.was && `moved from ${clock(x.was)}`,
          !finished && x.end - x.start < x.dur && `${lasting(x.dur - (x.end - x.start))} shorter`,
        ].filter(Boolean);
        return [
          <Free key={`free-${x.id}`} from={n ? items[n - 1].end : part.from} to={x.start} />,
          n === nextUp && line,
          <li key={x.id} className="row">
            <button type="button" className={`bead at${x.seq ? '' : ' still'}${finished ? ' done' : ''}${isFront ? ' front' : ''}`} onClick={() => onOpen(x)}>
              <Times x={x} />
              <i><Icon name={face(x)} /></i>
              <span><b>{x.name}</b><small>{about.join(', ')}</small></span>
              {!finished && x.pin && <Icon name="pin" />}
              {!finished && <Tier x={x} />}
              {x.seq && finished && level > 0 && <Icon name="check" />}
            </button>
            {!x.seq && (finished || x.start <= min) && (
              <button type="button" className={`tick${finished ? ' on' : ''}`} aria-pressed={finished} aria-label={`${x.name} is done`} onClick={() => (finished ? shiftToday(key, x.id, { s: null, f: null }) : setToday(key, finish(day.live || {}, x, min)))}><Icon name="check" /></button>
            )}
          </li>,
        ];
      })}
      {shown && nextUp < 0 && line}
      {shown && sleepAt && <Free from={items.at(-1)?.end ?? part.from} to={sleepAt} />}
      {shown && sleep}
    </>
  );
}

// The day as it was made, before its sankalp begins: nothing in it is late, and any practice can still be sat.
function Ahead({ s, choose, onWays }) {
  const { plan, day, min } = s;
  const { base } = dayNow(plan, {}, min);
  const [when, title, text] = waitingWords(s);
  const [open, setOpen] = useState(null);
  const parts = arcs(plan, base, {});
  const face = (x) => (x.seq ? faceOf(plan.sequences.find((q) => q.id === x.seq)) : typeOf(x));
  const sleep = sleepOf(plan);
  const row = (x) => {
    const level = day.yog?.[x.id];
    const inside = <><Times x={x} /><i><Icon name={face(x)} /></i><span><b>{x.name}</b><small>{lasting(x.dur)}{level != null && `, sat today: ${LEVELS[level].name}`}</small></span></>;
    return <li key={x.id} className="row">{x.seq ? <Link className="bead at" to={`/sit/day-${x.id}`}>{inside}<Icon name="play" /></Link> : <p className="bead at still">{inside}</p>}</li>;
  };
  return (
    <div className="desk abhyas">
      <section className="present" aria-label="Your sankalp">
        <DayCircle parts={parts} live={base} kept={() => false} min={min} still>
          <p>{when}</p>
          <h1 className={title.length > 11 ? 'long' : ''}>{title}</h1>
          <small>{text}</small>
        </DayCircle>
        <div className="act"><WaitingActs path="yog" s={s} /></div>
      </section>
      <section className="thread" aria-label="Your day">
        <header><h2>Your day</h2>{choose}</header>
        <ol className="beads daythread">
          {parts.flatMap((part, i) => {
            const items = base.filter((x) => x.prahar === i);
            return [
              <PraharHead key={i} i={i} from={part.from} to={part.to} items={items} open={open === i} onToggle={() => setOpen(open === i ? null : i)} more={i === 2 && sleep && `sleep at ${clock(sleep.start)}`} />,
              ...(open === i ? items.flatMap((x, n) => [<Free key={`free-${x.id}`} from={n ? items[n - 1].end : part.from} to={x.start} />, row(x)]) : []),
              open === i && i === 2 && sleep && <Free key="free-sleep" from={items.at(-1)?.end ?? part.from} to={sleep.start} />,
              open === i && i === 2 && sleep && <li key="sleep" className="row"><p className="bead at still"><Times x={sleep} /><i><Icon name="moon" /></i><span><b>Sleep</b><small>{lasting(sleep.end - sleep.start)}</small></span></p></li>,
            ];
          })}
        </ol>
        <div className="page-foot"><button className="text" onClick={onWays}>Follow only my sadhana</button></div>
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
  const [unfolded, setUnfolded] = useState(null); // null follows the day: the prahar of now is open
  const [ways, setWays] = useState(false);
  const waysOpen = ways && <Ways onClose={() => setWays(false)} />;
  const [changing, setChanging] = useState(null); // changed | rise | room | page | { back }
  const vow = useSankalp('yog');
  const many = plansIn(plan).length > 1;
  const choose = many && <button className="plan-pick" onClick={() => setPlans(true)}>{usingOf(plan).name}<Icon name="down" /></button>;
  const chooser = plans && <PlansDialog make={false} onClose={() => setPlans(false)} />;
  if (s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem)) return <Waiting />;
  if (asks(plan)) return <AskWay />;
  if (followOf(plan, day) === 'sadhana') return <OnlyToday vow={vow} ahead={vow.state !== 'on'} />;
  if (!plan.yog.length) {
    return (
      <>
        {many && <div className="desk wide">{choose}</div>}
        <Empty title="Give your sadhana a place in the day" to="/yog/browse" act="Find a practice">
          Choose one practice and one part of the day. A few minutes that you truly keep is a real beginning.
        </Empty>
        <div className="desk only-foot"><button className="text" onClick={() => setWays(true)}>Follow only my sadhana instead</button></div>
        {waysOpen}
        {chooser}
      </>
    );
  }
  if (vow.state !== 'on') return <><Ahead s={vow} choose={choose} onWays={() => setWays(true)} />{chooser}{waysOpen}</>;
  const { base, end, live: whole } = dayNow(plan, day, min);
  // On a first day begun in the middle, what came before is left out, unless it was lived anyway.
  const before = base.filter((y) => beforeBegan(vow.v, key, y) && !isDone(y, day) && !isDoing(y, day, min));
  const live = whole.filter((y) => !before.some((z) => z.id === y.id));
  const now = { key, min, day, live, base: base.filter((y) => !before.includes(y)) };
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
  const blocks = x?.seq ? plan.sequences.find((q) => q.id === x.seq).blocks.filter((b) => b.steps.length) : [];
  const [when, length] = x ? telling(front, now) : [];
  const out = wayOut(base, changes, end, min);
  const away = base.filter((y) => !whole.some((z) => z.id === y.id));
  const shifted = Object.values(changes).some((c) => (c.at != null || c.more || c.skip) && c.f == null);
  const late = roseLate(live, day, min);
  const page = plan.page || {};
  const usual = () => setDay(key, { up: min });
  const asPlanned = () => setToday(key, Object.fromEntries(Object.entries(changes).filter(([, c]) => c.s != null).map(([id, c]) => [id, { s: c.s, ...(c.f != null && { f: c.f }) }])), 'Today is as you planned it');
  const opened = sheet && live.find((y) => y.id === sheet.x.id);
  const open = (y) => setSheet({ x: y, how: 'about' });
  const stop = () => setChanging(null);

  return (
    <div className={`desk abhyas${page.first === 'list' ? ' list-first' : ''}`}>
      <section className="present" aria-label="Now">
        <DayLine path="yog" />
        {page.why && plan.why && <p className="whyline"><span>Why you began</span>{plan.why}</p>}
        <DayCircle parts={parts} live={live} kept={(y) => (y.seq ? day.yog?.[y.id] > 0 : isDone(y, day))} front={x} min={min}>
          {late ? (
            <>
              <p>{clock(min)}</p>
              <h1>A fresh start</h1>
              <small>Your day was set for {clock(live[0].start)}</small>
            </>
          ) : x ? (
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
        {!late && x && blocks.length > 1 && <p className="made-of">{blocks.map(blockName).join(', ')}</p>}
        {!late && x?.note && <p className="mind">{x.note}</p>}
        {late ? (
          <div className="act">
            <button className="btn main" onClick={() => setChanging('rise')}>I’m up, lay my day</button>
            {x && (x.seq ? <Link className="btn" to={`/sit/day-${x.id}`}>Begin {x.name}</Link> : <button className="btn" onClick={usual}>Keep my times</button>)}
          </div>
        ) : x ? <div className="act"><Acts front={front} now={now} saved={saved} onSheet={setSheet} /></div>
          : <Rest day={day} dayKey={key} kept={kept} sits={sits} open={front.open} onOpen={open} tomorrow={basePlan(plan.yog, plan.starts)[0]} />}
        {x && complete && <p className="complete">Today’s sadhana is complete.</p>}
        {x && front.open.length > 0 && (
          <button className="still-open" onClick={() => open(front.open[0])}>
            <Icon name={PRAHARS[front.open[0].prahar].id} />
            <span>{front.open[0].name} is still open{front.open.length > 1 && `, and ${front.open.length - 1} more`}</span>
            <Icon name="next" />
          </button>
        )}
        {!late && live.some((y) => !isDone(y, day)) && <Door onOpen={() => setChanging('changed')} />}
        {x && <Yesterday path="yog" />}
      </section>

      <section className="thread" aria-label="Your day">
        <header><h2>Today</h2>{choose}</header>
        <JustToday />
        {out?.over >= SLIGHT && (
          <p className="trouble">
            <span>{out.stuck.pin ? `Your day now runs ${lasting(out.over)} into ${out.wall.name} at ${clock(out.wall.at)}` : `Your day now runs ${lasting(out.over)} into tomorrow`}</span>
            <button type="button" onClick={() => setChanging('room')}>Make room</button>
          </p>
        )}
        <ol className="beads daythread">
          {parts.map((part, i) => {
            const slept = i === 2 && sleep && bed < sleep.end && (
              <li key="sleep" className="row"><p className="bead at still"><Times x={{ start: bed, end: sleep.end }} /><i><Icon name="moon" /></i><span><b>Sleep</b><small>{lasting(sleep.end - bed)}{bed > sleep.start && `, moved from ${clock(sleep.start)}`}</small></span></p></li>
            );
            return <Prahar key={i} i={i} shown={(unfolded ?? here) === i} onToggle={() => setUnfolded((unfolded ?? here) === i ? -1 : i)} sleepAt={i === 2 && sleep && bed < sleep.end && bed} part={part} items={live.filter((y) => y.prahar === i)} now={now} front={x} here={here} sleep={slept} onOpen={open} />;
          })}
        </ol>
        {before.length > 0 && <p className="mut">{new Intl.ListFormat('en-GB').format(before.map((y) => y.name))} came before you began, so {before.length > 1 ? 'they join' : 'it joins'} tomorrow.</p>}
        {(away.length > 0 || shifted) && (
          <div className="today-foot">
            {away.map((y) => <p key={y.id} className="mut">{y.name} {changes[y.id]?.rest ? 'rests today, to make room.' : 'is left out today.'} <button className="text" onClick={() => setChanging({ back: y })}>Bring it back</button></p>)}
            {shifted && <button className="text" onClick={asPlanned}>Put today back as planned</button>}
          </div>
        )}
        <div className="page-foot"><button className="text" onClick={() => setChanging('tiers')}>Set A, B and C</button><button className="text" onClick={() => setChanging('page')}>Arrange this page</button><button className="text" onClick={() => setWays(true)}>Follow only my sadhana</button></div>
      </section>
      {chooser}
      {waysOpen}
      {changing === 'changed' && <Changed now={now} open={[...(x && front.how === 'open' ? [x] : []), ...front.open]} shifted={shifted} onLeave={(y) => leaveOut(now, y)} onBack={asPlanned} onClose={stop} />}
      {changing === 'rise' && <Preview first up title="Your day, from now" now={now} how={{ all: true }} yes="Begin my day" no="My usual times" done="Good morning. Your day is laid." onNo={usual} onClose={stop} />}
      {changing === 'room' && <Preview title="Make room" now={now} how={{}} onClose={stop} />}
      {changing === 'tiers' && <Tiers onClose={stop} />}
      {changing === 'page' && <Arrange page={page} onChange={(p) => changePlan((q) => ({ ...q, page: p }))} onClose={stop} />}
      {changing?.back && <Preview title={`${changing.back.name}, back today`} now={now} how={{ keep: [changing.back.id], ...(changing.back.end <= min && { put: [changing.back.id] }) }} yes="Bring it back" done={`${changing.back.name} is back`} onClose={stop} />}
      {opened && <TodaySheet sheet={{ ...sheet, x: opened }} now={now} saved={savedSitting(key, opened.id)} onShift={(y, more) => setSheet({ x: y, how: more ? 'more' : 'later' })} onClose={() => setSheet(null)} />}
    </div>
  );
}
