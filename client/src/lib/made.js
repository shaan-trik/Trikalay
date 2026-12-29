// Sounds that are worked out in code. It takes a weak phone seconds, so it is done beside the page (lib/maker.js).
// From silence to full in `up` seconds, then dying away until `len`.
export function tones(RATE, parts, up, len) {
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
export function tanpura(n, RATE) {
  const out = new Float32Array(n);
  const beat = n / 8;
  // Pa, Sa, Sa, low Sa, twice in one loop. The falling overtones give the string its shimmer. Both Sa strings are tuned
  // exactly alike: a hair apart, they beat, and on a phone that beat rattles.
  [98, 130.81, 130.81, 65.41, 98, 130.81, 130.81, 65.41].forEach((f, k) => {
    const from = Math.round(k * beat);
    const len = Math.min(n, RATE * 9);
    for (let h = 1; h <= 18; h++) {
      const w = (2 * Math.PI * f * h * (1 + 0.00004 * h * h)) / RATE;
      const c = 2 * Math.cos(w);
      let a = 0;
      let b = Math.sin(w);
      let env = (0.16 / h ** 0.75) * (h % 5 === 0 ? 0.5 : 1);
      const fall = Math.exp(-(0.42 + h * 0.05) / RATE);
      const swell = RATE * (0.02 + h * 0.018);
      for (let i = 0; i < len; i++) {
        out[(from + i) % n] += b * env * Math.min(1, i / swell) * Math.min(1, (len - i) / (RATE * 0.5));
        env *= fall;
        [a, b] = [b, c * b - a];
      }
    }
  });
  return out;
}
export function hum(n, RATE) {
  const out = new Float32Array(n);
  const sec = n / RATE;
  // Every pitch fits a whole number of times into the loop, so the join cannot be heard.
  for (const [f, v] of [[65.4, 0.45], [98.1, 0.16], [130.8, 0.17], [196.2, 0.05]]) { // one of each: twins a hair apart beat
    const w = (2 * Math.PI * Math.round(f * sec)) / n;
    for (let i = 0; i < n; i++) out[i] += v * Math.sin(w * i);
  }
  for (let i = 0; i < n; i++) out[i] *= 0.82 + 0.18 * Math.sin((2 * Math.PI * 2 * i) / n);
  return out;
}
export function wind(n, RATE) {
  const join = RATE * 2;
  const raw = new Float32Array(n + join);
  let slow = 0;
  let soft = 0;
  let x = 0x5ab1e;
  for (let i = 0; i < raw.length; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) | 0;
    const open = 0.02 + 0.014 * Math.sin((2 * Math.PI * i * 3) / n) + 0.008 * Math.sin((2 * Math.PI * i * 5) / n);
    slow += open * (x / 2147483648 - slow);
    soft += 0.09 * (slow - soft);
    raw[i] = soft * (1.5 + 0.7 * Math.sin((2 * Math.PI * i * 2) / n + 1));
  }
  const out = raw.slice(0, n);
  for (let i = 0; i < join; i++) out[i] = raw[i] * Math.sqrt(i / join) + raw[n + i] * Math.sqrt(1 - i / join);
  return out;
}
export function air(rate) {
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
}
const BEDS = { tanpura, hum, wind };
export const bedOf = (kind, n, rate) => {
  const data = BEDS[kind](n, rate);
  const top = data.reduce((a, v) => Math.max(a, Math.abs(v)), 0.001);
  return data.map((v) => (v / top) * 0.8);
};
export const make = ({ what, args }) => ({ tones, air, bed: bedOf })[what](...args);
