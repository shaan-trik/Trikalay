// A little of a sound, to choose it by ear: a very short sitting, heard exactly as it will be.
import { guideOf, stepsOf } from '../../../shared/breath.js';
import { createSitting } from './sitting.js';

let stop = null;
export function hush() {
  stop?.();
  stop = null;
}
// A few seconds of one of their own recordings.
export function listen(link) {
  hush();
  const el = new Audio(link);
  el.play().catch(() => {});
  const t = setTimeout(hush, 7000);
  stop = () => {
    clearTimeout(t);
    el.pause();
  };
}
const SHORT = 26;
// One breath, through both sides if they take turns, or one short round, or half a minute of a sitting.
function little(st) {
  const { voice, music, ...of } = st;
  if (st.bed === 'own') of.bed = 'silence'; // their own music they know
  of.guide = 'bells';
  if (st.fast) return { ...of, fast: { ...st.fast, reps: Math.max(3, Math.round(16 / (st.fast.in + st.fast.out))), rounds: 1 } };
  if (st.breath) {
    const [a, b, c] = st.breath.ratio;
    const turns = !st.breath.by && st.breath.alternate !== false;
    return { ...of, breath: { ...st.breath, matra: 1, sets: 1, rounds: turns ? 2 : 1, ratio: [Math.min(a, 5), Math.min(b, 6), Math.min(c, 7)], empty: Math.min(st.breath.empty ?? 2, 2) } };
  }
  return { ...of, rounds: undefined, sets: 1, sec: SHORT };
}
// `say` hears 'coming', then 'on', and nothing when it is over.
export async function taste(st, say) {
  hush();
  const steps = stepsOf({ blocks: [{ id: 'b', steps: [guideOf(st) ? { kind: 'timer', sec: SHORT, bed: st.bed } : little(st)] }] }, 0);
  let t = 0;
  const run = createSitting(steps, { cues: true, onEnd: () => (t = setTimeout(hush, 9000)) });
  const mine = () => {
    clearTimeout(t);
    run.close();
    say(null);
  };
  stop = mine;
  say('coming');
  try {
    if (await run.begin() && stop === mine) say('on');
  } catch {
    if (stop === mine) hush();
  }
}
