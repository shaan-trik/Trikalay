// The sounds that can play behind a practice, made here in code so nothing has to be downloaded.
// Each is one loop whose end meets its beginning.
const RATE = 22050;
const made = new Map();

function tanpura(n) {
  const out = new Float32Array(n);
  const beat = n / 8;
  // Pa, Sa, Sa, low Sa, twice in one loop. The falling overtones give the string its shimmer.
  [98, 130.81, 131.1, 65.41, 98, 131.1, 130.81, 65.41].forEach((f, k) => {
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
function hum(n) {
  const out = new Float32Array(n);
  const sec = n / RATE;
  // Every pitch fits a whole number of times into the loop, so the join cannot be heard.
  for (const [f, v] of [[65.4, 0.34], [65.7, 0.3], [98.1, 0.16], [130.8, 0.14], [131.1, 0.1], [196.2, 0.05]]) {
    const w = (2 * Math.PI * Math.round(f * sec)) / n;
    for (let i = 0; i < n; i++) out[i] += v * Math.sin(w * i);
  }
  for (let i = 0; i < n; i++) out[i] *= 0.82 + 0.18 * Math.sin((2 * Math.PI * 2 * i) / n);
  return out;
}
function wind(n) {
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
const MAKE = { tanpura: [tanpura, 9.6], hum: [hum, 20], wind: [wind, 24] };

// Worked out once, however often it plays.
export function makeBed(kind) {
  if (!MAKE[kind]) return null;
  if (!made.has(kind)) {
    const [make, sec] = MAKE[kind];
    const data = make(Math.round(RATE * sec));
    const top = data.reduce((a, v) => Math.max(a, Math.abs(v)), 0.001);
    const buffer = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate: RATE });
    buffer.copyToChannel(data.map((v) => (v / top) * 0.8), 0);
    made.set(kind, buffer);
  }
  return made.get(kind);
}
export function startBed(ctx, kind, to) {
  const node = ctx.createBufferSource();
  node.buffer = makeBed(kind);
  node.loop = true;
  node.connect(to);
  node.start();
  return node;
}

/* ---- a few seconds of a sound, to choose it by ear ---- */
let sample = null;
export function hush() {
  sample?.();
  sample = null;
}
export function listen(kind, link) {
  hush();
  const len = 7;
  if (link) {
    const el = new Audio(link);
    el.play().catch(() => {});
    const t = setTimeout(hush, len * 1000);
    sample = () => {
      clearTimeout(t);
      el.pause();
    };
    return;
  }
  if (!MAKE[kind]) return;
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const gain = ctx.createGain();
  gain.connect(ctx.destination);
  startBed(ctx, kind, gain);
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.5, now + 0.5);
  gain.gain.setValueAtTime(0.5, now + len - 1.5);
  gain.gain.linearRampToValueAtTime(0, now + len);
  const t = setTimeout(hush, len * 1000);
  sample = () => {
    clearTimeout(t);
    ctx.close().catch(() => {});
  };
}
