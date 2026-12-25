// Runs a sitting on one clock, the sound clock, so a bell and the breath it belongs to can never drift apart.
// Bells are given to the sound card ahead of time, and pausing freezes the clock itself.
import { startBed } from './beds.js';

const AHEAD = 10;
const BED = 0.42;
const UNDER = 0.16; // behind a recording
const DRONE = 0.11;

export function createSitting(steps, { cues, tick, tone, vol = 1, files = {}, onEnd }) {
  const starts = [];
  let total = 0;
  for (const s of steps) {
    starts.push(total);
    total += s.sec;
  }
  // One practice may be many steps. Its recording and its background run across all of them.
  const units = [];
  steps.forEach((s, i) => {
    const u = (units[s.step] ||= { from: null, to: 0, voice: files[s.voice], bed: s.bed || 'drone', music: files[s.music] });
    if (s.k !== 'settle' && u.from == null) u.from = starts[i];
    u.to = starts[i] + s.sec;
  });
  let ctx = null;
  let master = null;
  let out = null;
  let song = null; // the person's own music
  let songGain = null;
  let songTurn = 0;
  let behind = { step: -1, stop: () => {} };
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
  function tap(at, freq, vol) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + 0.18);
    nodes.push(o);
    o.onended = () => (nodes = nodes.filter((x) => x !== o));
  }
  function soundsOf(i) {
    const s = steps[i];
    const at = zero + starts[i];
    const first = i === 0 || steps[i - 1].step !== s.step;
    if (at < ctx.currentTime - 0.05) return;
    if (first) ring(at, 174.6, 0.3, 6);
    else if (s.k === 'sit' || (s.k === 'round' && s.n === 1)) ring(at, 220, 0.24, 5);
    else if (s.k === 'round') ring(at, 523.25, 0.1, 1.6);
    if (cues) {
      if (s.k === 'in') ring(at, 392, 0.2, 2.2);
      if (s.k === 'hold') ring(at, 523.25, 0.13, 1.8);
      if (s.k === 'out') ring(at, 293.66, 0.2, 2.6);
      if (s.k === 'rest') ring(at, 220, 0.18, 4);
      if (s.k === 'fast') {
        ring(at, 392, 0.2, 2.2);
        for (let n = 0; n < s.reps; n++) {
          const t = at + n * (s.in + s.out);
          if (s.in > 0) tap(t, 440, 0.05);
          tap(t + s.in, 294, 0.11);
        }
      }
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
  function guide() {
    const t = elapsed();
    const step = t >= total ? -1 : steps[indexAt(t)].step;
    const u = units[step];
    const on = u && t >= u.from;
    if (behind.step !== (on ? step : -1)) {
      behind.stop();
      behind = { step: on ? step : -1, stop: () => {} };
      if (drone) drone.gain.setTargetAtTime(u && u.bed !== 'drone' ? 0 : t >= total ? 0 : DRONE, ctx.currentTime, 1.2);
      if (on) behind.stop = play(u);
    }
    if (!voice) return;
    if (!on || !u.voice) {
      if (voiceStep >= 0) voice.pause();
      voiceStep = -1;
      return;
    }
    if (voiceStep !== step) {
      voiceStep = step;
      if (!voice.src.endsWith(u.voice)) voice.src = u.voice;
      voice.currentTime = t - u.from;
    }
    if (voice.paused && !voice.ended && !paused) voice.play().catch(() => {});
  }
  // What plays behind one practice: it fades in, and it fades out when the practice ends.
  function play(u) {
    const level = u.voice ? UNDER : BED;
    if (u.music && song) {
      if (!song.src.endsWith(u.music)) song.src = u.music;
      song.currentTime = 0;
      songGain.gain.cancelScheduledValues(ctx.currentTime);
      songGain.gain.setTargetAtTime(level * 1.6, ctx.currentTime, 0.9);
      if (!paused) song.play().catch(() => {});
      const turn = ++songTurn;
      return () => {
        songGain.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
        setTimeout(() => turn === songTurn && song.pause(), 1200);
      };
    }
    if (!['tanpura', 'hum', 'wind'].includes(u.bed)) return () => {};
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(master);
    const node = startBed(ctx, u.bed, g);
    g.gain.setTargetAtTime(level, ctx.currentTime, 0.9);
    return () => {
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.7);
      node.stop(ctx.currentTime + 4);
    };
  }
  function work() {
    if (!ctx || paused || ended) return;
    while (next < steps.length && zero + starts[next] < ctx.currentTime + AHEAD) soundsOf(next++);
    guide();
    if (ctx.currentTime - zero >= total) {
      ended = true;
      clearInterval(timer);
      guide();
      onEnd();
    }
  }

  return {
    total,
    // `from`: seconds into the sitting, when someone comes back to one they had left.
    async begin(from = 0) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = vol;
      master.connect(ctx.destination);
      out = ctx.createDynamicsCompressor();
      out.connect(master);
      if (tone) {
        drone = ctx.createGain();
        drone.gain.value = 0;
        const soft = ctx.createBiquadFilter();
        soft.type = 'lowpass';
        soft.frequency.value = 420;
        drone.connect(soft).connect(master);
        for (const [f, v] of [[87.31, 0.5], [87.62, 0.5], [130.81, 0.34], [174.61, 0.2], [174.95, 0.2]]) {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.value = f;
          g.gain.value = v;
          o.connect(g).connect(drone);
          o.start();
        }
      }
      // A phone lets a sound file play later only if it was touched inside the tap.
      const touch = (src) => {
        const el = new Audio(src);
        el.volume = vol;
        el.muted = true;
        el.play().then(() => {
          if (el === voice ? voiceStep < 0 : behind.step < 0) el.pause();
          el.muted = false;
        }, () => (el.muted = false));
        return el;
      };
      const said = units.find((u) => u.voice);
      if (said) voice = touch(said.voice);
      const sung = units.find((u) => u.music);
      if (sung) {
        song = touch(sung.music);
        song.volume = 1;
        song.loop = true;
        songGain = ctx.createGain();
        songGain.gain.value = 0;
        ctx.createMediaElementSource(song).connect(songGain).connect(master);
      }
      behind.step = -2;
      await ctx.resume();
      zero = ctx.currentTime + 0.15 - from;
      next = Math.max(0, starts.findIndex((x) => x >= from));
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
      song?.pause();
      await ctx?.suspend();
    },
    async resume() {
      await ctx?.resume();
      paused = false;
      if (units[behind.step]?.music) song.play().catch(() => {});
      work();
    },
    loud(v) {
      vol = v;
      if (voice) voice.volume = v;
      master?.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
    },
    // From the quiet before a practice into it, or from a practice to the next one.
    skip() {
      const i = indexAt(elapsed());
      const to = steps.findIndex((s, n) => (steps[i].k === 'settle' ? n > i : s.step > steps[i].step));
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
      song?.pause();
      // After a full sitting the last bells ring out before the sound is let go.
      if (ctx) setTimeout(() => ctx.close().catch(() => {}), ended ? 15000 : 0);
    },
  };
}
