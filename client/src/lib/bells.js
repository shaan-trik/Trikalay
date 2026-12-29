// The short sounds of a sitting, each worked out once and then only played. A phone has far less to do this way than
// when it builds every bell anew, and that is what keeps the sound clean.
import { air, tones } from './made.js';
import { making } from './making.js';
import { soundRate } from './rate.js';

const made = new Map();
const keep = (key, make) => {
  if (!made.has(key)) {
    const rate = soundRate();
    const data = make(rate);
    const buffer = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate: rate });
    buffer.copyToChannel(data, 0);
    made.set(key, buffer);
  }
  return made.get(key);
};
const PARTS = (freq, len) => [[[freq, 1, len], [freq * 2.76, 0.42, len * 0.6], [freq * 5.4, 0.16, len * 0.3]], 0.01, len];
export const bell = (freq, len) => keep(`bell ${freq} ${len}`, (rate) => tones(rate, ...PARTS(freq, len)));
export const knock = (freq) => keep(`knock ${freq}`, (rate) => tones(rate, [[freq, 1, 0.16]], 0.012, 0.16));
// Air, for the breath. Its end runs over into its beginning, so the loop has no click in it.
export const airy = () => keep('air', air);
// Made beforehand and beside the page. One that is needed sooner is made on the spot.
export async function readyBells(list) {
  const rate = soundRate();
  const jobs = [['air', 'air', [rate]], ...list.map(([freq, len]) => [`bell ${freq} ${len}`, 'tones', [rate, ...PARTS(freq, len)]])];
  await Promise.all(jobs.filter(([key]) => !made.has(key)).map(async ([key, what, args]) => {
    const data = await making(what, ...args);
    if (!made.has(key)) keep(key, () => data);
  }));
}
