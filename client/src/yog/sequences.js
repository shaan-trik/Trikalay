// A person's own practices. In the saved plan they are `sequences`, each with blocks that hold its parts.
import { BLOCKS, EMPTY, bedOf, blockOf, breathsIn, guideOf, long, minutesOf, practicesIn, setWords, setsIn, setsOf } from '../../../shared/breath.js';
import { NAAMS } from '../../../shared/ready.js';
import { DAY, basePlan, livePlan, onDay } from '../../../shared/day.js';
import { addOnly, followOf, onlyNow, wholeOf } from '../../../shared/only.js';
import { dropPractices, usingOf } from '../../../shared/plans.js';
import { toast } from '../ui/bits.jsx';
import { newId } from '../lib/marks.js';
import { changePlan, getSession } from '../lib/session.js';

export const BEDS = [
  { id: 'ocean', name: 'Ocean', of: 'Places' },
  { id: 'river', name: 'River', of: 'Places' },
  { id: 'rain', name: 'Rain', of: 'Places' },
  { id: 'storm', name: 'Far storm', of: 'Places' },
  { id: 'forest', name: 'Forest dawn', of: 'Places' },
  { id: 'night', name: 'Village night', of: 'Places' },
  { id: 'fire', name: 'Sacred fire', of: 'Places' },
  { id: 'gusts', name: 'Mountain wind', of: 'Places' },
  { id: 'cave', name: 'Cave', of: 'Places' },
  { id: 'unstruck', name: 'Unstruck sound', of: 'Deep sounds' },
  { id: 'heart', name: 'Heart', of: 'Deep sounds' },
  { id: 'choir', name: 'Deep choir', of: 'Deep sounds' },
  { id: 'great', name: 'Great bowls', of: 'Deep sounds' },
  { id: 'strings', name: 'Long strings', of: 'Deep sounds' },
  { id: 'bees', name: 'Bees', of: 'Deep sounds' },
  { id: 'drone', name: 'Soft drone', of: 'Deep sounds' },
  { id: 'water', name: 'Still water', of: 'Music' },
  { id: 'flute', name: 'Evening flute', of: 'Music' },
  { id: 'santoor', name: 'Soft santoor', of: 'Music' },
  { id: 'keys', name: 'Slow keys', of: 'Music' },
  { id: 'bowls', name: 'Singing bowls', of: 'Music' },
  { id: 'om', name: 'Om', of: 'Music' },
  { id: 'hum', name: 'Deep hum', of: 'Deep sounds' },
  { id: 'wind', name: 'Soft wind', of: 'Places' },
  { id: 'tanpura', name: 'Tanpura', of: 'Music' },
  { id: 'own', name: 'My music' },
  { id: 'silence', name: 'Silence' },
];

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
export const stepOf = (x) => ({
  id: newId(), name: x.title, kind: x.kind, from: x.id,
  ...(x.fast ? { fast: { ...x.fast } } : x.breath ? { breath: { ...x.breath, matra: 1, sets: 1, rest: 30 } } : { sec: x.sec || 600 }),
  ...(x.hasAudio && { item: x.id }),
  ...(x.fig && { fig: x.fig }),
  ...(x.fig === 'sumiran' && { naam: NAAMS[0], ...(!x.hasAudio && { bed: 'unstruck' }) }),
});
export const seqLength = (seq, settle) => (practicesIn(seq).length ? minutesOf(seq, settle) : 1);
export const newSequence = (name, parts) => ({ id: newId(), name, blocks: parts.map(blockWith) });

// The person's own practice that holds only this one from the library.
export const madeFrom = (plan, item) => plan.sequences.find((q) => {
  const parts = practicesIn(q);
  return parts.length === 1 && parts[0].from === item;
});

// One line that says what the part is, in the person's own terms.
export function aboutPart(st) {
  const by = guideOf(st);
  const out = st.fig === 'sumiran' ? [st.naam] : [];
  if (by) out.push(by === 'voice' ? 'your recording' : 'guided');
  else if (st.fast) out.push(`${st.fast.rounds} × ${st.fast.reps} breaths`);
  else if (st.breath) {
    out.push(`${breathsIn(st.breath)} ${st.breath.ratio[1] > 0 ? 'kumbhaks' : 'breaths'}`);
    if (setsIn(st.breath).length > 1) out.push(setWords(st.breath));
  } else if (st.rounds) out.push(st.rounds.n === 1 ? '1 round' : `${st.rounds.n} rounds`);
  else if (setsOf(st) > 1) out.push(`${st.sets} sets of ${long(st.sec / st.sets)}`);
  const bed = bedOf(st);
  if (st.bed && !['drone', 'silence'].includes(bed)) out.push(bed === 'own' ? 'your music' : BEDS.find((b) => b.id === bed).name.toLowerCase());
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
  if (followOf(plan, day) === 'sadhana') return onlyNow(plan, day);
  const ready = wholeOf(plan).filter((x) => !x.seq || plan.sequences.some((q) => q.id === x.seq && practicesIn(q).length));
  const base = basePlan([...ready, ...(day.extra || [])], plan.starts);
  const end = onDay(plan.starts[0], plan.starts) + DAY;
  // Marked in Track without being begun here: it happened in its own time, so nothing moves it.
  const changes = { ...day.live };
  for (const x of base) if (day.yog?.[x.id] != null && changes[x.id]?.f == null) changes[x.id] = { s: x.start, ...changes[x.id], f: x.end };
  return { base, end, live: livePlan(base, changes, end, min) };
}
