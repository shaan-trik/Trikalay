import { useEffect, useRef, useState } from 'react';
import { FAST, GRADES, IDEAL, bedOf, blockOf, guideOf, long, ownWay, partsOf, practiceSec, ratioText, setsOf } from '../../../shared/breath.js';
import { isGroup } from '../../../shared/groups.js';
import Icon from '../Icon.jsx';
import { hush, listen } from '../lib/beds.js';
import { bring, leaveOpen, useBringing } from '../lib/bringing.js';
import { useSounds } from '../lib/sounds.js';
import { toast } from '../ui/bits.jsx';
import { howFar } from '../ui/Bringing.jsx';
import { Length, Num, Pick } from '../ui/numbers.jsx';
import SoundPicker from './Sound.jsx';
import { BEDS, CALM, aboutPart, blockName, spreadCount, startOf } from './sequences.js';

const isIdeal = (b) => b.ideal ?? (b.ratio[1] === b.ratio[0] * 4 && b.ratio[2] === b.ratio[0] * 2);

function Bar({ ratio, label }) {
  const names = ['In', 'Hold', 'Out'];
  return (
    <div className="ratio">
      <span>{label}</span>
      <div aria-hidden="true">{ratio.map((n, i) => n > 0 && <i key={i} className={`r${i}`} style={{ flexGrow: n }}>{names[i]}</i>)}</div>
      <b>{ratioText(ratio)}</b>
    </div>
  );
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

function What({ st, set }) {
  const name = (
    <label className="field">
      <span>{st.kind === 'pranayam' ? 'Its name, or your own' : 'Its name'}</span>
      <input value={st.name} maxLength={60} onChange={(e) => set({ name: e.target.value })} />
    </label>
  );
  if (st.kind !== 'pranayam') return name;
  const fast = !!st.fast;
  const way = (id) => {
    if ((id === 'fast') === fast) return;
    if (id === 'fast') set({ name: FAST[0].name, breath: undefined, fast: { in: FAST[0].in, out: FAST[0].out, reps: 30, rounds: 3, rest: 30 } });
    else set({ ...structuredClone(startOf('pranayam')), fast: undefined });
  };
  const calm = (n) => {
    if (n === 'Matrika-baddha') set({ name: n, breath: { ...st.breath, alternate: false, rounds: 2, sets: 1 } });
    else set({ name: n, breath: { ...st.breath, alternate: true, ...(st.name === 'Matrika-baddha' && { rounds: 12, sets: 1 }) } });
  };
  return (
    <>
      <Pick label="Breathing" value={fast ? 'fast' : 'calm'} onPick={way} options={[{ id: 'calm', name: 'Calm' }, { id: 'fast', name: 'Fast' }]} />
      <Pick
        value={st.name} options={(fast ? FAST.map((f) => f.name) : CALM).map((n) => ({ id: n, name: n }))}
        onPick={(n) => (fast ? set({ name: n, fast: { ...st.fast, in: FAST.find((f) => f.name === n).in, out: FAST.find((f) => f.name === n).out } }) : calm(n))}
      />
      {name}
    </>
  );
}

const splits = (n, most, each) => partsOf(n, most).map((d) => ({ id: d, name: d === 1 ? 'In one go' : `${d} sets of ${each(d)}` }));

function HowLong({ st, set }) {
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
    return (
      <div className="counts">
        <Num label="Breaths in a round" value={f.reps} min={1} max={500} step={5} onChange={(reps) => to({ reps })} />
        <Num label="Rounds" value={f.rounds} min={1} max={50} onChange={(rounds) => to({ rounds })} />
        <Num label="Breathe in, seconds" value={f.in} min={0} max={10} step={0.1} whole={false} onChange={(v) => to({ in: v })} />
        <Num label="Breathe out, seconds" value={f.out} min={0.2} max={10} step={0.1} whole={false} onChange={(v) => to({ out: v })} />
        {f.rounds > 1 && <Length label="Rest between rounds" sec={f.rest} min={0} max={1800} onChange={(rest) => to({ rest })} />}
        {f.in === 0 && <p className="mut">With 0 in, the breath comes back in by itself.</p>}
      </div>
    );
  }
  if (st.breath) {
    const b = st.breath;
    const to = (p) => set({ breath: { ...b, ...p } });
    const total = b.rounds * b.sets;
    const ideal = isIdeal(b);
    const word = b.ratio[1] > 0 ? 'Kumbhaks' : 'Breaths';
    const count = (n) => {
      const sets = partsOf(n).filter((d) => d <= b.sets).at(-1);
      to({ sets, rounds: n / sets });
    };
    return (
      <>
        <Pick
          label="Your ratio" value={ideal ? 'ideal' : 'own'}
          options={[{ id: 'ideal', name: 'Ideal, 1 : 4 : 2' }, { id: 'own', name: 'My own' }]}
          onPick={(id) => to(id === 'ideal' ? { ideal: true, ratio: [b.ratio[0], b.ratio[0] * 4, b.ratio[0] * 2] } : { ideal: false })}
        />
        {ideal ? (
          <div className="counts">
            <Num label="Breathe in" value={b.ratio[0]} min={1} max={40} onChange={(n) => to({ ideal: true, ratio: [n, n * 4, n * 2] })} />
            <p className="follow">Hold {b.ratio[1]}<br />Breathe out {b.ratio[2]}</p>
          </div>
        ) : (
          <>
            <div className="counts three">
              {['Breathe in', 'Hold', 'Breathe out'].map((l, i) => <Num key={l} label={l} value={b.ratio[i]} min={i === 1 ? 0 : 1} max={[40, 160, 80][i]} onChange={(v) => to({ ideal: false, ratio: b.ratio.with(i, v) })} />)}
            </div>
            <Bar ratio={b.ratio} label="Yours" />
            <Bar ratio={IDEAL} label="Ideal" />
          </>
        )}
        {b.ratio[1] > 0 && <p className="mut">Let the hold grow slowly, with your teacher.</p>}
        <Num label={`${word} in all`} value={total} min={1} max={400} onChange={count} />
        {partsOf(total, 12).length > 1 && <Pick label="Split it" value={b.sets} options={splits(total, 12, (d) => total / d)} onPick={(sets) => to({ sets, rounds: total / sets })} />}
        {b.sets > 1 && <Length label="Rest between sets" sec={b.rest} min={0} max={1800} onChange={(rest) => to({ rest })} />}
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
    const undo = spreadCount({ ratio: b.ratio, matra: b.matra, ideal: isIdeal(b) });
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
            <Num label="One count, seconds" value={b.matra} min={0.5} max={3} step={0.1} whole={false} onChange={(matra) => to({ matra })} />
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

function Hear({ st, set }) {
  const { sounds } = useSounds();
  const coming = useBringing();
  const [pick, setPick] = useState(null); // voice | music
  useEffect(() => hush, []);
  const by = guideOf(st);
  const bed = bedOf(st);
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
    set({ bed: id });
    listen(id);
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
      <span><b>{s.name}</b><small>{sounds && !sounds.files.some((f) => f.id === s.id) ? 'No longer in your audio' : long(s.sec)}</small></span>
      <button type="button" className="btn" onClick={() => { hush(); setPick(what); }}>Change</button>
    </div>
  );
  return (
    <>
      <Pick
        label="What guides you" value={by || 'bells'} onPick={guide}
        options={[{ id: 'bells', name: st.breath || st.fast ? 'Bells for the breath' : 'Bells' }, ...(st.item && !ownWay(st) ? [{ id: 'item', name: 'Its own audio' }] : []), { id: 'voice', name: 'My recording' }]}
      />
      {by === 'voice' && <Row s={st.voice} what="voice" />}
      {Coming({ what: 'voice' })}
      <Pick label="What plays behind it" value={bed} onPick={behind} options={BEDS} />
      {bed === 'own' && st.music && <Row s={st.music} what="music" />}
      {Coming({ what: 'music' })}
      {pick && <SoundPicker title={pick === 'voice' ? 'Your recording' : 'Your music'} onPick={chosen} onBring={(file, sec) => { bring({ file, sec, into: `${st.id} ${pick}`, onDone: put(pick) }); setPick(null); }} onClose={() => setPick(null)} />}
    </>
  );
}
const heard = (st) => {
  const by = guideOf(st);
  const bed = bedOf(st);
  const first = by === 'voice' ? st.voice.name : by === 'item' ? 'Its own audio' : 'Bells';
  return bed === 'silence' ? first : `${first}, ${bed === 'own' ? st.music?.name || 'my music' : BEDS.find((b) => b.id === bed).name.toLowerCase()}`;
};

export function Panel({ title, sub, onClose, children }) {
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
        <button type="button" className="btn main" onClick={onClose}>Done</button>
      </header>
      {children}
    </aside>
  );
}

export function PartPanel({ st, block, settle, locked, fresh, set, setBlock, groups, onAnother, onMove, onRemove, onClose }) {
  const [open, setOpen] = useState(fresh ? 'what' : 'long');
  const flip = (id) => () => {
    hush();
    setOpen(open === id ? '' : id);
  };
  const total = long(practiceSec(st));
  return (
    <Panel title={st.name || 'Unnamed'} sub={`${blockOf(st.kind).name}, ${total}`} onClose={onClose}>
      <Ask q="What is it?" answer={st.name || 'Give it a name'} open={open === 'what'} onOpen={flip('what')} locked={locked}><What st={st} set={set} /></Ask>
      <Ask q="How long?" answer={[total, guideOf(st) ? '' : aboutPart({ ...st, bed: 'drone' })].filter(Boolean).join(', ')} open={open === 'long'} onOpen={flip('long')} locked={locked}><HowLong st={st} set={set} /></Ask>
      <Ask q="What do you hear?" answer={heard(st)} open={open === 'hear'} onOpen={flip('hear')} locked={locked}><Hear st={st} set={set} /></Ask>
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

export const countOf = (b) => (b.steps.length ? `${b.steps.length} ${b.steps.length === 1 ? 'part' : 'parts together'}` : 'Empty, for now');

export function GroupPanel({ block, settle, locked, setBlock, onOpen, onAdd, onUngroup, onRemove, onClose }) {
  return (
    <Panel title={blockName(block)} sub={countOf(block)} onClose={onClose}>
      <section className="inside">
        {block.steps.length > 0 && (
          <ul className="picklist">
            {block.steps.map((x) => <li key={x.id}><button type="button" onClick={() => onOpen(x.id)}><Icon name={blockOf(x.kind).id} /><b>{x.name || 'Unnamed'}</b><small>{long(practiceSec(x))}</small></button></li>)}
          </ul>
        )}
        {!locked && <button type="button" className={`btn${block.steps.length ? '' : ' main'}`} onClick={onAdd}><Icon name="plus" />Add to this group</button>}
      </section>
      <fieldset disabled={locked} className="plain">
        <label className="field"><span>Name of this group</span><input value={block.name ?? blockName(block)} maxLength={60} onChange={(e) => setBlock({ name: e.target.value })} /></label>
        <Quiet label="Quiet before it begins" value={block.ready} usual={settle} onChange={(ready) => setBlock({ ready })} />
        <Quiet label="Rest between its parts" value={block.gap} usual={settle} onChange={(gap) => setBlock({ gap })} />
      </fieldset>
      {!locked && (
        <footer>
          {block.steps.length > 0 && <button type="button" className="quiet" onClick={onUngroup}>Ungroup, and keep its parts</button>}
          <button type="button" className="quiet red" onClick={onRemove}>{block.steps.length ? 'Remove this group and its parts' : 'Remove this group'}</button>
        </footer>
      )}
    </Panel>
  );
}
