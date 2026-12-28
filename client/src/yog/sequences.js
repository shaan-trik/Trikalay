// A person's own practices. In the saved plan they are `sequences`, each with blocks that hold its parts.
import { BLOCKS, EMPTY, bedOf, bestBed, bestDesign, blockOf, breathsIn, designOf, guideOf, long, minutesOf, practicesIn, setWords, setsIn, setsOf, soundId } from '../../../shared/breath.js';
import { hasNaam, isBefore, partOf, renewed } from '../../../shared/ready.js';
import { DAY, basePlan, livePlan, onDay } from '../../../shared/day.js';
import { guided } from '../../../shared/journeys.js';
import { addOnly, followOf, sitsOf, wholeOf } from '../../../shared/only.js';
import { dropPractices, usingOf } from '../../../shared/plans.js';
import { toast } from '../ui/bits.jsx';
import { lastOf } from '../lib/journey.js';
import { newId } from '../lib/marks.js';
import { changePlan, getSession } from '../lib/session.js';
import { DESIGNS, bedNamed } from './pieces.js';

// A new part can be sat with as it is. Every question already has a gentle answer.
const START = {
  pranayam: { name: 'My breath', breath: { own: true, ratio: [4, 4, 6], rounds: 12, matra: 1, alternate: false, sets: 1, rest: 30, empty: EMPTY } },
  dhyan: { name: 'Dharana', sec: 1200 },
  yoga: { name: 'Surya Namaskar', rounds: { n: 12, sec: 50, rest: 0 } },
  ritual: { name: 'Ritual', sec: 600 },
  bhajan: { name: 'Bhakti', sec: 900 },
  timer: { name: 'Timed task', sec: 600 },
};
export const newPart = (kind) => ({ id: newId(), kind, ...structuredClone(START[kind]) });
// Their own fast breath, at any speed.
export const newFast = () => ({ id: newId(), kind: 'pranayam', name: 'My fast breath', fast: { way: 'own', in: 1, out: 1, reps: 30, rounds: 3, rest: 30 } });
export const startOf = (kind) => START[kind];
export const blockWith = (part) => ({ id: newId(), kind: blockOf(part.kind).id, steps: [part] });

// One practice from the library as a part the person can make their own.
// The naam they chose last goes with it.
export const stepOf = (x) => ({ id: newId(), ...partOf(x), ...(hasNaam(x) && lastOf('sumiran').naam && { naam: lastOf('sumiran').naam }) });
export const seqLength = (seq, settle) => (practicesIn(seq).length ? minutesOf(seq, settle) : 1);
export const newSequence = (name, parts) => ({ id: newId(), name, blocks: parts.map(blockWith) });

// A whole sequence from Browse as the person's own. What an admin changes in Browse later does not reach it.
export const sequenceFrom = (x) => ({ id: newId(), from: x.id, name: x.title, blocks: x.body.blocks.map((b) => ({ ...structuredClone(b), id: newId(), steps: b.steps.map((s) => ({ ...structuredClone(s), id: newId() })) })) });
export const tookFrom = (plan, item) => plan.sequences.find((q) => q.from === item && practicesIn(q).length);

// The person's own practice that holds only this one from the library.
export const madeFrom = (plan, item) => plan.sequences.find((q) => {
  const parts = practicesIn(q);
  return parts.length === 1 && parts[0].from === item;
});

// One line that says what the part is, in the person's own terms.
export function aboutPart(st) {
  const by = guideOf(st);
  const out = hasNaam(st) ? [st.naam] : [];
  if (st.journey) return [...out, guided(st) && 'with the voice'].filter(Boolean).join(', ');
  if (by) out.push(by === 'voice' && !st.voice.item ? 'your recording' : 'guided');
  else if (st.fast) out.push(`${st.fast.rounds} × ${st.fast.reps} breaths`);
  else if (st.breath) {
    out.push(`${breathsIn(st.breath)} ${st.breath.ratio[1] > 0 ? 'kumbhaks' : 'breaths'}`);
    if (setsIn(st.breath).length > 1) out.push(setWords(st.breath));
  } else if (st.rounds) out.push(st.rounds.n === 1 ? '1 round' : `${st.rounds.n} rounds`);
  else if (setsOf(st) > 1) out.push(`${st.sets} sets of ${long(st.sec / st.sets)}`);
  if (st.world) return [...out, guided(st) && 'with the voice'].filter(Boolean).join(', ');
  const bed = bedOf(st);
  if ((st.breath || st.fast) && !by && designOf(st) !== bestDesign(st)) out.push(DESIGNS[soundId(st)][designOf(st)][0]);
  if (bed !== 'silence' && bed !== bestBed(st)) out.push(bed === 'own' ? 'your music' : bedNamed(bed).name);
  return out.join(', ');
}
export const blockName = (b) => b.name || BLOCKS.find((x) => x.id === b.kind)?.name || 'My group';

// The sign a whole practice is shown by: that of its first part.
export const faceOf = (q) => {
  const first = q && practicesIn(q)[0];
  return first ? blockOf(first.kind).id : 'dhyan';
};

const withSequence = (p, seq) => {
  const has = p.sequences.some((s) => s.id === seq.id);
  const dur = seqLength(seq, p.settle);
  return {
    ...p,
    sequences: has ? p.sequences.map((s) => (s.id === seq.id ? seq : s)) : [...p.sequences, seq],
    yog: p.yog.map((x) => (x.seq === seq.id ? { ...x, name: seq.name, dur } : x)),
  };
};
export const saveSequence = (seq) => changePlan((p) => withSequence(p, seq));
// A locked practice refuses every change until it is unlocked.
export const editSequence = (id, fn) => changePlan((p) => {
  const q = p.sequences.find((s) => s.id === id);
  return !q || q.lock ? p : withSequence(p, fn(q));
});
export const lockSequence = (id, lock) => changePlan((p) => ({ ...p, sequences: p.sequences.map((s) => (s.id === id ? { ...s, lock } : s)) }));
// Deleted from everywhere they are used, with the way back.
export function deleteSequences(ids, text) {
  const { sequences, yog, starts, sleep, plans, using } = getSession().plan;
  changePlan((p) => dropPractices(p, ids));
  toast(text, () => changePlan((p) => ({ ...p, sequences, yog, starts, sleep, plans, using })));
}
export function copySequence(q) {
  const { lock, ...rest } = structuredClone(q);
  const copy = { ...rest, id: newId(), name: `${q.name.slice(0, 50)}, copy`, blocks: rest.blocks.map((b) => ({ ...b, id: newId(), steps: b.steps.map((s) => ({ ...s, id: newId() })) })) };
  saveSequence(copy);
  return copy;
}
// The same count for every calm pranayam in every practice that is not locked. Gives back how to undo it.
export function spreadCount({ ratio, matra }) {
  const before = getSession().plan.sequences;
  const all = (q) => (q.lock ? q : { ...q, blocks: q.blocks.map((b) => ({ ...b, steps: b.steps.map((s) => (s.breath && s.breath.ratio[1] > 0 ? { ...s, breath: { ...s.breath, ratio, matra } } : s)) })) });
  changePlan((p) => p.sequences.map(all).reduce(withSequence, p));
  return () => changePlan((p) => before.reduce(withSequence, p));
}
// Where a practice has become a world of its own, every sequence that holds it follows, and so does its time in the day.
export const holdsBefore = (plan) => plan.sequences.some((q) => practicesIn(q).some(isBefore));
export function renewParts(items) {
  const all = (p) => p.sequences.map((q) => ({ ...q, blocks: q.blocks.map((b) => ({ ...b, steps: b.steps.map((s) => renewed(s, items)) })) })).filter((q, i) => practicesIn(q).some((s, n) => s !== practicesIn(p.sequences[i])[n]));
  if (all(getSession().plan).length) changePlan((p) => all(p).reduce(withSequence, p));
}
export const followsOnly = () => followOf(getSession().plan) === 'sadhana';
// Every change to what is followed when it is only the sadhana, with Undo.
export function changeOnly(fn, text) {
  const { only } = getSession().plan;
  changePlan(fn);
  if (text) toast(text, () => changePlan((p) => ({ ...p, only })));
}
// Is the day open to changes? A locked plan says so instead.
export function dayOpen() {
  if (followsOnly()) return true;
  const now = usingOf(getSession().plan);
  if (now.lock) toast(`${now.name} is locked. Unlock it in Customise to change it.`);
  return !now.lock;
}
// Every change to the day comes through here: a locked plan refuses it, and Undo brings back the whole moment before it.
export function changeDayPlan(fn, text, evenLocked) {
  const { yog, starts, sleep, plans, using } = getSession().plan;
  changePlan(evenLocked ? fn : (p) => (usingOf(p).lock && usingOf(fn(p)).id === usingOf(p).id ? p : fn(p)));
  if (text) toast(text, () => changePlan((p) => ({ ...p, yog, starts, sleep, plans, using })));
}
// A place for a practice: in the sadhana when only that is followed, else in the day.
export const addToDay = (entry) => changePlan((p) => (followOf(p) === 'sadhana' ? addOnly(p, { id: newId(), ...entry }) : { ...p, yog: [...p.yog, { id: newId(), ...entry }] }));

// The day as it stands now, with today's delays in it. A practice that has no parts yet waits outside the day.
export function dayNow(plan, day, min) {
  const ready = followOf(plan, day) === 'sadhana' ? sitsOf(plan, day) : wholeOf(plan).filter((x) => !x.seq || plan.sequences.some((q) => q.id === x.seq && practicesIn(q).length));
  const base = basePlan([...ready, ...(day.extra || [])], plan.starts);
  const end = onDay(plan.starts[0], plan.starts) + DAY;
  // Marked in Track without being begun here: it happened in its own time, so nothing moves it.
  const changes = { ...day.live };
  for (const x of base) if (day.yog?.[x.id] != null && changes[x.id]?.f == null) changes[x.id] = { s: x.start, ...changes[x.id], f: x.end };
  return { base, end, live: livePlan(base, changes, end, min) };
}
