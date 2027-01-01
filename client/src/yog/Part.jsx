import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { CALM, COUNTS, EMPTY, FAST, GRADES, LEAST, MOST, bedOf, bestBed, bestDesign, blockOf, breathsIn, byCount, designOf, figOf, guideOf, isByCount, itemLeads, long, ownWay, partsOf, practiceSec, setWords, setsIn, setsOf, soundId, splitsOf, wayOf } from '../../../shared/breath.js';
import { JOURNEYS, fitJourney, guided, insideOf, leastOf, limitsOf } from '../../../shared/journeys.js';
import { isGroup } from '../../../shared/groups.js';
import { NAAMS, NAAM_LONG, asItCame, calmWays, fastWays, hasNaam, isAsItCame, oneNaam, takenOf } from '../../../shared/ready.js';
import Icon from '../Icon.jsx';
import { bring, leaveOpen, useBringing } from '../lib/bringing.js';
import { useLibrary } from '../lib/library.js';
import { useSession } from '../lib/session.js';
import { useSounds } from '../lib/sounds.js';
import { hush, taste } from '../lib/taste.js';
import { SAMAYAN } from '../ui/Samayan.jsx';
import { toast } from '../ui/bits.jsx';
import { howFar } from '../ui/Bringing.jsx';
import { Length, Num, Pick } from '../ui/numbers.jsx';
import Flower, { flowerWords } from './Flower.jsx';
import SoundPicker from './Sound.jsx';
import { BEDS, DESIGNS, GROUPS, bedNamed } from './pieces.js';
import { aboutPart, blockName, newFast, spreadCount, startOf } from './sequences.js';

// A fast breath with the world of its own that it has in Browse, and without it.
const PLAIN = { world: undefined, told: undefined };
const inWorld = (st, x) => ({ world: x.world, from: x.id, told: !!x.voiced });

// One breath, drawn as long as it lasts.
function Bar({ ratio }) {
  const names = ['In', 'Hold', 'Out'];
  return <div className="ratio" role="img" aria-label={ratio.map((n, i) => n > 0 && `${names[i]} ${n} seconds`).filter(Boolean).join(', ')}>{ratio.map((n, i) => n > 0 && <i key={i} className={`r${i}`} style={{ flexGrow: n }}><b>{n}</b>{names[i]}</i>)}</div>;
}
// One question. It shows its answer, and opens only when it is asked.
export function Ask({ q, answer, open, onOpen, locked, children }) {
  return (
    <section className={`q${open ? ' open' : ''}`}>
      <button type="button" aria-expanded={open} onClick={onOpen}>
        <span>{q}</span>
        <b>{answer}</b>
        <Icon name={open ? 'up' : 'down'} />
      </button>
      {open && <fieldset disabled={locked}>{children}</fieldset>}
    </section>
  );
}

// One single name, always there. It is shown as they write it, in any script.
export function Naam({ st, set }) {
  const [text, setText] = useState(null);
  return (
    <>
      <Pick label="Which naam?" value={st.naam} options={NAAMS.map((n) => ({ id: n, name: n }))} onPick={(naam) => { setText(null); set({ naam }); }} />
      <label className="field">
        <span>Or the one in your heart, one single name</span>
        <input value={text ?? st.naam} maxLength={NAAM_LONG} onChange={(e) => { setText(e.target.value); if (oneNaam(e.target.value)) set({ naam: oneNaam(e.target.value) }); }} onBlur={() => setText(null)} />
      </label>
    </>
  );
}

// `lib`: an admin is making it for Browse, so every way and every figure can be chosen.
const SEEN = [['light', 'A body of light'], ['within', 'The universe within'], ['tide', 'The breath, coming and going'], ['jyoti', 'A light in the heart'], ['sky', 'The body as open sky'], ['sumiran', 'One naam, always there']];
export function What({ st, set, find, lib }) {
  const { plan } = useSession();
  const { data } = useLibrary();
  const inside = (way) => (data?.items || []).find((x) => x.world === way);
  const { all: have } = takenOf(plan, (data?.items || []).filter((x) => x.kind === 'pranayam'));
  const name = (
    <label className="field">
      <span>{st.kind === 'pranayam' ? 'Its name, or your own' : 'Its name'}</span>
      <input value={st.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />
    </label>
  );
  if (st.journey) return hasNaam(st) ? <><Naam st={st} set={set} />{name}</> : name;
  if (lib && blockOf(st.kind).id === 'dhyan') {
    return (
      <>
        {name}
        <Pick label="What one sees" value={figOf(st) || 'light'} options={SEEN.map(([id, n]) => ({ id, name: n }))} onPick={(id) => set({ fig: id === 'light' ? undefined : id, naam: id === 'sumiran' ? st.naam || NAAMS[0] : undefined })} />
        {st.fig === 'sumiran' && <Naam st={st} set={set} />}
      </>
    );
  }
  if (st.fig === 'sumiran') return <><Naam st={st} set={set} />{name}</>;
  if (blockOf(st.kind).id === 'dhyan' && (!st.fig || st.fig === 'within')) {
    return <>{name}<Pick label="What you see" value={figOf(st) || 'light'} onPick={(id) => set({ kind: 'dhyan', fig: id === 'within' ? id : undefined })} options={[{ id: 'light', name: 'A body of light' }, { id: 'within', name: 'The universe within' }]} /></>;
  }
  if (st.kind !== 'pranayam') return name;
  const fast = !!st.fast;
  const way = (id) => {
    if ((id === 'fast') === fast) return;
    if (id === 'fast') set({ name: newFast().name, breath: undefined, fast: newFast().fast });
    else set({ ...structuredClone(startOf('pranayam')), fast: undefined, ...PLAIN });
  };
  const calm = (n) => {
    const b = { ...st.breath };
    const ratio = isByCount(b.ratio) ? b.ratio : byCount(Math.max(LEAST, b.ratio[0]));
    // Their own: it goes on from what they had, and everything in it can be changed.
    if (n === 'own') return b.own || set({ name: 'My breath', breath: { ...b, own: true, empty: EMPTY } });
    delete b.own;
    delete b.empty;
    delete b.by;
    if (n === 'even') return set({ name: 'Even breath', breath: { ...b, ratio: [4, 0, 4], matra: 1, alternate: false, rounds: 24, sets: 1 } });
    if (n === 'Matra-baddha') set({ name: n, breath: { ...b, ratio, matra: 1, alternate: false, rounds: 2, sets: 1 } });
    else set({ name: n, breath: { ...b, ratio, matra: 1, alternate: true, ...(st.name === 'Matra-baddha' && { rounds: 12, sets: 1 }) } });
  };
  return (
    <>
      <Pick label="Breathing" value={fast ? 'fast' : 'calm'} onPick={way} options={[{ id: 'calm', name: 'Calm' }, { id: 'fast', name: 'Fast' }]} />
      <Pick
        value={fast ? wayOf(st) : st.breath.own ? 'own' : lib ? calmOf(st.breath) : st.name}
        options={[{ id: 'own', name: 'My own' }, ...(fast ? (lib ? FAST : fastWays(have, wayOf(st))).map((f) => ({ id: f.way, name: f.name })) : (lib ? CALM : calmWays(have, st.name)).map((n) => ({ id: n, name: n }))), ...(lib && !fast ? [{ id: 'even', name: 'Even breath' }] : [])].map((o) => (lib && o.id === 'own' ? { ...o, name: 'Its own way' } : o))}
        onPick={(n) => {
          if (!fast) return calm(n);
          if (n === wayOf(st)) return undefined;
          if (n === 'own') return set({ name: 'My fast breath', ...PLAIN, fast: { ...st.fast, way: 'own', in: st.fast.in || st.fast.out } });
          const { name: called, way, in: wayIn, out } = FAST.find((f) => f.way === n);
          const x = inside(way);
          return set({ name: called, ...(x ? { ...inWorld(st, x), fast: { ...x.fast } } : { ...PLAIN, fast: { ...st.fast, way, in: wayIn, out } }) });
        }}
      />
      {find && <Link className="find" to={find}>Find more in Browse</Link>}
      {name}
    </>
  );
}

const calmOf = (b) => (b.ratio[1] === 0 ? 'even' : b.alternate ? 'Nadi Shodhan' : 'Matra-baddha');
const splits = (n, most, each) => partsOf(n, most).map((d) => ({ id: d, name: d === 1 ? 'In one go' : `${d} sets of ${each(d)}` }));

// The way back to the length it came with, for whoever has changed it.
function AsItCame({ st, set }) {
  const { data } = useLibrary();
  const came = asItCame(st, (data?.items || []).filter((x) => x.area === 'yog'));
  if (!came) return null;
  const is = long(practiceSec({ ...st, ...came }));
  if (isAsItCame(st, came)) return <p className="mut">{is} is its default.</p>;
  const back = () => {
    const was = Object.fromEntries(Object.keys(came).map((k) => [k, st[k]]));
    set(came);
    toast(`${st.name || 'It'} is back to its default, ${is}`, () => set(was));
  };
  return <button type="button" className="btn" onClick={back}>Back to the default, {is}</button>;
}
export function HowLong({ st, set }) {
  return <><Lasts st={st} set={set} /><AsItCame st={st} set={set} /></>;
}
const NAAM_TIME = (told) => (told ? 'The words are only at the beginning and at the end. Every minute more is yours alone with the naam.' : 'More minutes let you fall deeper into the naam.');
function Lasts({ st, set }) {
  if (st.journey) {
    const least = leastOf(st);
    return (
      <>
        {JOURNEYS[st.journey].step
          ? <Num label="This part lasts, minutes" value={Math.round(st.sec / 60)} min={least} max={JOURNEYS[st.journey].most} step={JOURNEYS[st.journey].step} onChange={(m) => set({ sec: fitJourney({ ...st, sec: m * 60 }).sec })} />
          : <Length label="This part lasts" sec={st.sec} min={least * 60} max={JOURNEYS[st.journey].most * 60} units={[60]} onChange={(sec) => set({ sec: fitJourney({ ...st, sec }).sec })} />}
        <p className="mut">{hasNaam(st) ? NAAM_TIME(guided(st)) : guided(st) ? `Its words need at least ${least} minutes. Every minute more becomes silence between them.` : 'All of it stretches with your time, every sound and every movement.'}</p>
      </>
    );
  }
  if (guideOf(st)) {
    const own = st.voice && guideOf(st) === 'voice' ? st.voice.sec : null;
    return (
      <>
        <Length label="This part lasts" sec={st.sec} onChange={(sec) => set({ sec })} />
        {own && (own === st.sec
          ? <p className="mut">As long as your recording.</p>
          : <button type="button" className="btn" onClick={() => set({ sec: own })}>Match the recording, {long(own)}</button>)}
      </>
    );
  }
  if (st.fast) {
    const f = st.fast;
    const to = (p) => set({ fast: { ...f, ...p } });
    const most = st.world ? limitsOf(st) : { reps: 500, rounds: 50, rest: 1800, in: 10, out: 10 };
    return (
      <div className="counts">
        <Num label="Breaths in a round" value={f.reps} min={1} max={most.reps} step={5} onChange={(reps) => to({ reps })} />
        <Num label="Rounds" value={f.rounds} min={1} max={most.rounds} onChange={(rounds) => to({ rounds })} />
        <Num label="Breathe in, seconds" value={f.in} min={most.least ?? 0} max={most.in} step={0.1} whole={false} onChange={(v) => to({ in: v })} />
        <Num label="Breathe out, seconds" value={f.out} min={most.least ?? 0.2} max={most.out} step={0.1} whole={false} onChange={(v) => to({ out: v })} />
        {f.rounds > 1 && <Length label="Rest between rounds" sec={f.rest} min={0} max={most.rest} onChange={(rest) => to({ rest })} />}
        {st.world && guided(st) && <p className="mut">The voice guides up to 3 rounds of 30 breaths, a minute each. Make it as short as you like. With fewer breaths each can be slower. For more, choose the sound alone under What do you hear.</p>}
        {wayOf(st) === 'pranoday' && f.in > 0 && <p className="mut">It begins with the breath out. The seconds in are for rising up, while the breath comes in by itself.</p>}
        {f.in === 0 && <p className="mut">With 0 in, the breath comes back in by itself.</p>}
      </div>
    );
  }
  if (st.breath) {
    const b = st.breath;
    const to = (p) => set({ breath: { ...b, ...p } });
    const turns = b.alternate && !b.by; // then every set has an even number of breaths
    const total = breathsIn(b);
    const sets = setsIn(b).length;
    const fits = isByCount(b.ratio) && (b.matra || 1) === 1;
    const pick = (n) => to({ ratio: byCount(n), matra: 1 });
    const word = b.ratio[1] > 0 ? 'Kumbhaks' : 'Breaths';
    const count = (n) => {
      const all = turns ? n + (n % 2) : n;
      const into = splitsOf({ ...b, rounds: all, sets: 1 }).filter((d) => d <= sets).at(-1);
      to({ sets: into, rounds: all / into });
    };
    return (
      <>
        {b.own ? (
          <>
            <div className="counts">
              {['Breathe in', 'Hold', 'Breathe out'].map((l, i) => <Num key={l} label={`${l}, seconds`} value={b.ratio[i]} min={i === 1 ? 0 : 1} max={300} onChange={(v) => to({ ratio: b.ratio.with(i, v) })} />)}
              <Num label="Hold empty, seconds" value={b.empty} min={0} max={120} onChange={(empty) => to({ empty })} />
            </div>
            <Pick
              label="Which nostrils" value={b.by ? 'same' : b.alternate ? 'turn' : 'both'}
              options={[{ id: 'both', name: 'Both together' }, { id: 'turn', name: 'Left and right in turn' }, { id: 'same', name: 'Always the same way' }]}
              onPick={(id) => to({ alternate: id === 'turn', by: id === 'same' ? b.by || ['right', 'left'] : undefined })}
            />
            {b.by && ['Breathe in through', 'Breathe out through'].map((l, i) => <Pick key={l} label={l} value={b.by[i]} options={[{ id: 'left', name: 'Left' }, { id: 'right', name: 'Right' }, { id: 'both', name: 'Both' }]} onPick={(v) => to({ by: b.by.with(i, v) })} />)}
            {String(b.by) === 'right,left' && <p className="mut">In by the right and out by the left is Surya Bhedi.</p>}
          </>
        ) : b.ratio[1] > 0 ? (
          <>
            <Pick label="Your count, in 1 : 4 : 2" value={fits ? b.ratio[0] : null} options={COUNTS.map((n) => ({ id: n, name: String(n) }))} onPick={pick} />
            <Num label="Or any other count" value={fits ? b.ratio[0] : LEAST} min={LEAST} max={MOST} onChange={pick} />
            {!fits && <p className="mut">This part still runs in {b.ratio.join('-')}. Choose a count and it will follow 1 : 4 : 2.</p>}
          </>
        ) : (
          <div className="counts">
            {['Breathe in', '', 'Breathe out'].map((l, i) => l && <Num key={l} label={`${l}, seconds`} value={b.ratio[i]} min={1} max={60} onChange={(v) => to({ ratio: b.ratio.with(i, v) })} />)}
          </div>
        )}
        <Bar ratio={b.ratio.map((n) => n * (b.matra || 1))} />
        <p className="mut">One breath takes {long(b.ratio.reduce((a, n) => a + n, 0) * (b.matra || 1) + (b.empty ?? EMPTY))}.{!b.own && ` After every breath out, hold empty for ${EMPTY} seconds. That is not part of the ratio.`}</p>
        {b.ratio[1] > 0 && <p className="mut">Let the hold grow slowly, with your teacher.</p>}
        <Num label={`${word} in all`} value={total} min={turns ? 2 : 1} max={400} step={turns ? 2 : 1} onChange={count} />
        {splitsOf(b).length > 1 && <Pick label="Split it" value={sets} options={splitsOf(b).map((d) => ({ id: d, name: d === 1 ? 'In one go' : setWords({ ...b, sets: d, rounds: total / d }) }))} onPick={(d) => to({ sets: d, rounds: total / d })} />}
        {turns && <p className="mut">{sets > 1 ? 'Every set begins' : 'It begins'} with a breath in on the left and ends with a breath out on the left.</p>}
        {sets > 1 && <Length label="Rest between sets" sec={b.rest} min={0} max={1800} onChange={(rest) => to({ rest })} />}
      </>
    );
  }
  if (st.rounds) {
    const r = st.rounds;
    const to = (p) => set({ rounds: { ...r, ...p } });
    return (
      <div className="counts">
        <Num label="Rounds" value={r.n} min={1} max={500} onChange={(n) => to({ n })} />
        <Length label="Each round" sec={r.sec} min={3} max={7200} onChange={(sec) => to({ sec })} />
        {r.n > 1 && <Length label="Rest between rounds" sec={r.rest} min={0} max={1800} onChange={(rest) => to({ rest })} />}
      </div>
    );
  }
  const whole = st.sec % 60 === 0;
  return (
    <>
      <Length label="This part lasts" sec={st.sec} onChange={(sec) => set({ sec, ...((sec % 60 || (sec / 60) % (st.sets || 1)) && { sets: 1 }) })} />
      {whole && partsOf(st.sec / 60, 12).length > 1 && <Pick label="Split it" value={setsOf(st)} options={splits(st.sec / 60, 12, (d) => `${st.sec / 60 / d} min`)} onPick={(sets) => set({ sets, rest: st.rest ?? 60 })} />}
      {setsOf(st) > 1 && <Length label="Rest between sets" sec={st.rest || 0} min={0} max={1800} onChange={(rest) => set({ rest })} />}
    </>
  );
}

// The quiet before something: the person's usual time, none, or a time of its own.
export function Quiet({ label, value, usual, onChange }) {
  const own = value != null && value !== 0;
  return (
    <>
      <Pick
        label={label} value={value == null ? 'usual' : value === 0 ? 'none' : 'own'}
        options={[{ id: 'usual', name: `As usual, ${long(usual)}` }, { id: 'none', name: 'None' }, { id: 'own', name: 'My own' }]}
        onPick={(id) => onChange(id === 'usual' ? undefined : id === 'none' ? 0 : own ? value : 30)}
      />
      {own && <Length label="It lasts" sec={value} max={3600} onChange={onChange} />}
    </>
  );
}
function Fine({ locked, st, set, block, setBlock, settle }) {
  const b = !guideOf(st) && st.breath;
  const to = (p) => set({ breath: { ...b, ...p } });
  const spread = () => {
    const undo = spreadCount({ ratio: b.ratio, matra: b.matra });
    toast(`${b.ratio.join('-')} is now used in all your practices`, undo);
  };
  if (!b && isGroup(block)) return null;
  return (
    <details className="fine">
      <summary>Fine details</summary>
      <fieldset disabled={locked}>
        {!isGroup(block) && <Quiet label="Quiet before it begins" value={block.ready} usual={settle} onChange={(ready) => setBlock({ ready })} />}
        {b && (
          <>
            <label className="check"><input type="checkbox" checked={b.alternate} onChange={(e) => to({ alternate: e.target.checked })} /><span>Alternate the nostrils</span></label>
            {b.ratio[1] > 0 && <button type="button" className="btn" onClick={spread}>Use {b.ratio.join('-')} in all my practices</button>}
            <details>
              <summary>The three grades in the Gheranda Samhita</summary>
              <ul className="grades">{GRADES.map((g) => <li key={g.id}><b>{g.sa}</b><span>{g.ratio.join('-')}</span></li>)}</ul>
              <p className="mut">For seasoned practice under a teacher. A map, not a target.</p>
            </details>
          </>
        )}
      </fieldset>
    </details>
  );
}

// A world of its own has one sound. Only the voice in it can be chosen, by those it is open for.
export const VOICE = [{ id: 'told', name: 'With the voice' }, { id: 'sound', name: 'Sound alone' }];
export const withVoice = (st, told) => fitJourney({ ...st, told });
function HearJourney({ st, set, lib }) {
  const { me } = useSession();
  const { data } = useLibrary();
  if (lib) return <><Pick label="Who can have the voice in it?" value={st.voiced === SAMAYAN ? SAMAYAN : st.voiced ? 'all' : 'us'} options={[{ id: 'us', name: 'Only admins' }, { id: SAMAYAN, name: 'S-Turn Samayans' }, { id: 'all', name: 'All who can open it' }]} onPick={(id) => set({ ...withVoice(st, id !== 'us'), voiced: id === 'all' || (id === SAMAYAN && id) })} /><p className="mut">Its sound is always there. The voice guides from the start, and each person may choose the sound alone.</p></>;
  if (!me.admin && !data?.items.find((x) => x.id === st.from)?.voiced) return <p className="mut">Its own sound, made for this practice alone.</p>;
  return <Pick label="What guides you" value={guided(st) ? 'told' : 'sound'} options={VOICE} onPick={(id) => { const { told, sec } = withVoice(st, id === 'told'); set({ told, sec }); }} />;
}
// A breath with a world of its own: with the voice in it, or its sound alone.
function HearWorld({ st, set, x }) {
  const { me } = useSession();
  const now = !st.world ? null : guided(st) ? 'told' : 'sound';
  const choose = (id) => {
    if (id === now) return;
    hush();
    const to = withVoice({ ...st, ...inWorld(st, x) }, id === 'told');
    const was = { world: st.world, from: st.from, told: st.told, fast: st.fast };
    set({ world: to.world, from: to.from, told: to.told, fast: to.fast });
    if (Object.keys(st.fast).some((k) => st.fast[k] !== to.fast[k])) toast(`The voice guides ${to.fast.rounds} × ${to.fast.reps} breaths, so it is that now`, () => set(was));
  };
  const ways = VOICE.filter((v) => v.id !== 'told' || me.admin || x.voiced);
  return <Pick label="What guides you" value={now} options={ways} onPick={choose} />;
}
export function Hear(props) {
  const { st, lib } = props;
  const { data } = useLibrary();
  if (st.journey || (st.world && lib)) return <HearJourney {...props} />;
  const x = !lib && st.fast && (data?.items || []).find((y) => y.world && y.world === wayOf(st));
  return <>{x && <HearWorld {...props} x={x} />}{!st.world && <HearAny {...props} />}</>;
}
function HearAny({ st, set, lib }) {
  const { sounds } = useSounds();
  const coming = useBringing();
  const [pick, setPick] = useState(null); // voice | music
  const [all, setAll] = useState(false);
  const [heard, setHeard] = useState(null); // coming | on
  useEffect(() => hush, []);
  const by = guideOf(st);
  const bed = bedOf(st);
  // A counted breath has a sound of its own, in three designs, and music under it. Any other practice is its music.
  const own = !by && (st.breath || st.fast) ? DESIGNS[soundId(st)] : null;
  const design = designOf(st);
  const best = bestBed(st);
  const mine = own ? [{ id: 'made', name: 'Its own' }] : [...new Set([best, ...(by || st.breath || st.fast ? [] : [0, 1, 2].map((n) => `${soundId(st)}.${n}`))])].map(bedNamed);
  const named = bedNamed(bed);
  const ways = [...mine, ...(named && !mine.includes(named) ? [named] : []), { id: 'own', name: lib ? 'Our own file' : 'My music' }, { id: 'silence', name: own ? 'None' : 'Silence' }, { id: 'more', name: all ? 'Fewer' : 'All the music' }];
  const choose = (p) => {
    set(p);
    taste({ ...st, ...p }, setHeard);
  };
  const guide = (id) => {
    hush();
    if (id !== 'voice') leaveOpen(`${st.id} voice`);
    if (id === 'bells') set({ guide: 'bells', ...(by === 'voice' && !ownWay(st) && !st.sec && { sec: 600 }) });
    else if (id === 'item') set({ guide: undefined, voice: undefined });
    else if (st.voice) set({ guide: undefined, sec: by === 'voice' ? st.sec : st.voice.sec });
    else setPick('voice');
  };
  const behind = (id) => {
    if (id !== 'own') leaveOpen(`${st.id} music`);
    if (id === 'own') {
      hush();
      if (st.music) set({ bed: id });
      else setPick('music');
      return;
    }
    if (id === 'silence') {
      hush();
      set({ bed: id });
    } else choose({ bed: id === best && !by ? undefined : id });
  };
  const put = (what) => (f) => {
    const s = { id: f.id, name: f.name, sec: f.sec };
    if (what === 'voice') set({ voice: s, guide: undefined, sec: f.sec, sets: 1 });
    else set({ music: s, bed: 'own' });
  };
  const chosen = (f) => {
    leaveOpen(`${st.id} ${pick}`);
    put(pick)(f);
    setPick(null);
  };
  const Coming = ({ what }) => {
    const x = coming.find((y) => y.into === `${st.id} ${what}`);
    return x ? <p className="mut">{x.problem ? `${x.name} is not here yet. ${x.problem}` : `${x.name} is on its way, ${howFar(x).toLowerCase()}. It will take its place here by itself.`}</p> : null;
  };
  const Row = ({ s, what }) => (
    <div className="mine">
      <span><b>{s.name}</b><small>{!lib && !s.item && sounds && !sounds.files.some((f) => f.id === s.id) ? 'No longer in your audio' : long(s.sec)}</small></span>
      <button type="button" className="btn" onClick={() => { hush(); setPick(what); }}>Change</button>
    </div>
  );
  return (
    <>
      <Pick
        label={lib ? 'What guides them' : 'What guides you'} value={by || 'bells'} onPick={guide}
        options={[{ id: 'bells', name: st.breath || st.fast ? 'Sound of the breath' : 'Bells' }, ...(itemLeads(st) ? [{ id: 'item', name: 'Its own audio' }] : []), { id: 'voice', name: lib ? 'A recording' : 'My recording' }]}
      />
      {by === 'voice' && <Row s={st.voice} what="voice" />}
      {Coming({ what: 'voice' })}
      {own && (
        <>
          <Pick label="Its sound" value={design} options={own.map(([name], n) => ({ id: n, name }))} onPick={(n) => choose({ sound: n === bestDesign(st) ? undefined : `${soundId(st)}.${n}` })} />
          <p className="mut">{own[design][1]}</p>
        </>
      )}
      <Pick label={own ? 'Music under it' : by ? 'What plays behind it' : 'What plays'} value={ways.some((x) => x.id === bed) ? bed : 'more'} onPick={(id) => (id === 'more' ? setAll(!all) : behind(id))} options={ways} />
      {named?.about && <p className="mut">{named.about}</p>}
      <p className="mut hearing" role="status">{heard ? <>{heard === 'coming' ? 'Bringing the sound' : 'You hear a little of it'}<button type="button" className="quiet" onClick={hush}>Stop</button></> : 'Tap a sound to hear a little of it.'}</p>
      {all && GROUPS.map((of) => <Pick key={of} label={of} value={bed} onPick={behind} options={BEDS.filter((b) => b.of === of)} />)}
      {bed === 'own' && st.music && <Row s={st.music} what="music" />}
      {Coming({ what: 'music' })}
      {pick && lib && lib(pick, chosen, () => setPick(null))}
      {pick && !lib && <SoundPicker title={pick === 'voice' ? 'Your recording' : 'Your music'} onPick={chosen} onBring={(file, sec) => { bring({ file, sec, into: `${st.id} ${pick}`, onDone: put(pick) }); setPick(null); }} onClose={() => setPick(null)} />}
    </>
  );
}
export const heard = (st) => {
  if (insideOf(st)) return guided(st) ? 'Its own sound, with the voice' : 'Its own sound';
  const by = guideOf(st);
  const bed = bedOf(st);
  const first = by === 'voice' ? st.voice.name : by === 'item' ? 'Its own audio' : st.breath || st.fast ? DESIGNS[soundId(st)][designOf(st)][0] : null;
  const music = bed === 'silence' || bed === 'made' ? null : bed === 'own' ? st.music?.name || 'My music' : bedNamed(bed).name;
  return [first, music].filter(Boolean).join(', over ') || 'Bells';
};

export function Panel({ title, sub, onClose, done = 'Done', children }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current.focus({ preventScroll: true });
    const key = (e) => e.key === 'Escape' && !document.querySelector('dialog[open]') && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  return (
    <aside className="panel" ref={ref} tabIndex={-1} aria-label={title}>
      <header>
        <div><h2>{title}</h2><p>{sub}</p></div>
        <button type="button" className="btn main" onClick={onClose}>{done}</button>
      </header>
      {children}
    </aside>
  );
}

export function PartPanel({ st, block, find, settle, locked, fresh, set, setBlock, groups, onAnother, onMove, onRemove, onClose }) {
  const [open, setOpen] = useState(fresh ? 'what' : 'long');
  const flip = (id) => () => {
    hush();
    setOpen(open === id ? '' : id);
  };
  const total = long(practiceSec(st));
  return (
    <Panel title={st.name || 'Unnamed'} sub={`${blockOf(st.kind).name}, ${total}`} onClose={onClose}>
      <Ask q="What is it?" answer={st.name || 'Give it a name'} open={open === 'what'} onOpen={flip('what')} locked={locked}><What st={st} set={set} find={find} /></Ask>
      <Ask q="How long?" answer={[total, guideOf(st) ? '' : aboutPart({ ...st, bed: 'silence', sound: undefined })].filter(Boolean).join(', ')} open={open === 'long'} onOpen={flip('long')} locked={locked}><HowLong st={st} set={set} /></Ask>
      <Ask q="What do you hear?" answer={heard(st)} open={open === 'hear'} onOpen={flip('hear')} locked={locked}><Hear st={st} set={set} /></Ask>
      {st.kind === 'bhajan' && <Ask q="Which flower?" answer={flowerWords(st)} open={open === 'flower'} onOpen={flip('flower')} locked={locked}><Flower st={st} set={set} /></Ask>}
      <Fine locked={locked} st={st} set={set} block={block} setBlock={setBlock} settle={settle} />
      {!locked && (
        <footer>
          <button type="button" className="quiet" onClick={onAnother}>Add another {blockOf(st.kind).name.toLowerCase()} after it</button>
          {isGroup(block) && <button type="button" className="quiet" onClick={() => onMove(null)}>Take it out of {blockName(block)}</button>}
          {groups.filter((g) => g.id !== block.id).map((g) => <button key={g.id} type="button" className="quiet" onClick={() => onMove(g.id)}>Move it into {blockName(g)}</button>)}
          <button type="button" className="quiet red" onClick={onRemove}>Remove this part</button>
        </footer>
      )}
    </Panel>
  );
}

export const countOf = (b) => (b.steps.length ? `${b.steps.length} ${b.steps.length === 1 ? 'practice' : 'practices together'}` : 'Empty, for now');

export function GroupPanel({ block, settle, locked, setBlock, onOpen, onAdd, onUngroup, onRemove, onClose }) {
  return (
    <Panel title={blockName(block)} sub={countOf(block)} onClose={onClose}>
      <section className="inside">
        {block.steps.length > 0 && (
          <ul className="picklist">
            {block.steps.map((x) => <li key={x.id}><button type="button" onClick={() => onOpen(x.id)}><Icon name={blockOf(x.kind).id} /><b>{x.name || 'Unnamed'}</b><small>{long(practiceSec(x))}</small></button></li>)}
          </ul>
        )}
        {!locked && <button type="button" className={`btn${block.steps.length ? '' : ' main'}`} onClick={onAdd}><Icon name="plus" />{block.steps.length ? 'Add another practice' : 'Add a practice to this group'}</button>}
      </section>
      <fieldset disabled={locked} className="plain">
        <label className="field"><span>Name of this group</span><input value={block.name ?? blockName(block)} maxLength={60} onChange={(e) => setBlock({ name: e.target.value })} /></label>
        <Quiet label="Quiet before it begins" value={block.ready} usual={settle} onChange={(ready) => setBlock({ ready })} />
        <Quiet label="Rest between its practices" value={block.gap} usual={settle} onChange={(gap) => setBlock({ gap })} />
      </fieldset>
      {!locked && (
        <footer>
          {block.steps.length > 0 && <button type="button" className="quiet" onClick={onUngroup}>Ungroup, and keep its practices</button>}
          <button type="button" className="quiet red" onClick={onRemove}>{block.steps.length ? 'Remove this group and its practices' : 'Remove this group'}</button>
        </footer>
      )}
    </Panel>
  );
}
