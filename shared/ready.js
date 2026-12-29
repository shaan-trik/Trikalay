// The ready-made practices. They live in Browse, and a person takes the ones they want into their own practices.
// From then on those can be chosen wherever a sequence is made. Without any, there is only "My own".
import { CALM, FAST, guideOf, kindId, practicesIn, wayOf } from './breath.js';
import { JOURNEYS, fitJourney, isWorld } from './journeys.js';

// Dharanas that have a figure of their own. The others use the figure of their kind.
export const FIGS = ['sumiran', 'tide', 'jyoti', 'sky', 'within'];
export const NAAMS = ['शिव', 'भैरव', 'काली', 'उमा', 'राधा', 'राम'];
export const NAAM_LONG = 14;
// One single name. It is never a mantra, so nothing after the first word is kept.
export const oneNaam = (text) => String(text || '').trim().split(/\s+/)[0].slice(0, NAAM_LONG);

// Naam Sumiran, as a world of its own or drawn as it was before.
export const hasNaam = (x) => x.journey === 'sumiran' || x.fig === 'sumiran';

// One practice from the library as a part of a person's own sequence. It is a whole copy, with the very recording it had:
// what an admin changes later does not reach it.
export const partOf = (x) => ({
  name: x.title, kind: x.kind, from: x.id,
  ...(x.fast ? { fast: { ...x.fast } } : x.breath ? { breath: { matra: 1, sets: 1, rest: 30, ...x.breath } } : x.rounds ? { rounds: { ...x.rounds } } : { sec: x.sec || 600, ...(x.sets > 1 && { sets: x.sets, rest: x.rest || 0 }) }),
  ...(x.hasAudio && { item: x.id, ...(x.file && { file: x.file }), ...(x.led && { led: true, sec: x.sec }) }),
  ...(x.music && { music: { ...x.music, item: x.id } }),
  ...(x.fig && { fig: x.fig }),
  ...(hasNaam(x) && { naam: x.naam || NAAMS[0] }),
  ...(x.journey && { journey: x.journey, told: !!x.voiced }),
  ...(x.world && { world: x.world, told: !!x.voiced }),
  ...(x.flower && { flower: x.flower, colour: x.colour }),
  ...(x.sound && { sound: x.sound }),
  ...(x.bed && { bed: x.bed }),
});

// Is this part of a sequence the same practice as this one from the library?
const same = (st, x) => st.from === x.id || (kindId(st.kind) === kindId(x.kind) && st.name === x.title) || (!!x.fast && st.fast?.way === x.fast.way && x.fast.way !== 'own');
// The length a part had when it came from the library, before anyone changed it: what to write into it to have that again.
// Nothing for what a person made themselves, for a breath they made their own, and where their own recording sets the time.
export function asItCame(st, items) {
  const x = items.find((y) => y.id === st.from) || (!st.from && items.find((y) => same(st, y)));
  if (st.journey) return { sec: fitJourney({ ...st, sec: x?.sec || JOURNEYS[st.journey].usual * 60 }).sec };
  if (!x || guideOf(st) === 'voice') return null;
  const was = partOf(x);
  if (guideOf(st)) return was.sec ? { sec: was.sec } : null;
  if (st.fast) return was.fast && wayOf(st) === wayOf(was) ? { fast: (st.world ? fitJourney({ ...st, fast: { ...st.fast, ...was.fast } }) : { fast: { ...st.fast, ...was.fast } }).fast } : null;
  if (st.breath) {
    if (!was.breath || !st.breath.own !== !was.breath.own || st.name === 'My breath') return null;
    const { ratio, matra, rounds, sets, rest } = was.breath;
    return { breath: { ...st.breath, ratio, matra, rounds, sets, rest, ...(was.breath.empty != null && { empty: was.breath.empty }) } };
  }
  if (st.rounds) return was.rounds ? { rounds: was.rounds } : null;
  return was.sec ? { sec: was.sec, sets: was.sets || 1, rest: was.rest } : null;
}
const PLAIN = { sets: 1, matra: 1 };
const alike = (a, b) => (a && b && typeof a === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => alike(a[k] ?? PLAIN[k], b[k] ?? PLAIN[k])) : a === b);
export const isAsItCame = (st, came) => Object.keys(came).every((k) => (k === 'rest' && (came.sets || 1) === 1) || alike(st[k] ?? PLAIN[k], came[k] ?? PLAIN[k]));

// What became a world of its own in Browse replaces the one it was before, wherever a person has it and may open it.
// Whoever had left the old numbers as they came gets the new ones, and numbers of their own stay. More than the voice guides
// goes on with the sound alone. Only a part led by their own recording is left as it is.
const CAME_AS = { naag: { in: 3, out: 3, reps: 10, rounds: 3, rest: 30 } };
const breathBefore = (st) => !!st.fast && !st.world && isWorld(wayOf(st)) && guideOf(st) !== 'voice';
// Naam Sumiran, unless a recording guides it or its length is one the new one does not have.
const naamBefore = (st) => st.fig === 'sumiran' && !st.journey && !guideOf(st) && st.sec >= JOURNEYS.sumiran.least * 60 && st.sec <= JOURNEYS.sumiran.most * 60;
// Matra-baddha, the breath bound by count, was once written with the word for the letters.
const wronglyNamed = (st) => !!st.breath && st.name === 'Matrika-baddha';
export const isBefore = (st) => breathBefore(st) || naamBefore(st) || wronglyNamed(st);
export function renewed(old, items) {
  const st = wronglyNamed(old) ? { ...old, name: 'Matra-baddha' } : old;
  const naam = naamBefore(st) && items.find((y) => y.journey === 'sumiran');
  if (naam) return renewedNaam(st, naam);
  const x = breathBefore(st) && items.find((y) => y.world === wayOf(st));
  if (!x) return st;
  const was = CAME_AS[x.world];
  const fast = { ...(Object.keys(was).every((k) => st.fast[k] === was[k]) ? x.fast : st.fast), way: x.world };
  const next = { ...st, from: x.id, world: x.world, told: !!x.voiced, fast };
  const fit = fitJourney(next);
  return Object.keys(fast).every((k) => fit.fast[k] === fast[k]) ? next : fitJourney({ ...next, told: false });
}

// The naam, its name and its length stay as they were. Only what is seen and heard is new.
function renewedNaam({ fig: _f, sound: _s, bed: _b, music: _m, sets: _n, rest: _r, guide: _g, ...st }, x) {
  return fitJourney({ ...st, from: x.id, journey: 'sumiran', naam: st.naam || NAAMS[0], told: !!x.voiced });
}

// What a person has: all they took from Browse, and all they already sit with, so nothing made before is lost.
export function takenOf(plan, items) {
  const parts = plan.sequences.flatMap(practicesIn);
  const used = items.filter((x) => parts.some((st) => same(st, x)));
  const ids = new Set([...(plan.taken || []), ...used.map((x) => x.id)]);
  return { all: items.filter((x) => ids.has(x.id)), used: new Set(used.map((x) => x.id)) };
}
export const take = (plan, id) => ({ ...plan, taken: [...new Set([...(plan.taken || []), id])] });
export const letGo = (plan, id) => ({ ...plan, taken: (plan.taken || []).filter((x) => x !== id) });

// The order in which Browse brings the practices to the front, by name. An admin who renames one takes it out of this order.
export const PATH = ['Naam Sumiran', 'Guru Poojan', 'Shakti Darshan', 'Udaya Dhyan', 'Bhootshuddhi', 'Matrika Nyas', 'Naag Swas', 'Matra-baddha', 'Nadi Shodhan'];
// The one at the front: the first that this person does not have yet. Then whatever else they do not have, and once they have all, the first again.
export function leadOf(plan, items) {
  const place = (x) => (PATH.indexOf(x.title.trim()) + 1 || PATH.length + 1);
  const line = items.toSorted((a, b) => place(a) - place(b) || a.at - b.at);
  const have = new Set(takenOf(plan, items).all.map((x) => x.id));
  return line.find((x) => !have.has(x.id)) || line[0];
}

// The ready-made ways of breathing a part may be changed to: those the person has, and the one it already is.
export const calmWays = (have, now) => CALM.filter((n) => n === now || have.some((x) => x.title === n));
export const fastWays = (have, now) => FAST.filter((f) => f.way === now || have.some((x) => x.fast?.way === f.way));
// Which picture stands for it.
export const pictureOf = (x) => x.fig || x.fast?.way || (x.breath ? (x.breath.alternate ? 'turn' : x.breath.ratio?.[1] === 0 ? 'even' : 'both') : null);
