import { minutesOf } from '../../../shared/breath.js';
import { DAY, basePlan, livePlan, onDay } from '../../../shared/day.js';
import { newId } from '../lib/marks.js';
import { changePlan } from '../lib/session.js';

// One practice from the library as a step the person can make their own.
export const stepOf = (x) => ({
  name: x.title, kind: x.kind, from: x.id,
  ...(x.breath ? { breath: { ...x.breath, matra: 1, sets: 1, rest: 30 } } : { sec: x.sec || 600 }),
  ...(x.hasAudio && { item: x.id }),
});
export const seqLength = (seq, settle) => (seq.steps.length ? minutesOf(seq, settle) : 1);
export const newSequence = (name, steps) => ({ id: newId(), name, steps });

export function saveSequence(seq) {
  changePlan((p) => {
    const has = p.sequences.some((s) => s.id === seq.id);
    const dur = seqLength(seq, p.settle);
    return {
      ...p,
      sequences: has ? p.sequences.map((s) => (s.id === seq.id ? seq : s)) : [...p.sequences, seq],
      yog: p.yog.map((x) => (x.seq === seq.id ? { ...x, name: seq.name, dur } : x)),
    };
  });
}
export const addToDay = (entry) => changePlan((p) => ({ ...p, yog: [...p.yog, { id: newId(), ...entry }] }));

// The day as it stands now, with today's delays in it.
export function dayNow(plan, day) {
  const base = basePlan(plan.yog, plan.starts);
  const end = onDay(plan.starts[0], plan.starts) + DAY;
  return { base, end, live: livePlan(base, day.live, end) };
}
