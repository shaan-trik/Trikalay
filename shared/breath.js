// Turns a sequence into timed steps. Pure logic, used by the player, the maker and the tests.
import { fitJourney, guided, insideOf, worldSec } from './journeys.js';

export const KINDS = [
  { id: 'pranayam', name: 'Pranayam', about: 'Breath by count' },
  { id: 'dhyan', name: 'Dharana', about: 'One thing held within' },
  { id: 'yoga', name: 'Yoga', about: 'Asana and movement' },
  { id: 'ritual', name: 'Ritual', about: 'Offering and mantra' },
  { id: 'bhajan', name: 'Bhajan', about: 'Song and stotra' },
];
// The three grades of Gheranda Samhita 5.55, all in 1 : 4 : 2.
export const GRADES = [
  { id: 'adhama', name: 'Gentle', sa: 'Adhama', ratio: [12, 48, 24] },
  { id: 'madhyama', name: 'Middle', sa: 'Madhyama', ratio: [16, 64, 32] },
  { id: 'uttama', name: 'Full', sa: 'Uttama', ratio: [20, 80, 40] },
];
// Nadi Shodhan and Matra-baddha are always 1 : 4 : 2. A person only chooses the count of the breath in.
export const COUNTS = [4, 5, 6, 8, 10, 12];
export const LEAST = 4;
export const MOST = 24; // the highest count to choose. No one needs more
export const byCount = (n) => [n, n * 4, n * 2];
export const isByCount = ([a, b, c]) => b === a * 4 && c === a * 2;
export const EMPTY = 2; // after every breath out it is held out for this long. It is not counted in the ratio. A person's own breath may have another

export const ratioText = ([a, b, c]) => {
  const r = (n) => String(Math.round((n / a) * 10) / 10);
  return `1 : ${r(b)} : ${r(c)}`;
};

// The kinds of block in a sequence.
export const BLOCKS = [
  { id: 'pranayam', name: 'Pranayam', about: 'Calm or fast breathing, by count' },
  { id: 'dhyan', name: 'Dharana', about: 'Breath, light, a name or open space, held within' },
  { id: 'yoga', name: 'Yoga', about: 'Surya Namaskar and asanas, in rounds' },
  { id: 'ritual', name: 'Ritual', about: 'Mantra, offering, puja' },
  { id: 'bhajan', name: 'Bhakti', about: 'Stotra and song' },
  { id: 'timer', name: 'Timed task', about: 'Anything else you do in your sadhana' },
];
// Meditation and visualisation were two kinds once. Both are dharana, the practice; dhyan is the state it leads to.
export const kindId = (kind) => (kind === 'visual' ? 'dhyan' : kind);
export const blockOf = (kind) => BLOCKS.find((b) => b.id === kindId(kind)) || BLOCKS[1];
// The figure of its own that a part is seen with. What was made as a visualisation keeps the one it had.
export const figOf = (st) => st.fig || (st.kind === 'visual' ? 'within' : undefined);

// Calm breaths with a hold.
export const CALM = ['Nadi Shodhan', 'Matra-baddha'];
// Fast breaths: seconds in, seconds out. No breath in means it comes by itself.
export const FAST = [
  { name: 'Kapalbhati', way: 'kapalbhati', in: 0, out: 0.5 },
  { name: 'Bhastrika', way: 'bhastrika', in: 0.5, out: 0.5 },
  { name: 'Naag Swas', way: 'naag', in: 3, out: 3 },
  { name: 'Pranoday', way: 'pranoday', in: 2, out: 3 },
];
// How it is done, and so which figure is seen. A person may give it a name of their own, and older ones hold only a name.
export const wayOf = (st) => st.fast.way || FAST.find((f) => f.name === st.name)?.way || 'own';

// Only the breath out is work, and the breath in comes by itself: always in Pranoday, and wherever it has no time of its own.
export const freeIn = (s) => !s.in || s.way === 'pranoday';
// Where a round of fast breaths is, `into` seconds after it began: `n` breaths are over, and this one is on its way in or
// out. A breath that comes in by itself takes its time from the breath out, so there is one timer for both.
export function strokeAt(s, into) {
  const len = s.in + s.out;
  const n = Math.min(s.reps - 1, Math.floor(into / len + 1e-9));
  const t = Math.min(len, Math.max(0, into - n * len));
  if (!s.in) {
    const out = s.out * 0.55;
    return { n, left: len - t, ...(t < out ? { k: 'out', f: t / out } : { k: 'in', f: (t - out) / (len - out) }) };
  }
  if (s.way === 'pranoday') return t < s.out ? { n, k: 'out', f: t / s.out, left: s.out - t } : { n, k: 'in', f: (t - s.out) / s.in, left: len - t };
  return t < s.in ? { n, k: 'in', f: t / s.in, left: s.in - t } : { n, k: 'out', f: (t - s.in) / s.out, left: len - t };
}

// Older sequences were one flat list of practices. Each of those becomes a block of its own.
export function withBlocks(q) {
  if (q.blocks) return q;
  const { steps = [], ...rest } = q;
  return { ...rest, blocks: steps.map((s, i) => ({ id: `b${i}`, kind: blockOf(s.kind).id, steps: [{ id: `s${i}`, ...s }] })) };
}
export const practicesIn = (q) => withBlocks(q).blocks.flatMap((b) => b.steps);

// What a person hears: a recording that guides the practice, and something behind it.
export const ownWay = (st) => !!st.breath || !!st.fast || !!st.rounds; // timed by its own count, not by a clock
// `led`: a ready-made one whose recording guides it although it has a count of its own.
export const itemLeads = (st) => !!st.item && (!!st.led || !ownWay(st));
export const guideOf = (st) => (st.world || st.guide === 'bells' ? null : st.voice ? 'voice' : itemLeads(st) ? 'item' : null);
// Every practice has sounds of its own, three designs of each. Which practice it is, for the ear:
const HEARD = ['tide', 'jyoti', 'sky', 'sumiran', 'within'];
export function soundId(st) {
  if (st.fast) return wayOf(st);
  if (st.breath) {
    if (/matrika|matra.?baddha/i.test(st.name)) return 'matrika';
    if (st.breath.own) return 'custom';
    return st.breath.by || st.breath.alternate !== false ? 'nadi' : 'even';
  }
  const kind = kindId(st.kind);
  if (kind === 'dhyan') return HEARD.includes(figOf(st)) ? figOf(st) : 'light';
  return ['yoga', 'ritual', 'bhajan'].includes(kind) ? kind : 'timer';
}
// The one each practice begins with, as Shaan chose them by ear. Where nothing is said it is the first.
const BEST_DESIGN = { matrika: 1, custom: 2, kapalbhati: 1, naag: 1, bhajan: 1 };
const BEST_PIECE = { sumiran: 'bhajan.1' };
const isBreath = (st) => !!(st.breath || st.fast);
export const bestDesign = (st) => BEST_DESIGN[soundId(st)] || 0;
// A chosen design is kept as `practice.design`, so it does not follow a part that becomes another practice.
export const designOf = (st) => {
  const [id, n] = String(st.sound).split('.');
  return id === soundId(st) && n in [0, 1, 2] ? Number(n) : bestDesign(st);
};
// The music of a practice. A breath brings its own, which moves with it: 'made'. With a recording it has none, so there
// something still is offered. Every other practice is a piece, written `practice.design`.
export const calmBed = (st) => (st.fast ? 'om' : 'water');
export function bestBed(st) {
  if (isBreath(st)) return guideOf(st) ? calmBed(st) : 'made';
  const id = soundId(st);
  return BEST_PIECE[id] || `${id}.${bestDesign(st)}`;
}
// What the person chose by hand. Naam Sumiran once wrote its default down as if it had been chosen.
export const handBed = (st) => (st.bed !== 'unstruck' ? st.bed : soundId(st) === 'sumiran' ? undefined : 'sumiran.0');
export function bedOf(st) {
  const bed = handBed(st) || (guideOf(st) ? 'silence' : bestBed(st));
  return bed === 'made' && (!isBreath(st) || guideOf(st)) ? bestBed(st) : bed;
}

// The ways to split a number into equal parts, for sets.
export const partsOf = (n, most = n) => Array.from({ length: Math.max(1, Math.min(n, most)) }, (_, i) => i + 1).filter((d) => n % d === 0);
export const setsOf = (st) => (guideOf(st) ? 1 : Math.max(1, st.sets || 1));

// How many breaths each set of a calm pranayam has. When the nostrils take turns, a set begins with a breath in on the left
// and ends with a breath out on the left, so its breaths are always even. Ten in two sets are six and four, never five and five.
const inTurn = (b) => b.alternate !== false && !b.by;
export function setsIn(b) {
  const total = Math.round(b.rounds * (b.sets || 1));
  const pairs = inTurn(b) ? 2 : 1;
  const n = Math.ceil(total / pairs);
  const sets = Math.min(n, b.sets || 1);
  return Array.from({ length: sets }, (_, i) => pairs * (Math.floor(n / sets) + (i < n % sets ? 1 : 0)));
}
export const breathsIn = (b) => setsIn(b).reduce((a, n) => a + n, 0);
// The ways to split them: all that come out even, and two or three sets in any case.
export function splitsOf(b, most = 12) {
  const total = breathsIn(b);
  if (!inTurn(b)) return partsOf(total, most);
  const n = total / 2;
  return [...new Set([...partsOf(n, most), 2, 3])].filter((d) => d <= n).sort((x, y) => x - y);
}
export const setWords = (b) => {
  const sizes = setsIn(b);
  if (new Set(sizes).size === 1) return `${sizes.length} sets of ${sizes[0]}`;
  return `${sizes.length} sets, ${sizes.slice(0, -1).join(', ')} and ${sizes.at(-1)}`;
};

function practiceSteps(st, base) {
  const out = [];
  const rest = (sec) => sec > 0 && out.push({ ...base, k: 'rest', sec });
  if (st.world) out.push({ ...base, k: 'sit', sec: worldSec(st) });
  else if (guideOf(st) && !st.rounds) out.push({ ...base, k: 'sit', sec: Math.max(1, st.sec || st.voice?.sec || 600) });
  else if (st.fast) {
    const f = st.fast;
    for (let n = 1; n <= f.rounds; n++) {
      out.push({ ...base, k: 'fast', sec: Math.max(1, f.reps * (f.in + f.out)), n, of: f.rounds, in: f.in, out: f.out, reps: f.reps, way: wayOf(st) });
      if (n < f.rounds) rest(f.rest);
    }
  } else if (st.breath) {
    const { ratio, matra = 1, alternate = true, rest: gap = 30, empty = EMPTY, by } = st.breath;
    const total = breathsIn(st.breath);
    let over = 0;
    const ends = new Set(setsIn(st.breath).map((n) => (over += n))); // the breaths that close a set
    for (let n = 1; n <= total; n++) {
      // `by`: the same way with every breath, such as [right, left] for Surya Bhedi.
      const [side, other] = by || (alternate ? (n % 2 ? ['left', 'right'] : ['right', 'left']) : ['both', 'both']);
      const at = { ...base, n, of: total };
      out.push({ ...at, k: 'in', sec: ratio[0] * matra, side });
      if (ratio[1] > 0) out.push({ ...at, k: 'hold', sec: ratio[1] * matra });
      out.push({ ...at, k: 'out', sec: ratio[2] * matra, side: other });
      if (empty > 0) out.push({ ...at, k: 'empty', sec: empty });
      if (ends.has(n) && n < total) rest(gap);
    }
  } else if (st.rounds) {
    const r = st.rounds;
    for (let n = 1; n <= r.n; n++) {
      out.push({ ...base, k: 'round', sec: r.sec, n, of: r.n });
      if (n < r.n) rest(r.rest);
    }
  } else {
    const sets = setsOf(st);
    for (let n = 1; n <= sets; n++) {
      out.push({ ...base, k: 'sit', sec: Math.max(1, Math.round(st.sec) / sets), ...(sets > 1 && { n, of: sets }) });
      if (n < sets) rest(st.rest);
    }
  }
  return out;
}
export const practiceSec = (st) => seconds(practiceSteps(st, {}));

// `settle` is the person's own quiet time before each practice. A block can set its own:
// `ready` before the block, and `gap` between the practices inside it.
export function stepsOf(sequence, settle = 10) {
  const out = [];
  let step = 0;
  for (const b of withBlocks(sequence).blocks) {
    b.steps.forEach((st, i) => {
      const by = guideOf(st);
      const bed = insideOf(st) ? 'silence' : bedOf(st); // its own sound is all of it
      const base = {
        step: step++, name: st.name, kind: st.kind, bed, ...(!handBed(st) && { auto: true }), sound: { id: soundId(st), design: designOf(st) },
        voice: by === 'voice' ? (st.voice.item ? `lib:${st.voice.item}:${st.voice.id}` : `my:${st.voice.id}`) : by === 'item' ? `lib:${st.item}:${st.file || 'audio'}` : null,
        music: bed === 'own' && st.music ? (st.music.item ? `lib:${st.music.item}:${st.music.id}` : `my:${st.music.id}`) : null,
        ...(st.flower && { flower: st.flower, colour: st.colour }),
        ...(figOf(st) && { fig: figOf(st), naam: st.naam }),
        ...(st.journey && { journey: { id: st.journey, item: st.from, told: !!st.told, ...(st.naam && { naam: st.naam }) } }),
        ...(st.world && { journey: { id: st.world, item: st.from, told: guided(st), set: fitJourney(st).fast } }),
      };
      const quiet = (i ? b.gap : b.ready) ?? settle;
      if (quiet > 0) out.push({ ...base, k: 'settle', sec: quiet });
      out.push(...practiceSteps(st, base));
    });
  }
  return out;
}
export const seconds = (steps) => steps.reduce((a, s) => a + s.sec, 0);
export const blockSec = (b, settle) => seconds(stepsOf({ blocks: [b] }, settle));
// Whole minutes for the day plan. Under half a minute over does not cost another minute.
export const minutesOf = (sequence, settle) => Math.max(1, Math.ceil((seconds(stepsOf(sequence, settle)) - 30) / 60));

// "29 min", "1 min 35 s", "45 s"
export function long(sec) {
  const s = Math.round(sec);
  const [h, m, r] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60];
  return [h && `${h} h`, m && `${m} min`, (r || !s) && `${r} s`].filter(Boolean).slice(0, 2).join(' ');
}
