// The ready-made practices. They live in Browse, and a person takes the ones they want into their own practices.
// From then on those can be chosen wherever a sequence is made. Without any, there is only "My own".
import { CALM, FAST, kindId, practicesIn } from './breath.js';

// Dharanas that have a figure of their own. The others use the figure of their kind.
export const FIGS = ['sumiran', 'tide', 'jyoti', 'sky', 'within'];
export const NAAMS = ['राम', 'शिव', 'राधा', 'कृष्ण', 'हरि', 'दुर्गा'];
export const NAAM_LONG = 14;
// One single name. It is never a mantra, so nothing after the first word is kept.
export const oneNaam = (text) => String(text || '').trim().split(/\s+/)[0].slice(0, NAAM_LONG);

// One practice from the library as a part of a person's own sequence. It is a whole copy, with the very recording it had:
// what an admin changes later does not reach it.
export const partOf = (x) => ({
  name: x.title, kind: x.kind, from: x.id,
  ...(x.fast ? { fast: { ...x.fast } } : x.breath ? { breath: { matra: 1, sets: 1, rest: 30, ...x.breath } } : x.rounds ? { rounds: { ...x.rounds } } : { sec: x.sec || 600, ...(x.sets > 1 && { sets: x.sets, rest: x.rest || 0 }) }),
  ...(x.hasAudio && { item: x.id, ...(x.file && { file: x.file }), ...(x.led && { led: true, sec: x.sec }) }),
  ...(x.music && { music: { ...x.music, item: x.id } }),
  ...(x.fig && { fig: x.fig }),
  ...(x.fig === 'sumiran' && { naam: x.naam || NAAMS[0] }),
  ...(x.journey && { journey: x.journey, told: !!x.voiced }),
  ...(x.flower && { flower: x.flower, colour: x.colour }),
  ...(x.sound && { sound: x.sound }),
  ...(x.bed && { bed: x.bed }),
});

// Is this part of a sequence the same practice as this one from the library?
const same = (st, x) => st.from === x.id || (kindId(st.kind) === kindId(x.kind) && st.name === x.title) || (!!x.fast && st.fast?.way === x.fast.way && x.fast.way !== 'own');
// What a person has: all they took from Browse, and all they already sit with, so nothing made before is lost.
export function takenOf(plan, items) {
  const parts = plan.sequences.flatMap(practicesIn);
  const used = items.filter((x) => parts.some((st) => same(st, x)));
  const ids = new Set([...(plan.taken || []), ...used.map((x) => x.id)]);
  return { all: items.filter((x) => ids.has(x.id)), used: new Set(used.map((x) => x.id)) };
}
export const take = (plan, id) => ({ ...plan, taken: [...new Set([...(plan.taken || []), id])] });
export const letGo = (plan, id) => ({ ...plan, taken: (plan.taken || []).filter((x) => x !== id) });

// The ready-made ways of breathing a part may be changed to: those the person has, and the one it already is.
export const calmWays = (have, now) => CALM.filter((n) => n === now || have.some((x) => x.title === n));
export const fastWays = (have, now) => FAST.filter((f) => f.way === now || have.some((x) => x.fast?.way === f.way));
// Which picture stands for it.
export const pictureOf = (x) => x.fig || x.fast?.way || (x.breath ? (x.breath.alternate ? 'turn' : 'both') : null);
