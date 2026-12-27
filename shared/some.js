// Sitting all of a practice, or only some of its parts, and what is left of it today. Pure logic, used by the player,
// Abhyas and the tests. Every sitting kept for a day names its place in the day (`id`) and the parts that were sat.
import { practicesIn, withBlocks } from './breath.js';

export const onlyParts = (sequence, ids) => {
  const q = withBlocks(sequence);
  return { ...q, blocks: q.blocks.map((b) => ({ ...b, steps: b.steps.filter((x) => ids.includes(x.id)) })).filter((b) => b.steps.length) };
};
export const partIds = (sequence) => practicesIn(sequence).map((x) => x.id);

// The parts not sat yet today. Empty when nothing was sat, because then the whole of it is ahead.
export function leftOf(sequence, id, day) {
  const sat = (day.sat || []).filter((x) => x.id === id && x.parts).flatMap((x) => x.parts);
  return sequence && sat.length ? partIds(sequence).filter((x) => !sat.includes(x)) : [];
}
// The parts that were sat to their end. `parts`: where each one ends in the sitting, `at`: how far it went.
export const satTo = (parts, ids, at, skipped = []) => ids.filter((x, i) => parts[i].to <= at + 2 && !skipped.includes(x));
