import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { freeIn, long, practiceSec, practicesIn, seconds, stepsOf, strokeAt, withBlocks } from '../../../shared/breath.js';
import { PRAHARS, clock, lasting, roomAfter } from '../../../shared/day.js';
import { figureName, momentAt, openingOf, storyOf } from '../../../shared/figure.js';
import { arcs, isDone, start as startNow, wayOut } from '../../../shared/follow.js';
import { sitOf } from '../../../shared/only.js';
import { leftOf, onlyParts, partIds, satTo } from '../../../shared/some.js';
import { trackOf } from '../../../shared/joined.js';
import { JOURNEYS, guided, insideOf, leastOf, lengthsOf, limitsOf, nearest } from '../../../shared/journeys.js';
import { hasNaam } from '../../../shared/ready.js';
import Icon from '../Icon.jsx';
import { breathTrack, dropEarly, keepLast, lastOf, openJourney } from '../lib/journey.js';
import { maySleep, stayAwake } from '../lib/awake.js';
import { linksOfSounds } from '../lib/sounds.js';
import { useItem } from '../lib/library.js';
import { mark, setToday, shiftToday } from '../lib/marks.js';
import { savedSitting, saveSitting } from '../lib/paused.js';
import { pauseAudio, time } from '../lib/player.js';
import { changeDay, get, useSession, useToday, whenIn } from '../lib/session.js';
import { createSitting } from '../lib/sitting.js';
import { Broken, Levels, Waiting, toast } from '../ui/bits.jsx';
import { Num, Pick } from '../ui/numbers.jsx';
import Choose from './Choose.jsx';
import Figure from './Figure.jsx';
import Journey from './Journey.jsx';
import { Naam, VOICE, withVoice } from './Part.jsx';
import { dayNow, stepOf } from './sequences.js';
import { trialOf } from './trial.js';
import { Ended, Playhead, momentsOf } from './Watch.jsx';

const MINUTE = { name: 'One minute of breath', steps: [{ name: 'Even breath', kind: 'pranayam', breath: { ratio: [4, 0, 4], rounds: 6, matra: 1, alternate: false, sets: 1 } }] };
const WORDS = { settle: 'Settle', in: 'Breathe in', hold: 'Hold', out: 'Breathe out', empty: 'Hold empty', rest: 'Rest' };
const SOUND = 'trikalay.sound';
const FEEL = [{ id: 'easy', name: 'Easy' }, { id: 'effort', name: 'Some effort' }, { id: 'strained', name: 'Strained' }];
const GUIDES = [{ id: 'full', name: 'Full guide' }, { id: 'soft', name: 'Breath only' }, { id: 'bells', name: 'Bells only' }];
const QUIET = { breath: 'full', tick: false, tone: true, vol: 1 };
const BEADS = 27; // more breaths than this are only counted
const readSound = () => {
  try {
    return { ...QUIET, ...JSON.parse(localStorage.getItem(SOUND)) };
  } catch {
    return QUIET;
  }
};

// What is happening now, in a word and a line under it. `one` is the breath of this practice, if it is counted, and
// `quick` a round of it, if it is fast.
function telling(s, one, quick) {
  if (quick && s.k === 'settle') return ['Settle', `${{ naag: 'Fists beside your shoulders', pranoday: 'Stand, hands on your waist' }[quick.way] || s.name}, ${quick.of > 1 ? `${quick.of} rounds of ` : ''}${quick.reps} breaths`];
  if (quick && s.k === 'rest') return ['Rest', `Breathe as you like. Next, round ${s.next} of ${quick.of}`];
  if (s.k === 'settle') return ['Settle', one ? `${s.name}, ${one.of} ${one.of === 1 ? 'breath' : 'breaths'} of ${one.parts.map((p) => p.sec).join('-')}` : s.name];
  if (one && s.k === 'hold') return ['Hold', 'Only as long as it is easy'];
  if (s.k === 'empty') return [WORDS.empty, 'Stay with the breath out'];
  if (s.k === 'rest') return ['Rest', 'Breathe as you like'];
  if (WORDS[s.k]) return [WORDS[s.k], ''];
  return [s.name, ''];
}
// What has just ended, in a word and a line under it. Nothing when a practice simply runs.
const ALL = ['', '', 'Both have', 'All three have', 'All four have', 'All five have', 'All six have', 'All seven have', 'All eight have', 'All nine have', 'All ten have'];
function ending(m, next) {
  if (m.phase === 'run') return null;
  const one = (n) => `${ALL[n] || 'All of them have'} become one`;
  if (m.phase === 'sitting') {
    const names = [...new Set(m.kinds)].map(figureName);
    return ['Your sitting is complete', names.length > 3 ? 'All of it has become one' : `${new Intl.ListFormat('en-GB').format(names)} have become one`];
  }
  const whole = m.phase === 'whole' || m.n === 1;
  return [whole ? `${figureName(m.kind)} is complete` : `${m.k + 1} of ${m.n} complete`, next ? `Next, ${next}` : m.phase === 'whole' && m.n > 1 ? one(m.n) : `${m.part.name} is done`];
}
// The seconds that are left, or minutes and seconds in a long rest.
const count = (sec) => (sec < 60 ? sec : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
// Where they are, in one calm line. Minutes, not running seconds: it informs and never hurries.
const mins = (sec) => (sec >= 60 ? `${Math.ceil(sec / 60 - 0.05)} min` : 'under a minute');
function placeIn(s, steps, n, of, done, left) {
  const has = (...kinds) => steps.some((x) => x.step === s.step && kinds.includes(x.k));
  const word = has('fast', 'round') ? 'Round' : has('sit') ? 'Set' : has('hold') ? 'Kumbhak' : 'Breath';
  return [of > 1 ? `${word} ${n || 1} of ${of}` : done >= 60 && `${Math.floor(done / 60)} min done`, `${mins(left)} left`].filter(Boolean).join(', ');
}
// Which nostril: the moon is left and the sun is right, as in the Hatha Yoga Pradipika. The open one fills and empties
// with the breath, the other is closed, and the one that comes next is outlined before it is needed.
function Nostrils({ s, next, soon, fill }) {
  const open = s.side;
  const is = (one, side) => one === side || one === 'both';
  const state = (side) => (is(open, side) ? ' open' : !open && is(next, side) ? ` next${soon ? ' soon' : ''}` : '');
  const name = { left: 'the left nostril', right: 'the right nostril', both: 'both nostrils' };
  const say = open ? `Through ${name[open]}` : next ? `Next, ${name[next]}` : '';
  return (
    <div className="nadis" role="img" aria-label={say}>
      {['left', 'right'].map((side) => (
        <div key={side} className={`nadi ${side}${state(side)}`}>
          <b><Icon name={side === 'left' ? 'moon' : 'sun'} />{side === 'left' ? 'Left' : 'Right'}</b>
          <i><u ref={(el) => (fill.current[side] = el)} /></i>
        </div>
      ))}
    </div>
  );
}
// What to do with a fast breath. When there is time to read, it changes with the breath.
function doing({ way, in: wayIn, out }, k) {
  if (way === 'kapalbhati') return 'Throw it out. It comes in by itself';
  if (way === 'pranoday') {
    if (Math.min(wayIn, out) < 1.5) return 'Lean and empty the belly, then rise';
    return k === 'out' ? 'Lean forward, empty the whole belly' : 'Rise up. The breath comes in by itself';
  }
  if (way !== 'naag') return 'As much air as you can, with full force';
  if (Math.min(wayIn, out) < 2) return 'Hands up and open, then down in fists';
  return k === 'out' ? 'Hands down into fists, empty the lungs' : 'Hands straight up and open, fill the lungs';
}
// Fast breath: in and out stand side by side, and each fills for exactly as long as it lasts.
function Strokes({ quick, now, fill }) {
  const free = freeIn(quick);
  const order = [['in', 'In'], ['out', 'Out']];
  if (quick.way === 'pranoday') order.reverse(); // it begins with the breath out
  return (
    <div className="strokes" role="img" aria-label={!free ? 'In and out, both with full force' : 'Out with full force'}>
      {order.map(([k, name]) => (
        <div key={k} className={`${k}${now === k ? ' on' : ''}${k === 'in' && free ? ' by-itself' : ''}`}>
          <b>{name}</b>
          <i><u ref={(el) => (fill.current[k] = el)} /></i>
        </div>
      ))}
    </div>
  );
}
// The words never lie under the controls, on any screen. They move up into the free space below the figure,
// and if that is not enough, what is said twice goes first (`data-fit` in the styles).
const LIFT = 36;
const FITS = 5;
const SIDEWAYS = '(orientation: landscape) and (max-height: 560px)'; // there the words stand beside the figure, under the line of time
function useFit(words, foot, about) {
  const had = useRef({ about: '', n: 0 });
  useLayoutEffect(() => {
    const [w, f] = [words.current, foot.current];
    if (!w || !f) return;
    const is = `${about} ${innerWidth} ${innerHeight}`;
    let n = had.current.about === is ? had.current.n : 0; // what has gone stays away, so nothing jumps with each breath
    w.style.setProperty('--foot', `${f.offsetHeight}px`);
    const lift = matchMedia(SIDEWAYS).matches ? 0 : LIFT;
    let over;
    do {
      w.dataset.fit = n;
      const shown = [...w.children].filter((x) => x.offsetHeight);
      const space = f.offsetTop - 10 - w.offsetTop;
      over = shown.length ? shown.at(-1).offsetTop + shown.at(-1).offsetHeight - Math.min(0, shown[0].offsetTop) - space : 0;
    } while (over > lift && n++ < FITS);
    w.style.setProperty('--lift', `${lift && -Math.max(0, over)}px`);
    had.current = { about: is, n: Math.min(n, FITS) };
  });
}
const SHOWN = 7000; // how long the controls stay after the last touch

// `watch`: only a preview. It plays as it will be, with a playhead, and nothing of it is kept. It holds where to sit.
// `ready`: one dharana by itself, which begins with the minutes someone chose for it last. In a sequence each part keeps its own.
function Sitting({ seq: given, entry, care, settle, back, trial, links, watch, ready, posted }) {
  const go = useNavigate();
  const { key, min, day } = useToday();
  const { plan, days } = useSession();
  const [phase, setPhase] = useState('before'); // before | on | paused | soaking | closing | after
  const [now, setNow] = useState(null);
  const [tools, setTools] = useState(0); // what can be changed stays behind a tap. A new number keeps it open longer
  const [shut, setShut] = useState(false); // eyes closed: a dark screen, and the sound goes on
  const [level, setLevel] = useState(null);
  const [feel, setFeel] = useState(null);
  const [sound, setSound] = useState(() => (watch ? { ...QUIET, vol: readSound().vol } : readSound()));
  const [problem, setProblem] = useState('');
  const [naming, setNaming] = useState(false); // another naam is being chosen
  const [coming, setComing] = useState(false); // begun, and its sounds are on their way
  const run = useRef(null);
  const [words, foot] = [useRef(null), useRef(null)];
  // For a dharana that is a world of its own the minutes and the voice are chosen here, each time.
  const [mine, setMine] = useState(() => {
    const last = ({ naam: _n, ...x }) => x; // the naam came with the part itself
    const of = (x) => (ready ? last(lastOf(insideOf(x))) : posted && lastOf(insideOf(x)).told === false ? { told: false } : {});
    return Object.fromEntries(practicesIn(given).filter(insideOf).map((x) => [x.id, of(x)]));
  });
  const [worlds, setWorlds] = useState({}); // by the id of the item, once they are here
  const [near, setNear] = useState(null); // how much of its first sound is here
  const seq = useMemo(() => {
    const as = (x) => {
      if (!insideOf(x)) return x;
      const y = { ...x, ...mine[x.id] };
      return withVoice(y, guided(y) && worlds[x.from]?.told !== false);
    };
    const q = withBlocks(given);
    return { ...q, blocks: q.blocks.map((b) => ({ ...b, steps: b.steps.map(as) })) };
  }, [given, mine, worlds]);
  const began = useRef(min);
  const ended = useRef(null);
  const over = useRef(false); // no place is kept once it has ended
  const all = useMemo(() => partIds(seq), [seq]);
  // What stopped earlier today comes first, then what is still left of it, and otherwise the whole practice.
  const [kept] = useState(() => {
    const p = entry && savedSitting(key, entry.id);
    return p && p.at > 20 && p.at < p.total - 10 && (p.parts || all).every((x) => all.includes(x)) ? p : null;
  });
  const [rest] = useState(() => (entry ? leftOf(seq, entry.id, day) : []));
  const [again] = useState(() => !!entry && isDone(entry, day)); // sat before today: its time in the day stays as it was
  const [chosen, setChosen] = useState(() => kept?.parts || (rest.length ? rest : all));
  const [some, setSome] = useState(false); // the choice of parts is open
  const skipped = useRef([]);
  const ids = chosen.length ? chosen : all;
  const steps = useMemo(() => stepsOf(onlyParts(seq, ids), settle), [seq, settle, chosen]);
  // For each practice of counted breath: how many, and the parts of one breath.
  const breaths = useMemo(() => {
    const out = {};
    for (const x of steps) if (x.k === 'in') out[x.step] ||= { of: x.of, parts: steps.filter((y) => y.step === x.step && y.n === 1 && ['in', 'hold', 'out'].includes(y.k)) };
    return out;
  }, [steps]);
  // For each practice of fast breath, one of its rounds.
  const fasts = useMemo(() => {
    const out = {};
    for (const x of steps) if (x.k === 'fast') out[x.step] ||= x;
    return out;
  }, [steps]);
  // The practices in this sitting that are a world of their own, each laid out for its length.
  const inner = useMemo(() => {
    const out = [];
    for (const x of steps) if (x.journey && x.k !== 'settle' && worlds[x.journey.item]) out[x.step] = worlds[x.journey.item].make(x.journey.id, x.sec, x.journey.told, x.journey.set || { naam: x.journey.naam });
    return out;
  }, [steps, worlds]);
  // A counted breath that is a finished recording, by its step. `null` while that is being asked.
  const [tracks, setTracks] = useState(null);
  useEffect(() => {
    let on = true;
    const names = sound.breath === 'full' ? [...new Set(steps.map((x) => x.step))].map((n) => [n, trackOf(steps.filter((x) => x.step === n))]).filter(([, name]) => name) : [];
    setTracks(names.length ? null : []);
    if (names.length) {
      Promise.race([Promise.all(names.map(([, name]) => breathTrack(name))), new Promise((go) => setTimeout(go, 4000, []))]).then((all2) => {
        if (!on) return;
        const out = [];
        names.forEach(([n], i) => all2[i] && (out[n] = all2[i]));
        setTracks(out);
      });
    }
    return () => { on = false; };
  }, [steps, sound.breath]);
  const moments = useMemo(() => (watch ? momentsOf(steps, inner) : []), [steps, inner]);
  const held = useRef(null); // where the playhead is being moved to
  const joinAt = useRef(0); // which part of a preview it goes on from when the voice is changed
  const strokes = useRef({});
  const timer = useRef(null);
  // For each breath, the sides it comes in and goes out by. For each moment, the side that is used next.
  const sides = useMemo(() => {
    let next = null;
    const out = steps.map(() => ({}));
    for (let i = steps.length - 1; i >= 0; i--) {
      out[i].next = next && next.step === steps[i].step ? next.side : null;
      if (steps[i].side) next = steps[i];
      const mine = (k) => steps.slice(Math.max(0, i - 3), i + 4).find((x) => x.k === k && x.step === steps[i].step && x.n === steps[i].n)?.side;
      if (steps[i].n) Object.assign(out[i], { from: mine('in'), to: mine('out') });
    }
    return out;
  }, [steps]);
  const nostrils = useRef({});
  const alternate = useMemo(() => Object.fromEntries(steps.filter((x) => ['left', 'right'].includes(x.side)).map((x) => [x.step, true])), [steps]);
  // The parts of this sitting: how long each one is, and how often something in it repeats.
  const parts = useMemo(() => {
    const out = [];
    let at = 0;
    for (const x of steps) {
      const p = (out[x.step] ||= { name: x.name, from: at, sec: 0, of: 1, quiet: 0 });
      p.sec += x.sec;
      if (x.k === 'settle') p.quiet = x.sec;
      if (x.of) p.of = x.of;
      at += x.sec;
    }
    return out;
  }, [steps]);
  const line = useRef([]);
  const story = useMemo(() => storyOf(steps), [steps]);
  const ball = useRef(null);
  ball.current ||= { k: 'idle', f: 0, up: true, cut: 0 };
  if (phase === 'before' && ball.current.of !== story) Object.assign(ball.current, { of: story, m: openingOf(story), fast: fasts[0] });
  const files = useRef({});
  const total = seconds(steps);
  const left = kept && kept.total === total && String(kept.parts || all) === String(ids) ? kept : null;
  const counted = steps.some((x) => x.k === 'in');
  const quicks = steps.some((x) => x.k === 'fast');
  const forced = quicks || steps.some((x) => x.journey?.set); // a breath with full force
  const breath = forced || steps.some((x) => x.k === 'hold');
  const strained = entry && breath && Object.keys(days).sort().reverse().flatMap((k) => (days[k].sat || []).toReversed()).find((x) => x.seq === seq.id && x.feel)?.feel === 'strained';
  const [loaded, setLoaded] = useState(() => !stepsOf(seq, settle).some((s) => s.voice || s.music));

  const asked = [...new Set(practicesIn(given).filter(insideOf).map((x) => x.from))];
  const away = asked.some((x) => !worlds[x]); // something is still on its way
  const bringWorlds = () => {
    setProblem('');
    const head = steps.find((x) => x.journey && x.k !== 'settle');
    const want = head && { ...head.journey, sec: head.sec, from: left ? Math.max(0, left.at - steps.slice(0, steps.indexOf(head)).reduce((a, x) => a + x.sec, 0)) : 0 };
    Promise.all(asked.map(async (x) => [x, await openJourney(x, x === want?.item ? want : null)])).then((all2) => setWorlds(Object.fromEntries(all2)), (err) => {
      setProblem(err.status === 403 ? 'This practice is kept for S-Turn Samayans.' : 'This practice did not arrive. Check your internet and try again.');
    });
  };
  // Its first sounds come while the card is being read. Then those of the practices after it.
  useEffect(() => {
    const all2 = Array.from({ length: Math.max(inner.length, tracks?.length || 0) }, (_, n) => inner[n] || tracks?.[n]).filter(Boolean);
    if (!all2.length) return undefined;
    let on = true;
    const t = setTimeout(async () => {
      try {
        for (const w of all2) await w.first(w === all2[0] && left ? Math.max(0, left.at - steps[0].sec) : 0, (u) => on && w === all2[0] && setNear(u), w === all2[0]);
      } catch {
        if (on) setNear(null); // it is asked for once more in Begin
      }
    }, 300);
    return () => {
      on = false;
      clearTimeout(t);
    };
  }, [inner, tracks]);

  useEffect(() => {
    pauseAudio();
    if (asked.length) bringWorlds();
    const need = [...new Set(stepsOf(seq, settle).flatMap((s) => [s.voice, s.music]).filter(Boolean))];
    // A trial from the editor brings its own files, which are in no practice yet.
    const mine = need.some((k) => k.startsWith('my:') && !links?.[k.slice(3)]) ? linksOfSounds() : {};
    Promise.all(need.map(async (k) => {
      const [from, id, file] = k.split(':');
      if (from === 'my') files.current[k] = links?.[id] || (await mine)[id];
      else {
        files.current[k] = await get(`/library/${id}/sound/${file}`).then((x) => x.link, (err) => {
          if (![403, 404].includes(err.status)) throw err;
          return null;
        });
      }
    })).then(
      () => {
        setLoaded(true);
        if (need.some((k) => !files.current[k])) setProblem('An audio in this practice was deleted. Bells will guide you in its place.');
      },
      () => setProblem('The audio of this practice could not be opened. Check your internet, or begin with bells alone.'),
    );
    return () => {
      run.current?.close();
      dropEarly();
    };
  }, []);

  // The screen stays on while a sitting runs. It is asked for in the tap that starts it.
  const awake = ['on', 'soaking', 'closing'].includes(phase);
  useEffect(() => (awake ? () => maySleep('sitting') : undefined), [awake]);

  // The sounds are worked out while the card is still being read.
  useEffect(() => {
    if (!tracks) return undefined;
    const t = setTimeout(() => createSitting(steps, { ...sound, tracks }).prepare(), 300);
    return () => clearTimeout(t);
  }, [steps, sound.breath, sound.tone, tracks]);

  useEffect(() => {
    if (phase !== 'on' && !(watch && phase === 'paused')) return undefined;
    let id;
    let shown = '';
    const loop = () => {
      const n = run.current.now(held.current ?? undefined);
      const { step: s, into } = n;
      const f = Math.min(1, into / s.sec);
      const m = momentAt(story, n.t);
      const quick = fasts[s.step];
      const stroke = s.k === 'fast' ? strokeAt(s, into) : null;
      const round = s.n ?? steps.slice(0, n.i).findLast((x) => x.step === s.step && x.n)?.n;
      const w = inner[s.step];
      const told2 = w && s.k !== 'settle' ? w.moment(n.t - parts[s.step].from - parts[s.step].quiet) : null;
      Object.assign(ball.current, { t: n.t, m, k: s.k, f, side: s.side, ring: breaths[s.step]?.parts, from: sides[n.i].from, to: sides[n.i].to, fast: quick, round, of: quick?.of, n: 0, soft: false }, stroke, stroke && { soft: freeIn(s) });
      if (stroke) {
        for (const k of ['in', 'out']) if (strokes.current[k]) strokes.current[k].style.transform = `scaleX(${stroke.k === k ? stroke.f : 0})`;
        // Whole seconds for a long breath, and tenths for a short one.
        const long = (stroke.k === 'in' && s.in ? s.in : s.out) >= 2;
        if (timer.current) timer.current.textContent = long ? Math.ceil(stroke.left - 0.02) : (Math.ceil(stroke.left * 10 - 0.05) / 10).toFixed(1);
      }
      for (const side of ['left', 'right']) if (nostrils.current[side]) nostrils.current[side].style.transform = `scaleY(${![side, 'both'].includes(s.side) ? 0 : s.k === 'in' ? f : 1 - f})`;
      parts.forEach((p, i) => line.current[i] && (line.current[i].style.transform = `scaleX(${Math.min(1, Math.max(0, (n.t - p.from) / p.sec))})`));
      const tag = `${watch ? Math.floor(n.t) : ''}:${n.i}:${stroke ? `${stroke.n}${stroke.k}` : Math.ceil(n.left)}:${n.waiting}:${m.phase}:${m.k}:${told2?.i}:${told2?.n}`;
      if (tag !== shown) {
        shown = tag;
        setNow({ step: s, m, next: sides[n.i].next, left: Math.ceil(n.left), t: n.t, waiting: n.waiting, breath: round, stroke, moment: told2 });
      }
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [phase]);

  // Nothing is said any more: the sound of the recording fades by itself, and the picture goes dark with it.
  useEffect(() => {
    if (phase !== 'soaking') return undefined;
    const all = run.current.rest();
    const until = performance.now() + (all + 20) * 1000; // whatever happens to the sound, it does not stay here
    let id;
    const loop = () => {
      const left = run.current.rest();
      const u = Math.min(1, Math.max(0, 1 - (left - 1) / Math.max(1, all - 1)));
      ball.current.dim = u * u * (3 - 2 * u);
      if (left > 0.05 && performance.now() < until) id = requestAnimationFrame(loop);
      else {
        setShut(false);
        setPhase(watch ? 'after' : 'closing');
      }
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [phase]);

  // After the last practice its picture is completed, and then the whole sitting. A tap goes on at once.
  useEffect(() => {
    if (phase !== 'closing') return undefined;
    const from = performance.now();
    let id;
    let shown = '';
    const loop = () => {
      const x = (performance.now() - from) / 1000;
      const m = momentAt(story, story.total + Math.min(x, story.closing));
      ball.current.m = m;
      if (m.phase !== shown) {
        shown = m.phase;
        setNow((was) => ({ ...was, m }));
      }
      if (x >= story.closing) setPhase('after');
      else id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [phase]);

  useEffect(() => {
    if (!tools) return undefined;
    const t = setTimeout(() => setTools(0), SHOWN);
    return () => clearTimeout(t);
  }, [tools]);
  // On a keyboard: space pauses, and any other key brings the controls.
  useEffect(() => {
    if (!['on', 'paused'].includes(phase)) return undefined;
    const key = (e) => {
      if (watch && e.key.startsWith('Arrow') && !e.target.closest('input')) {
        const by = { ArrowLeft: -15, ArrowRight: 15 }[e.key];
        if (by) goTo(run.current.at() + by);
      }
      if (e.key === ' ' && !e.target.closest('button, input')) {
        e.preventDefault();
        (phase === 'on' ? stop : on)();
      } else setTools(Date.now());
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [phase]);

  // The place is kept every few seconds, so a call or a closed page never costs a sitting.
  useEffect(() => {
    if (!entry || !['on', 'paused'].includes(phase)) return undefined;
    const save = () => !over.current && saveSitting({ key, id: entry.id, total, at: run.current.at(), parts: ids, skipped: skipped.current });
    save();
    const t = setInterval(save, 3000);
    return () => clearInterval(t);
  }, [phase]);

  const clockNow = useRef(min);
  clockNow.current = min;
  // The parts sat now, and what the day still holds of this practice after them.
  const satNow = (at) => satTo(story.parts, ids, at, skipped.current);
  const stillLeft = (at) => {
    const now = satNow(at);
    return (rest.length ? rest : all).filter((x) => !now.includes(x));
  };
  const finish = () => {
    ended.current = clockNow.current;
    over.current = true;
    if (entry) saveSitting(null);
    ball.current.k = 'idle';
    setTools(0);
    const whole = run.current.at() >= story.total - 0.5;
    const soak = whole && inner[steps.at(-1).step] && run.current.rest() > 1; // a breath has an ending of its own to look at
    if (!soak) setShut(false);
    if (!watch) [...inner, ...(tracks || [])].forEach((w) => w?.keep?.().catch(() => {}));
    if (whole) line.current.forEach((el) => el && (el.style.transform = 'none'));
    setPhase(soak ? 'soaking' : whole && !watch ? 'closing' : 'after');
    if (entry && all.length > 1 && stillLeft(run.current.at()).length) setLevel(1);
  };
  const begin = async (place) => {
    skipped.current = (place && kept?.skipped) || [];
    stayAwake('sitting');
    try {
      localStorage.setItem(SOUND, JSON.stringify(watch ? { ...readSound(), vol: sound.vol } : sound));
    } catch {
      /* it lasts for this sitting */
    }
    if (story.parts[0].kind !== 'pranayam') ball.current.cut += 1; // from the picture on the card to the beginning
    run.current = createSitting(steps, { ...sound, cues: true, files: files.current, worlds: inner, tracks: tracks || [], onEnd: finish });
    began.current = (place && day.live?.[entry?.id]?.s) || min;
    setComing(true);
    if (ready) keepLast(insideOf(alone), alone);
    try {
      if (!await run.current.begin(place)) return;
      setPhase('on');
      if (entry && !again && (!place || day.live?.[entry.id]?.s == null)) {
        const { live } = dayNow(plan, day, min);
        setToday(key, startNow(day.live || {}, live, day, entry.id, min));
      }
    } catch (err) {
      maySleep('sitting');
      setProblem(err?.sound ? 'Its sound did not arrive. Check your internet and tap Begin once more.' : 'Your browser did not let the sound begin. Please tap Begin once more.');
    } finally {
      setComing(false);
    }
  };
  const stop = async () => {
    await run.current.pause();
    setPhase('paused');
  };
  const on = async () => {
    stayAwake('sitting');
    await run.current.resume();
    setPhase('on');
  };
  // Only in a preview: to any second of it. The picture follows the playhead at once, and the sound when it is let go.
  const letGoOf = useRef(0);
  const goTo = (t, soon) => {
    clearTimeout(letGoOf.current);
    held.current = Math.min(total - 0.5, Math.max(0, t));
    const arrive = () => {
      run.current.seek(held.current);
      held.current = null;
    };
    if (soon) letGoOf.current = setTimeout(arrive, 160);
    else arrive();
    ball.current.dim = 0;
    if (['soaking', 'after'].includes(phase)) on();
  };
  useEffect(() => () => clearTimeout(letGoOf.current), []);
  // It begins by itself as soon as its sound is here, if the browser has seen a tap. If not, there is a button for it.
  const tapped = watch && navigator.userActivation?.hasBeenActive;
  const canPlay = watch && phase === 'before' && !coming && !problem && loaded && !away;
  useEffect(() => {
    if (canPlay && tapped) begin(joinAt.current * total);
  }, [canPlay]);
  // Not kept: the day forgets that it was begun.
  const letGo = () => {
    if (!entry) return;
    over.current = true;
    saveSitting(null);
    if (!again) shiftToday(key, entry.id, { s: null });
  };
  const skip = () => {
    const { m, k } = ball.current;
    if (k !== 'settle') skipped.current.push(ids[now.step.step]);
    run.current.skip();
    // The live breath flows on by itself. Any other picture would jump, so it comes in anew.
    if (!(m.phase === 'run' && (k === 'settle' || m.kind === 'pranayam'))) ball.current.cut += 1;
  };
  const leave = () => {
    if (trial) return go(back);
    const sat = Math.round((run.current?.at() || 0) / 60);
    if (sat >= 1) return finish();
    letGo();
    return go(back);
  };
  const sec = Math.round(run.current?.at() || 0);
  const keep = () => whenIn(() => {
    changeDay(key, (d) => ({ ...d, sat: [...(d.sat || []), { name: seq.name, sec, at: began.current, ...(entry && { seq: seq.id, id: entry.id }), ...(entry && all.length > 1 && { parts: satNow(run.current.at()) }), ...(feel && { feel }) }] }));
    if (entry) {
      const before = again && day.yog?.[entry.id] > 0;
      mark(key, 'yog', entry.id, level);
      if (!again) shiftToday(key, entry.id, { s: began.current, f: Math.max(began.current + 1, ended.current) });
      const { live } = dayNow(plan, day, min);
      const part = arcs(plan, live, { ...day, yog: { ...day.yog, [entry.id]: level } })[entry.prahar];
      if (part.lit && !before) toast(`${PRAHARS[entry.prahar].name} is lit`);
    }
    go(back);
  }, 'Sign in to keep this sitting');

  const volume = (vol) => {
    setSound({ ...sound, vol });
    run.current?.loud(vol);
  };
  const loud = <label className="loud"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value={sound.vol} onChange={(e) => volume(Number(e.target.value))} /></label>;
  const many = parts.length;
  ball.current.paused = phase === 'paused';
  ball.current.up = phase === 'before' || phase === 'after';
  const s = now?.step;
  const still = phase === 'paused' && !watch; // a preview that stands still goes on telling what is seen
  const one = breaths[s ? s.step : 0];
  const quick = fasts[s ? s.step : 0];
  const told = s && now.moment ? [now.moment.name, now.moment.see] : s && telling(s.k === 'rest' ? { ...s, next: now.breath + 1 } : s, one, quick);
  const part = s && parts[s.step];
  const next = s && parts[s.step + 1];
  const said = s && ending(now.m, phase === 'closing' ? '' : told[1] || s.name);
  const wait = s && phase !== 'closing' && ['settle', 'rest'].includes(s.k);
  const lap = s && phase !== 'closing' && !inner[s.step] && (s.k === 'round' || (s.k === 'sit' && s.of > 1)); // a round of yoga counts down to its own end
  const inBall = s && !said && !inner[s.step] && now.m.kind === 'pranayam'; // the seconds stand in the ball, and under every other figure
  const ends = now && clock((((min + Math.round((total - now.t) / 60)) % 1440) + 1440) % 1440);
  // Will it fit, if it begins now? And while it is paused, how much time is there?
  const tight = entry && !again && phase === 'before' && !left && (() => {
    const { base, end, live } = dayNow(plan, day, min);
    const next = startNow(day.live || {}, live, day, entry.id, min);
    const less = ids.length < all.length ? Math.ceil(total / 60) - entry.dur : 0; // only some of it takes less time
    const w = wayOut(base, { ...next, [entry.id]: { ...next[entry.id], more: (next[entry.id].more || 0) + less } }, end, min);
    return w?.stuck.pin && w.over >= 5 ? w : null;
  })();
  const room = entry && phase === 'paused' && (() => {
    const { live, end } = dayNow(plan, day, min);
    const r = roomAfter(live, entry.id, end);
    return r.wall && r.room < 180 ? r : null;
  })();
  const roomWords = room && (room.room > 0 ? `There is room for ${lasting(room.room)} before ${room.wall.name} at ${clock(room.wall.start)}` : `${room.wall.name} is at ${clock(room.wall.start)}`);
  // Which picture: the world of its own while it runs, and on the card before it.
  const seen = phase === 'before' ? 0 : phase === 'soaking' ? s.step : s && phase !== 'after' && now.m.phase === 'run' ? s.step : -1;
  const world = inner[seen];
  const alone = all.length === 1 && insideOf(practicesIn(seq)[0]) ? practicesIn(seq)[0] : null;
  const voices = practicesIn(seq).filter((x) => insideOf(x) && worlds[x.from]?.told);
  const speak = (id) => {
    if (watch && run.current) { // the same place, told in the other way
      clearTimeout(letGoOf.current);
      joinAt.current = run.current.at() / total;
      held.current = null;
      run.current.close();
      setPhase('before');
    }
    setMine((o) => ({ ...o, ...Object.fromEntries(voices.map((x) => { const { told: t, sec: long2, fast } = withVoice(x, id === 'told'); return [x.id, { ...o[x.id], told: t, sec: long2, ...(fast && { fast }) }]; })) }));
  };
  // The minutes it came with, for whoever has moved them and wants them back.
  const came = alone && withVoice(practicesIn(given).find((x) => x.id === alone.id), guided(alone));
  const asCame = came && (alone.world ? Object.keys(came.fast).every((k) => came.fast[k] === alone.fast[k]) : came.sec === alone.sec);
  const most = alone?.world && limitsOf(alone);
  const change = (p) => setMine({ ...mine, [alone.id]: { ...mine[alone.id], told: alone.told, ...p } });
  const counts = (p) => change({ fast: { ...alone.fast, ...p } });
  useFit(words, foot, `${phase} ${tools > 0} ${s?.step} ${s?.k === 'settle'}`);
  const notYet = coming || !chosen.length || (!loaded && !problem) || away;
  return (
    <div className={`sit t-yog is-${phase}${world ? ' is-journey' : ''}${watch ? ' is-watch' : ''}`} onClick={(e) => !watch && (['soaking', 'closing'].includes(phase) ? setPhase('after') : phase === 'on' && setTools(tools && !e.target.closest('button, label') ? 0 : Date.now()))}>
      {world ? <Journey key={`w${seen}`} look={ball} world={world} from={parts[seen].from + parts[seen].quiet} resting={phase === 'before'} /> : !(phase === 'before' && steps[0].journey) && <Figure look={ball} low={!!watch} />}
      {phase === 'before' && !watch && (
        <div className="sit-card">
          <h1>{seq.name}</h1>
          <p className="sub">{long(seconds(steps))}{many > 1 ? `, ${many} parts` : ''}. {trial ? 'A trial, so nothing is recorded.' : ''} {steps.every((x) => fasts[x.step]?.way === 'pranoday') ? 'Stand easy, feet apart, hands on your waist.' : 'Sit easy, spine upright, and let the shoulders drop.'}</p>
          {rest.length > 0 && !some && !left && <p className="mut">You sat {all.length - rest.length} of {all.length} parts today. This is what is left.</p>}
          {some && <Choose seq={seq} all={all} chosen={chosen} onChoose={setChosen} onClose={() => { setChosen(all); setSome(false); }} />}
          {care && <p className="care-line">{care}</p>}
          {forced && !(care && alone) && <p className="care-line">Breathe with full force, and stop if you feel dizzy. Not in pregnancy, or with high blood pressure or heart trouble.</p>}
          {strained && <p className="care-line">Last time this was a strain. {counted ? 'Make the hold shorter today' : 'Use a little less force today'}, or breathe normally whenever you need to.</p>}
          {tight && <p className="care-line">Begun now, it moves your day {lasting(tight.over)} into {tight.wall.name} at {clock(tight.wall.at)}.</p>}
          {(counted || quicks) && <Pick label="What guides your breath" value={sound.breath} options={GUIDES} onPick={(b) => setSound({ ...sound, breath: b })} />}
          {alone?.world && (
            <div className="counts">
              <Num label="Rounds" value={alone.fast.rounds} min={1} max={most.rounds} onChange={(rounds) => counts({ rounds })} />
              <Num label="Breaths in a round" value={alone.fast.reps} min={1} max={most.reps} step={5} onChange={(reps) => counts({ reps })} />
            </div>
          )}
          {ready && !given.id && hasNaam(alone) && (naming
            ? <Naam st={alone} set={change} />
            : <p className="mine-naam">Your naam <b>{alone.naam}</b><button type="button" className="quiet" onClick={() => setNaming(true)}>Change it</button></p>)}
          {alone?.journey && <Minutes st={alone} onChange={(sec) => change({ sec })} />}
          {alone && (asCame
            ? <p className="mut came">{long(practiceSec(came))} is {entry ? 'what you planned' : 'the default'}.</p>
            : <button type="button" className="quiet came" onClick={() => change({ sec: came.sec, ...(came.fast && { fast: came.fast }) })}>{entry ? 'Back to what you planned' : 'Back to the default'}, {long(practiceSec(came))}</button>)}
          {voices.length > 0 && <Pick label="What guides you" value={voices.some((x) => x.told) ? 'told' : 'sound'} options={VOICE} onPick={speak} />}
          <div className="sounds" role="group" aria-label="Sound">
            {counted && <button aria-pressed={sound.tick} onClick={() => setSound({ ...sound, tick: !sound.tick })}>Count each second</button>}
            {steps.some((x) => x.bed === 'drone' || (x.auto && x.bed !== 'silence')) && <button aria-pressed={sound.tone} onClick={() => setSound({ ...sound, tone: !sound.tone })}>Sound behind it</button>}
          </div>
          {loud}
          {problem && <p className="problem" role="alert">{problem}</p>}
          <div className="act">
            {left && <button className="btn main" onClick={() => begin(left.at)} disabled={notYet}>Continue from {time(left.at)}</button>}
            <button className={`btn${left ? '' : ' main'}`} onClick={() => begin(0)} disabled={notYet}>{coming || (away && !problem) ? `Bringing the sound${near && near < 1 ? `, ${Math.round(near * 100)}%` : ''}` : left ? 'Begin again' : 'Begin'}</button>
            {away && problem && <button className="btn main" onClick={bringWorlds}>Try again</button>}
            <Link className="btn" to={back}>Not now</Link>
          </div>
          {all.length > 1 && !some && <button type="button" className="quiet" onClick={() => { setChosen(all); setSome(true); }}>{rest.length ? 'Choose the parts yourself' : 'Not able to sit the whole of it today?'}</button>}
        </div>
      )}
      {['on', 'paused', 'closing'].includes(phase) && s && (
        <>
          <div className="sit-top">
            {!watch && <div className="way" role="img" aria-label={`Part ${s.step + 1} of ${many}`}>{parts.map((p, i) => <i key={i} style={{ flexGrow: p.sec }}><b ref={(el) => (line.current[i] = el)} /></i>)}</div>}
            <div className="ball-top">
              <p><b>{one || quick ? s.name : seq.name}</b>{watch ? 'Preview' : phase === 'closing' ? 'All done' : many > 1 && `Part ${s.step + 1} of ${many}`}</p>
              {watch ? <Link className="icon-btn" to={back} aria-label="Close the preview"><Icon name="close" /></Link> : phase !== 'closing' && <p><b>{mins(total - now.t)} left</b>{phase === 'on' && `Ends at ${ends}`}</p>}
            </div>
          </div>
          {phase !== 'closing' && inBall && s.k === 'fast' && <p className={`ball-count quick ${s.way}`} aria-hidden="true" ref={timer} />}
          {phase !== 'closing' && inBall && s.k !== 'fast' && (one || wait) && <p className={`ball-count ${quick?.way || ''}`} aria-hidden="true" key={now.left}>{count(now.left)}</p>}
          <div className="ball-word" ref={words}>
            {(s.k !== 'fast' || still) && <div key={said ? said[0] : `${s.k}${s.n || ''}${s.step}${still}`}>
              <p>{still ? 'Paused' : said ? said[0] : told[0]}</p>
              <small>{!still && (now.waiting ? 'The recording is still loading' : said ? said[1] : told[1])}</small>
            </div>}
            {((wait && !inBall) || (lap && !said)) && <p className="ball-wait" key={lap ? `lap${now.breath}` : 'wait'} role={lap ? 'timer' : undefined} aria-hidden={!lap || undefined} aria-label={lap ? 'Left in this round' : undefined}>{count(now.left)}</p>}
            {phase !== 'closing' && !said && (
              <>
                {now.moment?.n && <p className="tally">Breath <b>{now.moment.n}</b> of {now.moment.of}</p>}
                {s.k === 'fast' && !still && <Strokes quick={s} now={now.stroke?.k} fill={strokes} />}
                {s.k === 'fast' && <p className="tally">Breath <b>{(now.stroke?.n || 0) + 1}</b> of {s.reps}</p>}
                {s.k === 'fast' && <small>{doing(s, now.stroke?.k)}</small>}
                {alternate[s.step] && <Nostrils s={s} next={now.next} soon={now.left <= 3} fill={nostrils} />}
                {part.of > 1 && part.of <= BEADS && s.k !== 'settle' && (inBall || !wait) && <div className="breathbeads" aria-hidden="true">{Array.from({ length: part.of }, (_, i) => <i key={i} className={i + 1 < now.breath ? 'done' : i + 1 === now.breath ? (s.k === 'rest' ? 'done' : 'here') : ''} />)}</div>}
                {s.k !== 'settle' && <p className="place">{placeIn(s, steps, now.breath, part.of, now.t - part.from - part.quiet, part.from + part.sec - now.t)}</p>}
              </>
            )}
          </div>
          {!watch && <div className="ball-foot" ref={foot}>
            {phase === 'closing' && <button className="closing-on">Go on</button>}
            {phase === 'on' && !tools && (now.t < 9 ? <p className="sit-hint">Tap anywhere for pause and sound</p> : many > 1 && !said && <p className="then">{next ? <>Next: <b>{next.name}</b>, {long(next.sec - next.quiet)}</> : 'This is the last part'}</p>)}
            {(tools > 0 || phase === 'paused') && (
              <div className="tools">
                <div>
                  {phase === 'on' ? <button className="btn" onClick={stop}><Icon name="pause" />Pause</button> : <button className="btn main" onClick={on}>Continue</button>}
                  {(s.k === 'settle' || next) && <button className="btn" onClick={() => (phase === 'on' ? skip() : on().then(skip))}>{s.k === 'settle' ? 'Begin now' : 'Next part'}</button>}
                  {phase === 'on' && <button className="btn" onClick={() => setShut(true)}>Close my eyes</button>}
                  {phase === 'paused' && <button className="btn" onClick={leave}>End here</button>}
                </div>
                {room && <p className="mut">{roomWords}</p>}
                {loud}
              </div>
            )}
          </div>}
        </>
      )}
      {shut && ['on', 'soaking'].includes(phase) && <button className="eyes" onClick={() => setShut(false)}>Tap to open your eyes</button>}
      {watch && (
        <div className="watch">
          {['before', 'soaking', 'after'].includes(phase) && <div className="sit-top"><div className="ball-top"><p><b>{seq.name}</b>Preview</p><Link className="icon-btn" to={back} aria-label="Close the preview"><Icon name="close" /></Link></div></div>}
          {phase === 'after' && <Ended name={seq.name} />}
          {problem && <p className="problem" role="alert">{problem}</p>}
          <Playhead
            at={phase === 'before' ? joinAt.current * total : ['soaking', 'after'].includes(phase) ? total : now?.t || 0} total={total} moments={moments} playing={phase === 'on'}
            busy={phase === 'before' && !(canPlay && !tapped) && !problem ? `Bringing the sound${near && near < 1 ? `, ${Math.round(near * 100)}%` : ''}` : ''}
            onPlay={() => {
              if (phase === 'on') return stop();
              if (phase === 'paused') return on();
              if (['soaking', 'after'].includes(phase)) return goTo(0);
              setProblem('');
              return away ? bringWorlds() : begin(joinAt.current * total);
            }}
            onGo={phase === 'before' ? null : goTo}
          />
          {voices.length > 0 && <Pick label="" value={voices.some(guided) ? 'told' : 'sound'} options={VOICE} onPick={speak} />}
          <div className="act"><Link className="btn main" to={watch}><Icon name="play" />Sit now, {long(Math.round(total / 60) * 60 || total)}</Link>{phase === 'after' ? <Link className="btn" to={back}>Go back</Link> : loud}</div>
        </div>
      )}
      {phase === 'after' && !watch && (
        <div className="sit-card">
          <h1>{trial ? 'That is how it will flow' : sec >= run.current.total - 2 ? 'Stay a moment' : 'You sat. That counts.'}</h1>
          <p className="sub">{sec < 90 ? `${sec} seconds` : lasting(sec / 60)} of being here. {entry ? 'How fully were you in it?' : ''}</p>
          {entry && <Levels big label="How fully were you in it?" value={level} onChange={setLevel} />}
          {entry && breath && <Pick label="How did the breath feel?" value={feel} options={FEEL} onPick={(f) => setFeel(f === feel ? null : f)} />}
          {entry && all.length > 1 && stillLeft(run.current.at()).length > 0 && <p className="mut">What is left will be here for you today, if you want it.</p>}
          {feel === 'strained' && <p className="care-line">Thank you for noticing. Next time we will remind you to go gently.</p>}
          <div className="act">
            {!trial && <button className="btn main" onClick={keep} disabled={entry && level == null}>Keep this sitting</button>}
            <Link className={`btn${trial ? ' main' : ''}`} to={back} onClick={letGo}>{back === '/' ? 'See Trikalay' : 'Close'}</Link>
          </div>
        </div>
      )}
    </div>
  );
}

// What Browse gives, as something to sit: one practice, or a whole sequence with what to take care of in each part of it.
const whole = (x) => (x.type === 'sequence'
  ? { seq: { name: x.title, blocks: x.body.blocks }, care: [x.body.care, ...x.body.cares].filter(Boolean).join(' '), posted: true }
  : { seq: { name: x.title, steps: [stepOf(x)] }, care: x.body.care, ready: !!insideOf(x) });

// /sit/minute, /sit/item-…, /sit/look-… (its preview), /sit/seq-…, /sit/try-…, /sit/day-…
export default function Sit() {
  const { what } = useParams();
  const s = useSession();
  const { plan } = s;
  const { day } = useToday();
  const from = useLocation().state?.back;
  const cut = what.indexOf('-');
  const kind = cut < 0 ? what : what.slice(0, cut);
  const id = what.slice(cut + 1);
  const { data: item, error, retry } = useItem(['item', 'look'].includes(kind) ? id : null);
  useEffect(() => {
    document.title = 'Sitting · Trikalay';
  }, []);
  const [fixed, setFixed] = useState(null); // the plan may save itself while someone sits; the sitting must not restart
  const waiting = s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem);
  let found = null;
  if (kind === 'minute') found = { seq: MINUTE, settle: 6, back: '/' };
  else if (what === 'draft') {
    const d = trialOf();
    if (d) found = { ...d, settle: 10, trial: true };
  } else if (kind === 'item' && item) found = { ...whole(item), settle: 10, back: `/yog/browse/${id}` };
  else if (kind === 'look' && item) found = { seq: whole(item).seq, settle: 0, watch: `/sit/item-${id}`, back: from || `/yog/browse/${id}` };
  else if (!waiting && ['seq', 'try', 'day'].includes(kind)) {
    const entry = kind === 'day' ? sitOf(plan, day, id) : null;
    const seq = plan.sequences.find((x) => x.id === (entry ? entry.seq : id));
    if (seq && practicesIn(seq).length) found = { seq, entry, trial: kind === 'try', ready: kind === 'seq' && practicesIn(seq).length === 1 && !!practicesIn(seq)[0].journey, settle: plan.settle, back: entry ? '/yog/abhyas' : `/yog/customise/${id}` };
  }
  useEffect(() => {
    if (found && !fixed) setFixed({ ...found, what });
    else if (fixed && fixed.what !== what) setFixed(null); // from the preview into the sitting itself
  });
  if (error?.status === 403) return <Navigate to={`/yog/browse/${id}`} replace />; // its page says how to open it
  if (error) return <div className="sit"><Broken error={error} retry={retry} /></div>;
  if (fixed?.what === what) return <Sitting key={fixed.watch ? 'look' : 'sit'} {...fixed} />;
  if (what === 'draft' && !found) return <Navigate to="/yog/browse" replace />;
  if (waiting || ['item', 'look'].includes(kind) || found) return <Waiting />;
  return <div className="sit"><div className="empty"><h2>This sitting is not here any more</h2><Link className="btn main" to="/yog/customise">Open your day</Link></div></div>;
}
// The time of a practice of its own, as a slider over the lengths there are recordings of: with the voice the first is the length
// of its words, then every five minutes.
function Minutes({ st, onChange }) {
  const least = leastOf(st), all = lengthsOf(st.journey, least), min = Math.round(st.sec / 60);
  if (!all) return <label className="loud minutes"><span>Your time <b>{min} min</b></span><input type="range" min={least} max={JOURNEYS[st.journey].most} step={1} value={min} onChange={(e) => onChange(nearest(st.journey, Number(e.target.value), least) * 60)} /></label>;
  const at = Math.max(0, all.indexOf(nearest(st.journey, min, least)));
  return <label className="loud minutes"><span>Your time <b>{all[at]} min</b></span><input type="range" min={0} max={all.length - 1} step={1} value={at} onChange={(e) => onChange(all[Number(e.target.value)] * 60)} /></label>;
}
