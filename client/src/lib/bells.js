// The short sounds of a sitting, each worked out once and then only played. A phone has far less to do this way than
// when it builds every bell anew, and that is what keeps the sound clean.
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
// From silence to full in `up` seconds, then dying away until `len`.
function tones(RATE, parts, up, len) {
  const out = new Float32Array(Math.ceil((len + 0.02) * RATE));
  for (const [f, v, l] of parts) {
    const n = Math.round(l * RATE);
    const rise = Math.round(up * RATE);
    const fall = Math.exp(Math.log(0.0004) / (n - rise));
    const w = (2 * Math.PI * f) / RATE;
    let env = v;
    for (let i = 0; i < n; i++) {
      if (i > rise) env *= fall;
      const edge = i < rise ? i / rise : Math.min(1, (n - i) / (RATE * 0.01));
      out[i] += env * edge * Math.sin(w * i);
    }
  }
  return out;
}
export const bell = (freq, len) => keep(`bell ${freq} ${len}`, (rate) => tones(rate, [[freq, 1, len], [freq * 2.76, 0.42, len * 0.6], [freq * 5.4, 0.16, len * 0.3]], 0.01, len));
export const knock = (freq) => keep(`knock ${freq}`, (rate) => tones(rate, [[freq, 1, 0.16]], 0.012, 0.16));

// Air, for the breath. Its end runs over into its beginning, so the loop has no click in it.
export const airy = () => keep('air', (rate) => {
  const n = rate * 5;
  const join = Math.round(rate / 2);
  const raw = new Float32Array(n + join);
  let b = 0;
  for (let i = 0; i < raw.length; i++) {
    const white = Math.random() * 2 - 1;
    b = (b + 0.03 * white) / 1.03;
    raw[i] = b * 3 + white * 0.4;
  }
  const out = raw.slice(0, n);
  for (let i = 0; i < join; i++) out[i] = raw[i] * Math.sqrt(i / join) + raw[n + i] * Math.sqrt(1 - i / join);
  return out;
});
