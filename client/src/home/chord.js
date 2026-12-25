// Three notes, one for each path. They enter one by one while the lights come together, and meet in a chord.
let ctx = null;
let notes = [];
let level = 0;
const NOTES = [130.81, 196, 329.63];

export const chord = {
  // Only a tap or a key may start sound, so this is called from one.
  wake() {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        notes = NOTES.map((f) => {
          const g = ctx.createGain();
          g.gain.value = 0;
          g.connect(ctx.destination);
          for (const [m, v] of [[1, 1], [2.003, 0.22], [0.5, 0.35]]) {
            const o = ctx.createOscillator();
            const og = ctx.createGain();
            o.frequency.value = f * m;
            og.gain.value = v;
            o.connect(og).connect(g);
            o.start();
          }
          return g;
        });
      }
      ctx.resume();
    } catch {
      ctx = null; // no sound here, the lights still meet
    }
  },
  to(m) {
    if (!ctx || Math.abs(m - level) < 0.002) return;
    level = m;
    notes.forEach((g, i) => g.gain.setTargetAtTime(Math.min(1, Math.max(0, m * 3 - i)) * 0.07, ctx.currentTime, m ? 0.12 : 0.9));
  },
  bell() {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const [m, v, len] of [[1, 0.16, 5], [2.76, 0.07, 3], [5.4, 0.03, 1.6]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 261.63 * m;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + len);
    }
  },
};
