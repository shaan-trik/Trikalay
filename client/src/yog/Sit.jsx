import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { long, practicesIn, seconds, stepsOf } from '../../../shared/breath.js';
import { lasting } from '../../../shared/day.js';
import Icon from '../Icon.jsx';
import { linksOfSounds } from '../lib/sounds.js';
import { useItem } from '../lib/library.js';
import { mark, shiftToday } from '../lib/marks.js';
import { pauseAudio, time } from '../lib/player.js';
import { changeDay, get, useSession, useToday, whenIn } from '../lib/session.js';
import { createSitting } from '../lib/sitting.js';
import Lines from '../ui/Lines.jsx';
import { Broken, Levels, Waiting } from '../ui/bits.jsx';
import { stepOf } from './sequences.js';

const MINUTE = { name: 'One minute of breath', steps: [{ name: 'Even breath', kind: 'pranayam', breath: { ratio: [4, 0, 4], rounds: 6, matra: 1, alternate: false, sets: 1 } }] };
const WORDS = { settle: 'Settle', in: 'Breathe in', hold: 'Hold', out: 'Breathe out', pause: 'Rest', rest: 'Rest' };
// A fast breath opens and closes the light once.
const beat = (into, s) => {
  const t = into % (s.in + s.out);
  return t < s.in ? t / s.in : 1 - (t - s.in) / s.out;
};
const SIDE = { left: 'Left nostril', right: 'Right nostril' };
const SOUND = 'trikalay.sound';
const QUIET = { cues: true, tick: false, tone: true, vol: 1 };
const readSound = () => {
  try {
    return { ...QUIET, ...JSON.parse(localStorage.getItem(SOUND)) };
  } catch {
    return QUIET;
  }
};

// What is happening now, in a word and a line under it.
function telling(s) {
  if (s.k === 'settle') return ['Settle', s.name];
  if (WORDS[s.k]) return [WORDS[s.k], SIDE[s.side] || ''];
  return [s.name, s.k === 'fast' ? `${s.reps} breaths` : ''];
}
function placeIn(s, steps) {
  if (!s.of || s.of === 1) return s.name;
  const word = s.k === 'fast' || s.k === 'round' ? 'Round' : s.k === 'sit' ? 'Set' : steps.some((x) => x.step === s.step && x.k === 'hold') ? 'Kumbhak' : 'Breath';
  return `${word} ${s.n} of ${s.of}`;
}

function Sitting({ seq, entry, care, settle, back, trial }) {
  const go = useNavigate();
  const { key, min } = useToday();
  const [phase, setPhase] = useState('before'); // before | on | paused | after
  const [now, setNow] = useState(null);
  const [bare, setBare] = useState(true); // the counts stay hidden until a tap asks for them
  const [level, setLevel] = useState(null);
  const [sound, setSound] = useState(readSound);
  const [problem, setProblem] = useState('');
  const look = useRef({ shape: 1, open: 1, glow: 0.8 });
  const run = useRef(null);
  const began = useRef(min);
  const steps = useMemo(() => stepsOf(seq, settle), [seq, settle]);
  const files = useRef({});
  const [loaded, setLoaded] = useState(!steps.some((s) => s.voice || s.music));

  useEffect(() => {
    pauseAudio();
    const need = [...new Set(steps.flatMap((s) => [s.voice, s.music]).filter(Boolean))];
    const mine = need.some((k) => k.startsWith('my:')) ? linksOfSounds() : {};
    Promise.all(need.map(async (k) => {
      const id = k.slice(k.indexOf(':') + 1);
      files.current[k] = k.startsWith('my:') ? (await mine)[id] : (await get(`/library/${id}`)).body.audio;
    })).then(
      () => {
        setLoaded(true);
        if (need.some((k) => !files.current[k])) setProblem('An audio in this practice was deleted. Bells will guide you in its place.');
      },
      () => setProblem('The audio of this practice could not be opened. Check your internet, or begin with bells alone.'),
    );
    return () => run.current?.close();
  }, []);

  // The screen stays awake while a sitting runs.
  useEffect(() => {
    if (phase !== 'on' || !navigator.wakeLock) return undefined;
    let lock = null;
    let off = false;
    const take = () => !document.hidden && navigator.wakeLock.request('screen').then((l) => (off ? l.release() : (lock = l)), () => {});
    take();
    document.addEventListener('visibilitychange', take);
    return () => {
      off = true;
      document.removeEventListener('visibilitychange', take);
      lock?.release();
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'on') return undefined;
    let id;
    let shown = '';
    const loop = () => {
      const n = run.current.now();
      const { step: s, into } = n;
      const f = Math.min(1, into / s.sec);
      const e = f * f * (3 - 2 * f);
      look.current.open = s.k === 'in' ? e : s.k === 'hold' ? 1 : s.k === 'out' ? 1 - e : s.k === 'pause' ? 0 : s.k === 'fast' ? beat(into, s) : 0.75 + 0.2 * Math.sin(n.t * 0.5);
      look.current.glow = s.k === 'hold' ? 1 : 0.55 + look.current.open * 0.4;
      const tag = `${n.i}:${Math.ceil(n.left)}`;
      if (tag !== shown) {
        shown = tag;
        setNow({ step: s, left: Math.ceil(n.left), t: n.t });
      }
      id = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(id);
  }, [phase]);

  const finish = () => {
    look.current = Object.assign(look.current, { open: 1, glow: 1 });
    setPhase('after');
  };
  const begin = async () => {
    try {
      localStorage.setItem(SOUND, JSON.stringify(sound));
    } catch {
      /* it lasts for this sitting */
    }
    run.current = createSitting(steps, { ...sound, files: files.current, onEnd: finish });
    began.current = min;
    try {
      await run.current.begin();
      setPhase('on');
      if (entry) shiftToday(key, entry.id, { s: min });
    } catch {
      setProblem('Your browser did not let the sound begin. Please tap Begin once more.');
    }
  };
  const stop = async () => {
    await run.current.pause();
    setPhase('paused');
  };
  const on = async () => {
    await run.current.resume();
    setPhase('on');
  };
  const leave = () => {
    if (trial) return go(back);
    const sat = Math.round((run.current?.at() || 0) / 60);
    if (entry && phase === 'paused') shiftToday(key, entry.id, { s: null });
    if (phase === 'paused' && sat >= 1) finish();
    else go(back);
  };
  const sec = Math.round(run.current?.at() || 0);
  const keep = () => whenIn(() => {
    changeDay(key, (d) => ({ ...d, sat: [...(d.sat || []), { name: seq.name, sec, at: began.current }] }));
    if (entry) {
      mark(key, 'yog', entry.id, level);
      shiftToday(key, entry.id, { s: began.current, f: Math.max(began.current + 1, began.current + Math.round(sec / 60)) });
    }
    go(back);
  }, 'Sign in to keep this sitting');

  const volume = (vol) => {
    setSound({ ...sound, vol });
    run.current?.loud(vol);
  };
  const loud = <label className="loud"><span>Volume</span><input type="range" min="0" max="1" step="0.05" value={sound.vol} onChange={(e) => volume(Number(e.target.value))} /></label>;
  const many = new Set(steps.map((s) => s.step)).size;
  const s = now?.step;
  return (
    <div className={`sit t-yog is-${phase}`} onClick={(e) => (phase === 'on' && !e.target.closest('button, label') ? setBare(!bare) : null)}>
      <Lines look={look} />
      {phase === 'before' && (
        <div className="sit-card">
          <h1>{seq.name}</h1>
          <p className="sub">{long(seconds(steps))}{many > 1 ? `, ${many} parts` : ''}. {trial ? 'A trial, so nothing is recorded.' : ''} Sit easy, spine upright, and let the shoulders drop.</p>
          {care && <p className="care-line">{care}</p>}
          <div className="sounds" role="group" aria-label="Sound">
            {steps.some((x) => x.k === 'in' || x.k === 'fast') && <button aria-pressed={sound.cues} onClick={() => setSound({ ...sound, cues: !sound.cues })}>Bells</button>}
            {steps.some((x) => x.k === 'in') && <button aria-pressed={sound.tick} onClick={() => setSound({ ...sound, tick: !sound.tick })}>Count each second</button>}
            {steps.some((x) => x.bed === 'drone') && <button aria-pressed={sound.tone} onClick={() => setSound({ ...sound, tone: !sound.tone })}>Soft drone</button>}
          </div>
          {loud}
          {problem && <p className="problem" role="alert">{problem}</p>}
          <div className="act">
            <button className="btn main" onClick={begin} disabled={!loaded && !problem}>Begin</button>
            <Link className="btn" to={back}>Not now</Link>
          </div>
        </div>
      )}
      {(phase === 'on' || phase === 'paused') && s && (
        <>
          <div className="sit-word" key={`${s.k}${s.n || ''}${s.step}`}>
            <p>{phase === 'paused' ? 'Paused' : telling(s)[0]}</p>
            <small>{phase === 'on' && telling(s)[1]}</small>
          </div>
          <div className={`sit-foot${bare && phase === 'on' ? ' bare' : ''}`}>
            <p>{placeIn(s, steps)}{', '}{now.left > 59 ? `${time(now.left)} left` : `${now.left} s`}</p>
            <div>
              {phase === 'on' ? <button className="btn" onClick={stop}><Icon name="pause" />Pause</button> : <button className="btn main" onClick={on}>Continue</button>}
              {phase === 'on' && (s.k === 'settle' || s.step < many - 1) && <button className="btn" onClick={() => run.current.skip()}>{s.k === 'settle' ? 'Begin now' : 'Next part'}</button>}
              {phase === 'paused' && <button className="btn" onClick={leave}>End here</button>}
            </div>
            {loud}
          </div>
          {bare && phase === 'on' && now.t < 9 && <p className="sit-hint">Tap anywhere for pause and count</p>}
        </>
      )}
      {phase === 'after' && (
        <div className="sit-card">
          <h1>{trial ? 'That is how it will flow' : sec >= run.current.total - 2 ? 'Stay a moment' : 'You sat. That counts.'}</h1>
          <p className="sub">{sec < 90 ? `${sec} seconds` : lasting(sec / 60)} of being here. {entry ? 'How fully were you in it?' : ''}</p>
          {entry && <Levels big label="How fully were you in it?" value={level} onChange={setLevel} />}
          <div className="act">
            {!trial && <button className="btn main" onClick={keep} disabled={entry && level == null}>Keep this sitting</button>}
            <Link className={`btn${trial ? ' main' : ''}`} to={back}>{back === '/' ? 'See Trikalay' : 'Close'}</Link>
          </div>
        </div>
      )}
    </div>
  );
}

// /sit/minute, /sit/item-…, /sit/seq-…, /sit/try-…, /sit/day-…
export default function Sit() {
  const { what } = useParams();
  const s = useSession();
  const { plan } = s;
  const cut = what.indexOf('-');
  const kind = cut < 0 ? what : what.slice(0, cut);
  const id = what.slice(cut + 1);
  const { data: item, error, retry } = useItem(kind === 'item' ? id : null);
  useEffect(() => {
    document.title = 'Sitting · Trikalay';
  }, []);
  const [fixed, setFixed] = useState(null); // the plan may save itself while someone sits; the sitting must not restart
  const waiting = s.auth === 'starting' || (s.auth === 'in' && !s.ready && !s.problem);
  let found = null;
  if (kind === 'minute') found = { seq: MINUTE, settle: 6, back: '/' };
  else if (kind === 'item' && item) found = { seq: { name: item.title, steps: [stepOf(item)] }, settle: 10, care: item.body.care, back: `/yog/browse/${id}` };
  else if (!waiting && ['seq', 'try', 'day'].includes(kind)) {
    const entry = kind === 'day' ? plan.yog.find((x) => x.id === id) : null;
    const seq = plan.sequences.find((x) => x.id === (entry ? entry.seq : id));
    if (seq && practicesIn(seq).length) found = { seq, entry, trial: kind === 'try', settle: plan.settle, back: entry ? '/yog/abhyas' : `/yog/customise/${id}` };
  }
  useEffect(() => {
    if (found && !fixed) setFixed(found);
  });
  if (error) return <div className="sit"><Broken error={error} retry={retry} /></div>;
  if (fixed) return <Sitting {...fixed} />;
  if (waiting || kind === 'item' || found) return <Waiting />;
  return <div className="sit"><div className="empty"><h2>This sitting is not here any more</h2><Link className="btn main" to="/yog/customise">Open your day</Link></div></div>;
}
