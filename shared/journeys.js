// Dharanas that are a world of their own: sound, figure and, if wished, a guiding voice are composed together, and all of it
// stretches to the time a person has. What is inside them is kept on the server (server/journeys.js). Here is only what
// planning a day needs: the fewest minutes, the fewest with the voice, the most, and the usual.
export const JOURNEYS = {
  poojan: { least: 6, told: 13, most: 40, usual: 13 },
  darshan: { least: 4, told: 7, most: 40, usual: 8 },
  udaya: { least: 10, told: 19, most: 60, usual: 21 },
  shuddhi: { least: 7, told: 16, most: 45, usual: 16 },
  nyas: { least: 6, told: 7, most: 45, usual: 15 },
  sumiran: { least: 10, told: 10, most: 60, usual: 20, step: 5 }, // with the one naam a person has chosen; its lengths go in fives
};
// Breaths that are a world of their own. A person keeps every number of theirs, and the sound follows it. With the voice each
// can be made less than what it guides, never more: `pace` is the seconds of its round, `stroke` the shortest way in or out.
// Then the seconds around the rounds, without the voice and with it. What is inside them is on the server too.
export const WORLDS = {
  naag: {
    guide: { reps: 30, rounds: 3, rest: 30, pace: 60, stroke: 0.7 },
    least: 0.5,
    sound: { open: 43, lead: [13.5, 13.5], rest: [[0, 1], [0, 1]], close: 36 },
    told: { open: 156.56, lead: [13.15, 16.14], rest: [[11.4, 1], [10.6, 2 / 3]], close: 38 },
  },
};
export const isWorld = (id) => Object.hasOwn(WORLDS, id);
export const insideOf = (st) => st.journey || st.world; // the name it has on the server, for either kind
const tenth = (n) => Math.floor(n * 10 + 1e-6) / 10;
// How far each number may go, as the others stand now.
export function limitsOf(st) {
  const { guide: g, least } = WORLDS[st.world];
  const f = st.fast;
  if (!guided(st)) return { reps: 500, rounds: 50, rest: 1800, least, in: 10, out: 10 };
  const each = g.pace / f.reps;
  return { reps: Math.min(g.reps, Math.floor(g.pace / (f.in + f.out) + 1e-6)), rounds: g.rounds, rest: g.rest, least: g.stroke, in: Math.min(10, tenth(each - f.out)), out: Math.min(10, tenth(each - f.in)) };
}
function fitWorld(st) {
  const { guide: g, least } = WORLDS[st.world];
  const f = { ...st.fast, in: Math.max(least, st.fast.in), out: Math.max(least, st.fast.out) };
  if (!guided(st)) return { ...st, fast: f };
  Object.assign(f, { in: Math.max(g.stroke, f.in), out: Math.max(g.stroke, f.out), rounds: Math.min(g.rounds, f.rounds), rest: Math.min(g.rest, f.rest) });
  f.reps = Math.max(1, Math.min(g.reps, f.reps, Math.floor(g.pace / (f.in + f.out) + 1e-6)));
  return { ...st, fast: f };
}
// All the seconds of one: how it opens, its rounds, the rests with a long breath after them, and how it closes.
export function worldSec(st) {
  const { reps, rounds, rest, in: a, out: b } = fitWorld(st).fast;
  const w = WORLDS[st.world][guided(st) ? 'told' : 'sound'];
  let sec = w.open + w.close + rounds * reps * (a + b);
  for (let r = 1; r < rounds; r++) {
    const [words, part] = w.rest[r % 2 ? 0 : 1];
    sec += words + rest * part + w.lead[r + 1 === rounds && rounds > 2 ? 1 : 0];
  }
  return sec;
}
export const isJourney = (id) => Object.hasOwn(JOURNEYS, id);
// Where there is a voice it guides, until someone chooses the sound alone. A part made before that choice existed, and too short
// for the words, keeps its length and its sound.
export const guided = (st) => st.told ?? (!!st.world || st.sec >= JOURNEYS[st.journey].told * 60);
export const leastOf = (st) => JOURNEYS[st.journey][guided(st) ? 'told' : 'least'];
// The lengths there are recordings of: every minute up to twenty, then every five, and the usual one.
// One that goes in steps of its own (`step`) has a recording at every step only.
export function nearest(id, min, least) {
  const { most, usual, step } = JOURNEYS[id];
  const m = Math.min(most, Math.max(least, Math.round(min)));
  if (step) return Math.min(most, Math.max(Math.ceil(least / step) * step, Math.round(m / step) * step));
  if (m <= 20 || m === usual) return m;
  const five = Math.min(most, Math.round(m / 5) * 5);
  return five < least ? five + 5 : five;
}
// Whole minutes, never less than its words need. For a breath: its numbers, as far as the voice goes.
export const fitJourney = (st) => (st.world ? fitWorld(st) : { ...st, sec: nearest(st.journey, (st.sec || 0) / 60, leastOf(st)) * 60 });
