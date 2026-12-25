// Runs a sitting on one clock, the sound clock, so a bell and the breath it belongs to can never drift apart.
// Bells are given to the sound card ahead of time, and pausing freezes the clock itself.
const AHEAD = 10;

export function createSitting(steps, { cues, tick, tone, files = {}, onEnd }) {
  const starts = [];
  let total = 0;
  for (const s of steps) {
    starts.push(total);
    total += s.sec;
  }
  let ctx = null;
  let out = null;
  let drone = null;
  let zero = 0; // the clock's time at which the sitting's zero lies
  let next = 0; // the first step whose sounds are not yet given out
  let nodes = [];
  let timer = 0;
  let ended = false;
  let paused = true;
  let voice = null;
  let voiceStep = -1;

  function ring(at, freq, vol, len) {
    for (const [m, v, l] of [[1, 1, 1], [2.76, 0.42, 0.6], [5.4, 0.16, 0.3]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq * m;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(vol * v, at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len * l);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + len * l + 0.05);
      nodes.push(o);
      o.onended = () => (nodes = nodes.filter((x) => x !== o));
    }
  }
  function soundsOf(i) {
    const s = steps[i];
    const at = zero + starts[i];
    const first = i === 0 || steps[i - 1].step !== s.step;
    if (at < ctx.currentTime - 0.05) return;
    if (first) ring(at, 174.6, 0.3, 6);
    if (cues) {
      if (s.k === 'in') ring(at, 392, 0.2, 2.2);
      if (s.k === 'hold') ring(at, 523.25, 0.13, 1.8);
      if (s.k === 'out') ring(at, 293.66, 0.2, 2.6);
      if (s.k === 'rest') ring(at, 220, 0.18, 4);
      if (s.k === 'sit' && !first) ring(at, 220, 0.24, 5);
    }
    if (tick && ['in', 'hold', 'out'].includes(s.k)) for (let n = 1; n < s.sec; n++) ring(at + n, 880, 0.022, 0.12);
    if (i === steps.length - 1) [0, 3, 6].forEach((d) => ring(at + s.sec + d, 174.6, 0.32, 8));
  }
  const elapsed = () => (ctx ? Math.min(total, Math.max(0, ctx.currentTime - zero)) : 0);
  const indexAt = (t) => {
    let i = starts.findLastIndex((x) => x <= t + 1e-6);
    if (i < 0) i = 0;
    return i;
  };
  const isFree = (i) => steps[i].k === 'sit' && files[steps[i].item];

  function guide() {
    if (!voice) return;
    const t = elapsed();
    const i = indexAt(t);
    if (!isFree(i) || t >= total) {
      if (voiceStep >= 0) voice.pause();
      voiceStep = -1;
      return;
    }
    if (voiceStep !== i) {
      voiceStep = i;
      if (!voice.src.endsWith(files[steps[i].item])) voice.src = files[steps[i].item];
      voice.currentTime = t - starts[i];
    }
    if (voice.paused && !voice.ended && !paused) voice.play().catch(() => {});
  }
  function work() {
    if (!ctx || paused || ended) return;
    while (next < steps.length && zero + starts[next] < ctx.currentTime + AHEAD) soundsOf(next++);
    guide();
    if (ctx.currentTime - zero >= total) {
      ended = true;
      clearInterval(timer);
      if (drone) drone.gain.setTargetAtTime(0, ctx.currentTime, 1.5);
      onEnd();
    }
  }

  return {
    total,
    async begin() {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      out = ctx.createDynamicsCompressor();
      out.connect(ctx.destination);
      if (tone) {
        drone = ctx.createGain();
        drone.gain.value = 0;
        const soft = ctx.createBiquadFilter();
        soft.type = 'lowpass';
        soft.frequency.value = 420;
        drone.connect(soft).connect(ctx.destination);
        for (const [f, v] of [[87.31, 0.5], [87.62, 0.5], [130.81, 0.34], [174.61, 0.2], [174.95, 0.2]]) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.value = f;
          g.gain.value = v;
          o.connect(g).connect(drone);
          o.start();
        }
        drone.gain.setTargetAtTime(0.11, ctx.currentTime, 2.5);
      }
      const first = steps.find((s) => files[s.item]);
      if (first) {
        // A phone lets a sound file play later only if it was touched inside the tap.
        voice = new Audio(files[first.item]);
        voice.muted = true;
        voice.play().then(() => {
          if (voiceStep < 0) voice.pause();
          voice.muted = false;
        }, () => (voice.muted = false));
      }
      await ctx.resume();
      zero = ctx.currentTime + 0.15;
      paused = false;
      timer = setInterval(work, 250);
      work();
    },
    at: elapsed,
    now() {
      const t = elapsed();
      const i = indexAt(t);
      return { i, step: steps[i], into: t - starts[i], left: starts[i] + steps[i].sec - t, t };
    },
    async pause() {
      paused = true;
      voice?.pause();
      await ctx?.suspend();
    },
    async resume() {
      await ctx?.resume();
      paused = false;
      work();
    },
    // Straight to the next step of the sequence.
    skip() {
      const cur = steps[indexAt(elapsed())].step;
      const to = steps.findIndex((s) => s.step > cur);
      if (to < 0) return;
      nodes.forEach((o) => o.stop());
      nodes = [];
      zero = ctx.currentTime - starts[to] + 0.1;
      next = to;
      voiceStep = -1;
      work();
    },
    close() {
      clearInterval(timer);
      voice?.pause();
      // After a full sitting the last bells ring out before the sound is let go.
      if (ctx) setTimeout(() => ctx.close().catch(() => {}), ended ? 15000 : 0);
    },
  };
}
