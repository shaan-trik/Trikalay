// A counted breath as one finished recording, for any number of breaths and sets.
// Of each count there is one stretch of sixteen breaths. The first twelve open the sound step by step, and the last four can
// go round for ever. The rests and the ending are stretches of their own. They are joined where it is almost silent: just
// before a breath in. An mp3 of a steady rate is a row of frames of one size, so joining them is only putting bytes in a row.
export const FRAME = 480; // bytes: 160 kbit, 48 kHz
const SECOND = 1000 / 24; // frames
const CUT = 0.12; // seconds before the breath in
const LEAD = 0.6; // a rest and an ending begin this long before their own time
const BODY = 16;
const ROUND = 4;
export const RING = 13; // how long the ending is heard

const inBody = (n) => (n <= BODY ? n : BODY - ROUND + 1 + ((n - BODY - 1) % ROUND));
const at = (sec) => Math.round(sec * SECOND);

// `one`: seconds of one breath. `sets`: how many breaths each set has. Gives [{ of: 'body' | 'rest' | 'end', from, frames }].
export function joined({ one, sets, rest }) {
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
      put('body', n === 1 ? 0 : (inBody(n) - 1) * one - CUT, t + one - CUT);
      t += one;
    }
    if (i < sets.length - 1) {
      if (rest) put('rest', LEAD - CUT, t + rest - CUT);
      t += rest;
    }
  });
  put('end', LEAD - CUT, t + RING);
  return row;
}
export const framesOf = (row) => row.reduce((a, x) => a + x.frames, 0);

/* ---- which ones there are ---- */
// `body`: the counts. `rests`: seconds. What is not here is mixed on the phone (client/src/lib/ahead.js).
const TRACKS = {
  nadi: { counts: Array.from({ length: 17 }, (_, i) => i + 4), rests: [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 90, 120, 180, 240, 300] },
};
const MOST = 500; // breaths in one recording
// The recording of one practice, from its steps, such as nadi-4-30-6.6: the practice, its count, its rest and its sets.
export function trackOf(steps) {
  const own = steps.filter((s) => s.k !== 'settle');
  const s = own[0];
  const has = s?.k === 'in' && s.sound?.design === 0 && s.bed === 'made' && !s.voice && !s.music && TRACKS[s.sound.id];
  if (!has) return null;
  const sets = [0];
  let rest = 0;
  for (let i = 0; i < own.length; i++) {
    if (own[i].k === 'rest') {
      if (rest && rest !== own[i].sec) return null;
      rest = own[i].sec;
      sets.push(0);
      continue;
    }
    // Every breath is the count, four times it, twice it, and two seconds empty.
    const four = own.slice(i, i + 4);
    if (four.map((x) => x.k).join() !== 'in,hold,out,empty' || four.map((x) => x.sec).join() !== [s.sec, s.sec * 4, s.sec * 2, 2].join()) return null;
    if (s.sound.id === 'nadi' && four[0].side !== (sets.reduce((a, n) => a + n) % 2 ? 'right' : 'left')) return null;
    sets[sets.length - 1] += 1;
    i += 3;
  }
  const name = `${s.sound.id}-${s.sec}-${rest}-${sets.join('.')}`;
  return readTrack(name) ? name : null;
}
// What a name asks for: the stretches it is made of, as { file, from, frames }. Nothing for a name that is not one of ours.
export function readTrack(name) {
  const [, id, count, rest, row] = /^([a-z]+)-(\d+)-(\d+)-(\d+(?:\.\d+)*)$/.exec(name) || [];
  const sets = row?.split('.').map(Number);
  if (!Object.hasOwn(TRACKS, id || '') || !TRACKS[id].counts.includes(+count) || sets.includes(0) || sets.reduce((a, n) => a + n, 0) > MOST) return null;
  if (sets.length > 1 && !TRACKS[id].rests.includes(+rest)) return null;
  const file = { body: `${id}-${count}`, rest: `${id}rest-${rest}`, end: `${id}end-0` };
  return joined({ one: 7 * count + 2, sets, rest: +rest }).map((x) => ({ file: file[x.of], from: x.from, frames: x.frames }));
}
