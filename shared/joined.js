// A counted breath as one finished recording, for any number of breaths and sets.
// Of each count there is one stretch of sixteen breaths. The first twelve open the sound step by step, and the last four can
// go round for ever. The rests and the ending are stretches of their own. Of a fast breath a stretch is one round and the rest
// after it, or the last round and the ending. They are joined where it is almost silent: just before a breath begins. An mp3 of a steady rate is a row of frames of one size, so joining them is only putting bytes in a row.
export const FRAME = 480; // bytes: 160 kbit, 48 kHz
const SECOND = 1000 / 24; // frames
const CUT = 0.12; // seconds before the breath in
const LEAD = 0.6; // a rest and an ending begin this long before their own time
const BODY = 16;
const ROUND = 4;
export const RING = 13; // how long the ending is heard

// `last`: the very last breath is not like the others, and comes with the ending.
const inBody = (n) => (n <= BODY ? n : BODY - ROUND + 1 + ((n - BODY - 1) % ROUND));
const at = (sec) => Math.round(sec * SECOND);

// `one`: seconds of one breath. `sets`: how many breaths each set has. Gives [{ of: 'body' | 'rest' | 'end', from, frames }].
export function joined({ one, sets, rest, last }) {
  const total = sets.reduce((a, x) => a + x, 0);
  const row = [];
  let t = 0; // seconds of the practice
  let done = 0; // frames that lie in the row
  let n = 0;
  const put = (of, from, until) => {
    const frames = at(until) - done;
    const last = row.at(-1);
    if (last?.of === of && Math.abs(last.from + last.frames - at(from)) <= 1) last.frames += frames;
    else row.push({ of, from: at(from), frames });
    done += frames;
  };
  sets.forEach((many, i) => {
    for (let k = 0; k < many; k++) {
      n += 1;
      if (last && n === total) return;
      put('body', n === 1 ? 0 : (inBody(n) - 1) * one - CUT, t + one - CUT);
      t += one;
    }
    if (i < sets.length - 1) {
      if (rest) put('rest', LEAD - CUT, t + rest - CUT);
      t += rest;
    }
  });
  put('end', done ? LEAD - CUT : LEAD, t + (last ? one : 0) + RING);
  return row;
}
// The same for `rounds` of a fast breath, each `one` seconds long.
export function roundsOf({ one, rounds, rest }) {
  const row = [];
  let done = 0;
  for (let i = 0; i < rounds; i++) {
    const over = i === rounds - 1;
    const frames = at((i + 1) * one + i * rest + (over ? RING : rest - CUT)) - done;
    row.push({ of: over ? 'end' : 'round', from: at(i ? LEAD - CUT : LEAD), frames });
    done += frames;
  }
  return row;
}
export const framesOf = (row) => row.reduce((a, x) => a + x.frames, 0);

/* ---- which ones there are ---- */
// What is not here is mixed on the phone (client/src/lib/ahead.js).
const RESTS = [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 90, 120, 180, 240, 300];
const SHORT = [10, 15, 20, 30, 45, 60, 90, 120];
const COUNTS = Array.from({ length: 17 }, (_, i) => String(i + 4));
const EVEN = [3, 4, 5, 6, 7, 8, 9, 10, 12].map((n) => `${n}x${n}`).concat(['2x4', '3x6', '4x6', '4x8', '5x10', '6x12']);
const strokes = (pace, reps) => reps.map((n) => `${pace}x${n}`); // tenths of a second in and out, and how many in a round
export const TRACKS = {
  nadi: { keys: COUNTS, rests: RESTS, design: 0 },
  matrika: { keys: COUNTS, rests: RESTS, design: 1 },
  even: { keys: EVEN, rests: RESTS, design: 0 },
  kapalbhati: { keys: strokes('0x5', [10, 15, 20, 25, 30, 40, 50, 60, 100]), rests: SHORT, design: 1, fast: true },
  bhastrika: { keys: strokes('5x5', [5, 10, 15, 20, 25, 30, 40, 50, 60]), rests: SHORT, design: 0, fast: true },
  pranoday: { keys: strokes('20x30', [5, 10, 15, 20, 30]), rests: SHORT, design: 0, fast: true },
};
const MOST = 500; // breaths in one recording
const ROUNDS = 50;
// The parts of one breath, and how long each is.
const partsOf = (id, s) => {
  if (id === 'even') return [['in', s[0].sec], ['out', s[1]?.sec], ['empty', 2]];
  return [['in', s[0].sec], ['hold', s[0].sec * 4], ['out', s[0].sec * 2], ['empty', 2]];
};
// The recording of one practice, from its steps, such as nadi-4-30-6.6 or bhastrika-5x5x20-60-3: the practice, its count,
// its rest and its sets.
export function trackOf(steps) {
  const own = steps.filter((s) => s.k !== 'settle');
  const s = own[0];
  const id = s?.sound?.id;
  const has = Object.hasOwn(TRACKS, id || '') && TRACKS[id];
  if (!has || s.sound.design !== has.design || s.bed !== 'made' || s.voice || s.music || s.k !== (has.fast ? 'fast' : 'in')) return null;
  const parts = has.fast ? [['fast', s.sec]] : partsOf(id, own);
  const sets = [0];
  let rest = 0;
  for (let i = 0; i < own.length; i++) {
    if (own[i].k === 'rest') {
      if (rest && rest !== own[i].sec) return null;
      rest = own[i].sec;
      sets.push(0);
      continue;
    }
    if (parts.some(([k, sec], j) => own[i + j]?.k !== k || own[i + j].sec !== sec)) return null;
    if (id === 'nadi' && own[i].side !== (sets.reduce((a, n) => a + n) % 2 ? 'right' : 'left')) return null;
    sets[sets.length - 1] += 1;
    i += parts.length - 1;
  }
  if (has.fast && sets.some((n) => n !== 1)) return null; // rounds without a rest between them
  const key = has.fast ? [s.in * 10, s.out * 10, s.reps].map((n) => Math.round(n * 1000) / 1000).join('x') : id === 'even' ? `${s.sec}x${own[1].sec}` : s.sec;
  const name = `${id}-${key}-${rest}-${has.fast ? sets.length : sets.join('.')}`;
  return readTrack(name) ? name : null;
}
// What a name asks for: the stretches it is made of, as { file, from, frames }. Nothing for a name that is not one of ours.
export function readTrack(name) {
  const [, id, key, rest, row] = /^([a-z]+)-(\d+(?:x\d+)*)-(\d+)-(\d+(?:\.\d+)*)$/.exec(name) || [];
  const has = Object.hasOwn(TRACKS, id || '') && TRACKS[id];
  if (!has || !has.keys.includes(key)) return null;
  const sets = row.split('.').map(Number);
  const [a, b, reps] = key.split('x').map(Number);
  const some = has.fast ? sets[0] > 1 : sets.length > 1; // there are rests
  if (sets.includes(0) || (some && !has.rests.includes(+rest))) return null;
  const call = `${id}-${key.replaceAll('x', '-')}`;
  const give = (parts, file) => parts.map((x) => ({ file: file[x.of], from: x.from, frames: x.frames }));
  if (has.fast) {
    if (sets.length > 1 || sets[0] > ROUNDS) return null;
    return give(roundsOf({ one: ((a + b) * reps) / 10, rounds: sets[0], rest: +rest }), { round: `${call}-${+rest}`, end: `${call}-0` });
  }
  if (sets.reduce((x, n) => x + n, 0) > MOST) return null;
  const even = id === 'even';
  const file = { body: call, rest: `${id}rest-${+rest}`, end: even ? `evenend-${a}-${b}` : `${id}end-0` };
  return give(joined({ one: even ? a + b + 2 : 7 * a + 2, sets, rest: +rest, last: even }), file);
}
