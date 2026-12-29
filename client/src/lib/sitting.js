// Runs a sitting on one clock, the sound clock, so a bell and the breath it belongs to can never drift apart.
// Bells are given to the sound card ahead of time, and pausing freezes the clock itself.
import { isBed, readyBed, startBed } from './beds.js';
import { ahead as mixedAhead } from './ahead.js';
import { airy, bell, knock, readyBells } from './bells.js';
import { CLOSE, STROKE, bringCues, cueOf } from './cues.js';
import { guard } from './guard.js';
import { bringVoices, fetchVoices, haveVoices, keepOnly, theseVoices } from './sound/files.js';
import { isPiece, isPieceOf, levelOf, needsOf, needsOfPiece, pieceLevel, playPiece, score } from './sound/score.js';
import { voices } from './sound/voices.js';
import { calmBed, freeIn } from '../../../shared/breath.js';

const AHEAD = 4;
const AWAY = 75; // behind a locked screen the page may wake only once a minute, so more is given out
const FADE = 0.06; // a sound cut off at once clicks
const PATIENCE = 12000; // how long a sitting waits for a recording that is still coming in
const BED = 0.42;
const UNDER = 0.16; // behind a recording
const OVER = 0.2; // under the sounds of a practice that has other music
const WORLD = 0.85; // a dharana that is a world of its own peaks higher than the others
const PIECE = 0.7; // the same for one of our pieces
const TAIL = 14; // how long the end of a practice rings
const BRING_WORLD = 45000; // a world of its own is much larger, and it is nothing without its sound
const BRING = 8000; // how long a sitting waits for its sounds before it begins with plain ones. In a quiet time they can still arrive
const CALM = 0.5; // the sound of a quiet time
const CALM_LOOP = [0.5, 24.5]; // seconds in its file
const CALMS = ['arrive', 'settle', 'heart'];
const FRONT = 1.15; // bells and breath, over the background
const DRONE = 0.11;
const SIDE = { left: -0.75, right: 0.75 }; // where the breath is heard, with earphones
const BREATH = ['in', 'hold', 'out', 'empty'];
const LITTLE = (typeof navigator === 'undefined' ? 8 : navigator.deviceMemory || 4) <= 4;
const WHOLE = (LITTLE ? 8 : 15) * 60; // a practice up to this long is mixed ahead in one go. The longer ones are quiet, with little to mix

// `worlds`: for a step that is a world of its own (lib/journey.js), its sound.
// `tracks`: for a counted breath that is a finished recording, that recording.
// `breath` is what guides a counted breath: 'full' (its air, bells and the end of a hold), 'soft' (its air alone) or 'bells'.
export function createSitting(steps, { cues, breath = 'full', tick, tone = true, vol = 1, files = {}, worlds = [], tracks = [], onEnd }) {
  const starts = [];
  let total = 0;
  for (const s of steps) {
    starts.push(total);
    total += s.sec;
  }
  // One practice may be many steps. Its recording and its background run across all of them.
  const units = [];
  steps.forEach((s, i) => {
    const u = (units[s.step] ||= { from: null, to: 0, voice: files[s.voice], bed: s.auto && !tone ? 'silence' : s.bed || 'drone', music: files[s.music] });
    if (s.k !== 'settle' && u.from == null) u.from = starts[i];
    u.to = starts[i] + s.sec;
  });
  // A practice plays its own design (lib/sound), unless a recording guides it or the person wants only air or bells.
  // Then, and wherever the files did not arrive in time, plain sounds guide it.
  steps.forEach((s, i) => {
    const u = units[s.step];
    (u.steps ||= []).push(s);
    u.first ??= i;
  });
  for (const u of units) {
    const { id, design } = u.steps[0].sound;
    const kind = u.steps.some((s) => s.k === 'in') ? 'breath' : u.steps.some((s) => s.k === 'fast') ? 'fast' : null;
    u.world = worlds[u.steps[0].step] || null;
    const played = u.world || (breath === 'full' && tracks[u.steps[0].step]) || null;
    u.recording = played?.recording; // it plays as a voice does, and the clock follows it
    u.player = u.recording && played.player;
    if (u.recording) Object.assign(u, { voice: u.recording, bed: 'silence', world: null });
    u.designed = !u.voice && !u.steps[0].journey && (!kind || breath === 'full');
    if (u.bed === 'made' && !u.designed) u.bed = calmBed({ [kind]: true });
    u.itself = !kind && isPieceOf(u.bed, id); // the music is the practice, so it moves with its rounds
    u.how = { id, design, plain: u.bed !== 'made' && !u.itself, piece: u.itself ? u.bed : null };
    u.level = u.itself ? pieceLevel(u.bed) : kind ? levelOf(id, design) : 1;
    u.over = !!kind;
  }
  const needed = (u) => (u.needs ||= [...new Set([...(u.designed ? needsOf(u.steps, u.how) : []), ...(isPiece(u.bed) ? needsOfPiece(u.bed) : [])])]);
  const airOnly = breath === 'soft' && steps.some((s) => s.k === 'in' || s.k === 'fast');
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
  let nodes = new Set();
  let later = []; // sounds of this step that are still far off
  let gate = null; // closes softly before the clock stops
  let turn = 0;
  let stalled = 0;
  let late = 0; // what the ears hear after the clock, evened out
  let timer = 0;
  let ended = false;
  let paused = true;
  let voice = null;
  let voiceStep = -1;
  let piece = null; // the music that plays now, if it is one of our pieces
  let stocked = -1;
  let closed = false;
  let quiet = null; // the last quiet time, and whether its sound was here in time
  let live = false; // mixing ahead failed on this device, so it is mixed while it is heard

  // Sounds go to the sound card a few seconds before they are due, never a whole step at once.
  const ahead = () => ctx.currentTime + (document.hidden ? AWAY : AHEAD);
  function due(at, go) {
    if (at > ahead()) later.push([at, go]);
    else if (at > ctx.currentTime - 0.1) go();
  }
  function start(source, last, at, end, to = out) {
    last.connect(to);
    source.start(at);
    if (end) source.stop(end);
    nodes.add(source);
    source.onended = () => {
      nodes.delete(source);
      last.disconnect();
    };
  }
  function strike(at, buffer, vol) {
    due(at, () => {
      const o = ctx.createBufferSource();
      const g = ctx.createGain();
      o.buffer = buffer;
      g.gain.value = vol;
      o.connect(g);
      start(o, g, at);
    });
  }
  const ring = (at, freq, vol, len) => strike(at, bell(freq, len), vol);
  // One of our own short sounds. `plain` plays instead while its file is not here.
  function cue(at, name, vol, plain, { rate = 1, side = 0 } = {}) {
    const buffer = cueOf(name);
    if (!buffer) return plain?.();
    return due(at, () => {
      const o = ctx.createBufferSource();
      const g = ctx.createGain();
      o.buffer = buffer;
      o.playbackRate.value = rate;
      g.gain.value = vol;
      o.connect(g);
      if (!side) return start(o, g, at);
      const pan = ctx.createStereoPanner();
      pan.pan.value = side;
      g.connect(pan);
      return start(o, pan, at);
    });
  }
  // The last three seconds of a quiet time, each a little nearer.
  const hearts = (end) => {
    for (let n = 3; n; n--) cue(end - n, 'heart', 0.5 - n * 0.09, () => ring(end - n, 784, 0.035, 0.3));
  };
  // The quiet time before a practice is never silent: a soft tanpura says that all is well and that it is about to begin.
  // `at` is where the quiet time begins, and someone may come into the middle of it.
  function calm(at, sec, first) {
    if (first) cue(at, 'arrive', 0.3, () => ring(at, 174.6, 0.3, 6)); // later ones follow the strings of the practice before
    if (sec > 5) hearts(at + sec);
    const buffer = cueOf('settle');
    if (!buffer) return false;
    const from = Math.max(at, ctx.currentTime + 0.02);
    const end = at + sec;
    const o = ctx.createBufferSource();
    const g = ctx.createGain();
    Object.assign(o, { buffer, loop: true, loopStart: CALM_LOOP[0], loopEnd: CALM_LOOP[1] });
    g.gain.setValueAtTime(0, from);
    g.gain.linearRampToValueAtTime(CALM, Math.min(end - 0.1, from + 1.2));
    g.gain.setValueAtTime(CALM, Math.max(from + 1.2, end - 1));
    g.gain.linearRampToValueAtTime(0, end + 1.5); // it melts into the first breath
    o.connect(g).connect(out);
    o.start(from, CALM_LOOP[0]);
    o.stop(end + 1.6);
    nodes.add(o);
    o.onended = () => {
      nodes.delete(o);
      g.disconnect();
    };
    return true;
  }
  const tap = (at, freq, vol) => strike(at, knock(freq), vol);
  // The breath as air: rising as it comes in, falling as it goes out, for exactly as long as it lasts.
  function air(at, len, up, side, vol) {
    due(at, () => {
      const pan = ctx.createStereoPanner();
      pan.pan.value = SIDE[side] || 0;
      const end = at + len;
      const wind = ctx.createBufferSource();
      const band = ctx.createBiquadFilter();
      const g = ctx.createGain();
      wind.buffer = airy();
      wind.loop = true;
      band.type = 'bandpass';
      band.Q.value = 1.3;
      try {
        band.frequency.automationRate = 'k-rate'; // far lighter, and the ear cannot tell
      } catch {
        /* an older browser */
      }
      band.frequency.setValueAtTime(up ? 320 : 1250, at);
      band.frequency.exponentialRampToValueAtTime(up ? 1350 : 260, end);
      g.gain.setValueAtTime(0.0001, at);
      if (up) {
        g.gain.linearRampToValueAtTime(0.34 * vol, at + len * 0.3);
        g.gain.linearRampToValueAtTime(0.5 * vol, at + len * 0.88);
      } else {
        g.gain.linearRampToValueAtTime(0.5 * vol, at + Math.min(0.35, len * 0.3));
        g.gain.linearRampToValueAtTime(0.07 * vol, at + len * 0.9);
      }
      g.gain.linearRampToValueAtTime(0.0001, end);
      wind.connect(band).connect(g).connect(pan);
      const hum = ctx.createOscillator();
      const h = ctx.createGain();
      hum.frequency.setValueAtTime(up ? 130.81 : 196.22, at);
      hum.frequency.exponentialRampToValueAtTime(up ? 196.22 : 130.81, end);
      h.gain.setValueAtTime(0.0001, at);
      h.gain.linearRampToValueAtTime(0.055 * vol, at + len * 0.5);
      h.gain.linearRampToValueAtTime(0.0001, end);
      hum.connect(h);
      start(hum, h, at, end + 0.05, pan);
      start(wind, pan, at, end + 0.06);
    });
  }
  // Fast breath: the air is torn in and thrown out with all its force, and it presses on until its time is over.
  function gust(at, len, up, vol) {
    due(at, () => {
      const end = at + len;
      const hit = Math.min(0.045, len * 0.2);
      const wind = ctx.createBufferSource();
      const band = ctx.createBiquadFilter();
      const g = ctx.createGain();
      wind.buffer = airy();
      wind.loop = true;
      band.type = 'bandpass';
      band.Q.value = up ? 0.9 : 0.6;
      band.frequency.setValueAtTime(up ? 700 : 2100, at);
      band.frequency.exponentialRampToValueAtTime(up ? 2500 : 520, end);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime((up ? 0.55 : 0.95) * vol, at + hit);
      g.gain.linearRampToValueAtTime((up ? 0.7 : 0.38) * vol, at + len * 0.78);
      g.gain.linearRampToValueAtTime(0.0001, end);
      wind.connect(band);
      band.connect(g);
      start(wind, g, at, end + 0.02);
    });
  }
  function pump(s, at) {
    const free = freeIn(s);
    const push = s.in ? s.out : s.out * 0.55; // see strokeAt
    for (let n = 0; n < s.reps; n++) {
      const t = at + n * (s.in + s.out);
      const way = free ? 0 : s.in; // the breath out waits for this long
      if (breath === 'bells') {
        if (way) tap(t, 440, 0.12);
        tap(t + way, 294, 0.22);
        continue;
      }
      const vol = breath === 'soft' ? 0.6 : 1;
      if (way) gust(t, way, true, vol);
      gust(t + way, free ? push : s.out, false, vol);
      if (free) gust(t + push, s.in + s.out - push, true, vol * 0.22); // it comes in by itself
      if (breath === 'full') { // the stroke grows with the round
        const k = s.reps > 1 ? n / (s.reps - 1) : 1;
        const climbs = s.way === 'kapalbhati';
        const lands = s.way === 'naag' ? s.out - 0.04 : 0;
        cue(t + way + lands, STROKE[s.way] || 'turn', 0.32 + 0.34 * k, () => tap(t + way, 98, 0.5), climbs ? { rate: 2 ** (Math.floor(k * 4.99) / 5), side: 0.7 * Math.sin((n * Math.PI) / 4) } : {});
      }
    }
    const end = at + s.reps * (s.in + s.out);
    const close = s.way in CLOSE ? CLOSE[s.way] : 'stop';
    if (breath === 'full' && close) cue(end, close, 0.6);
    if (!airOnly && s.reps > 5) for (let n = 3; n; n--) ring(at + (s.reps - n) * (s.in + s.out), 784, 0.07, 0.3); // the last three
  }
  function breathe(s, at) {
    if (breath !== 'bells' && (s.k === 'in' || s.k === 'out')) air(at, s.sec, s.k === 'in', s.side, breath === 'soft' ? 0.55 : 1);
    if (breath === 'bells') {
      if (s.k === 'in') ring(at, 392, 0.2, 2.2);
      if (s.k === 'hold') ring(at, 523.25, 0.13, 1.8);
      if (s.k === 'out') ring(at, 293.66, 0.2, 2.6);
      if (s.k === 'empty') ring(at, 261.63, 0.12, 1.6);
    }
    if (breath !== 'full') return;
    // Two notes up, one held, two notes down, and one low for the hold after it. The last three seconds of a hold are counted.
    if (s.k === 'in') ring(at, 392, 0.12, 1.6);
    if (s.k === 'in') ring(at + 0.13, 523.25, 0.1, 1.6);
    if (s.k === 'hold') {
      // A long hold is climbed in four steps, so one always knows how much is left.
      if (s.sec >= 8) for (let n = 0; n < 4; n++) cue(at + (s.sec * n) / 4, `step${n + 1}`, 0.2, n ? null : () => ring(at, 523.25, 0.12, 2.4), { side: [-0.3, 0.3, -0.15, 0][n] });
      else ring(at, 523.25, 0.12, 2.4);
    }
    if (s.k === 'hold' && s.sec > 5) for (let n = 3; n; n--) ring(at + s.sec - n, 784, 0.035, 0.3);
    if (s.k === 'out') ring(at, 523.25, 0.1, 1.6);
    if (s.k === 'out') ring(at + 0.13, 349.23, 0.12, 2);
    if (s.k === 'out') cue(at, 'pour', 0.2);
    if (s.k === 'empty') ring(at, 261.63, 0.1, 1.6);
  }
  function soundsOf(i) {
    const s = steps[i];
    const at = zero + starts[i];
    const first = i === 0 || steps[i - 1].step !== s.step;
    if (at < ctx.currentTime - 0.05) return;
    const before = steps[i - 1];
    const begins = !before || before.step !== s.step || before.k === 'settle';
    if (first && s.k === 'settle') return; // it has a sound of its own
    if (begins) cue(at, 'begin', BREATH.includes(s.k) ? 0.3 : 0.46, () => ring(at, first ? 174.6 : 220, 0.24, 5));
    else if (s.k === 'round') ring(at, 523.25, 0.1, 1.6);
    breathe(s, at);
    // With closed eyes too, one hears that a quiet time is about to end.
    if (s.k === 'rest' && s.sec > 5 && !airOnly) hearts(at + s.sec);
    if (cues) {
      if (s.k === 'rest' && !(before?.k === 'fast' && breath === 'full')) ring(at, 220, 0.18, 4);
      if (s.k === 'fast') {
        if (!airOnly) ring(at, 392, 0.2, 2.2);
        pump(s, at);
      }
    }
    if (tick && BREATH.includes(s.k)) for (let n = 1; n < s.sec; n++) ring(at + n, 880, 0.022, 0.12);
    // Over: three strings climb home. After the whole sitting a low bowl follows them into the quiet.
    const last = i === steps.length - 1;
    if (last || steps[i + 1].step !== s.step) cue(at + s.sec, 'home', last ? 0.62 : 0.42, () => ring(at + s.sec, 174.6, 0.3, 6));
    if (last) cue(at + s.sec + 5, 'begin', 0.4, () => ring(at + s.sec + 5, 174.6, 0.32, 8));
  }
  // The design of one practice, from step `i` on. Someone who comes back into the middle of a step gets the rest of it.
  function openUnit(u, i, into = 0) {
    const gain = ctx.createGain();
    gain.gain.value = u.level;
    gain.connect(master);
    const own = u.steps.slice(i - u.first);
    if (into) own[0] = { ...own[0], sec: own[0].sec - into, ...(own[0].k === 'fast' && { reps: Math.max(1, Math.round((own[0].sec - into) / (own[0].in + own[0].out))) }) };
    const at = zero + starts[i] + into;
    const sec = own.reduce((a, s) => a + s.sec, 0);
    const buffers = theseVoices(needed(u));
    const sound = (c, to, t) => {
      const V = voices(c, to, buffers);
      return { until: score(V, own, t, u.how).until, stop: V.stop };
    };
    const mix = live || sec > WHOLE ? null : mixedAhead({ whole: true, warm: async () => null, play: (c, to, t) => sound(c, to, t) }, sec);
    const play = mix ? mix.play(ctx, gain, at, 0) : sound(ctx, gain, at);
    u.live = { gain, V: play, play, from: starts[i] + into };
  }
  // A world of its own plays its own score on this same clock, from the second it is joined at.
  function openWorld(u, into = 0, ready) {
    const gain = ctx.createGain();
    gain.gain.value = WORLD;
    gain.connect(master);
    const V = (live ? Object.getPrototypeOf(u.world) : u.world).play(ctx, gain, zero + u.from, into, ready);
    u.live = { gain, V, play: V };
  }
  // From second `from` of the sitting on. What is already running there is joined in its middle.
  function enter(from, ready) {
    next = starts.findIndex((x) => x >= from);
    if (next < 0) next = steps.length;
    const i = indexAt(from);
    const u = units[steps[i].step];
    if (u.world && from >= u.from) openWorld(u, from - u.from, ready);
    else if (from > starts[i] + 0.01 && u.designed && haveVoices(needed(u))) openUnit(u, i, from - starts[i]);
  }
  // On a skip it closes at once. After its own end only the last of its ringing is left to fade.
  function shutUnit(u, skipped) {
    if (!u.live) return;
    const { gain, V } = u.live;
    const fade = skipped ? FADE / 4 : 0.4;
    u.live = null;
    gain.gain.setTargetAtTime(0, ctx.currentTime, fade);
    V.stop(ctx.currentTime + fade * 7);
    setTimeout(() => gain.disconnect(), fade * 8000 + 200);
  }
  // The files of this practice and of the next one are here, and what is over is let go.
  function stock(at) {
    if (at === stocked) return;
    stocked = at;
    const want = units.slice(at, at + 2).flatMap(needed);
    keepOnly([...want, ...units.slice(0, at).filter((u) => u.live).flatMap(needed)]);
    bringVoices(want).catch(() => {});
  }
  function give(i) {
    const s = steps[i];
    const u = units[s.step];
    if (s.k === 'settle' && zero + starts[i] > ctx.currentTime - 0.5) quiet = { i, had: calm(zero + starts[i], s.sec, !i) };
    if (s.journey) {
      if (s.k === 'settle') return undefined;
      if (u.live === undefined && u.world) openWorld(u);
      return undefined;
    }
    if (u.recording) {
      if (tick && BREATH.includes(s.k)) for (let n = 1; n < s.sec; n++) ring(zero + starts[i] + n, 880, 0.022, 0.12);
      return undefined;
    }
    if (u.live === undefined) {
      if (u.designed && haveVoices(needed(u))) openUnit(u, i);
      else if (u.designed && s.k === 'settle') return undefined; // its voices still come in, and it opens as soon as they are here
      else u.live = null;
      u.plain = !u.live;
    } else if (u.plain && u.designed && !u.itself && ['in', 'fast'].includes(s.k) && haveVoices(needed(u))) {
      openUnit(u, i); // they came late, so it goes on with them from this breath
      u.plain = false;
    }
    if (u.plain) return soundsOf(i);
    if (tick && BREATH.includes(s.k)) for (let n = 1; n < s.sec; n++) ring(zero + starts[i] + n, 880, 0.022, 0.12);
    return undefined;
  }
  const elapsed = () => (ctx ? Math.min(total, Math.max(0, ctx.currentTime - zero)) : 0);
  // The sound clock moves on a buffer at a time, about eight times a second. The eye needs it even, so what is seen
  // runs on the page's own clock and is drawn gently towards the sound.
  let seen = 0;
  let wall = 0;
  let owed = 0; // of the steps the clock took to follow a recording, what the picture has still to take
  let owedAt = 0;
  function even() {
    const w = performance.now() / 1000;
    const passed = ctx.state === 'running' ? w - wall : 0;
    wall = w;
    const off = ctx.currentTime - (seen + passed);
    seen = Math.abs(off) > 0.35 ? ctx.currentTime : seen + passed + off * Math.min(1, passed * 2);
    return seen;
  }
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
      if (voiceStep >= 0 && ringOut(t, u)) return;
      if (voiceStep >= 0) voice.pause();
      voiceStep = -1;
      return;
    }
    if (voiceStep !== step) {
      voiceStep = step;
      voice.volume = vol;
      if (!voice.src.endsWith(u.voice)) voice.src = u.voice;
      voice.currentTime = t - u.from;
    }
    if (voice.paused && !voice.ended && !paused) voice.play().catch(() => {});
    follow(u);
  }
  // A recording may be longer than its practice: after the last word only its sound is left, and it fades slowly.
  // It rings to its end when nothing follows, and otherwise into the quiet before the next practice.
  function ringOut(t, next) {
    const was = units[voiceStep];
    if (!was.recording || voice.paused || voice.ended || voice.error || (next && t >= next.from)) return false;
    const room = next ? next.from - was.to : 0;
    if (next) voice.volume = vol * Math.min(1, Math.max(0, (next.from - t - 0.4) / Math.min(6, room * 0.7)));
    return true;
  }
  // What plays behind one practice: it fades in, and it fades out when the practice ends.
  function play(u) {
    const level = u.voice ? UNDER : u.over && !u.plain ? OVER : BED;
    if (isPiece(u.bed)) return u.itself && !u.plain ? () => {} : playMusic(u);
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
    if (!isBed(u.bed)) return () => {};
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
  function playMusic(u) {
    const g = ctx.createGain();
    g.gain.value = pieceLevel(u.bed) * (u.voice ? UNDER / BED : u.over ? PIECE : 1);
    g.connect(master);
    let V = null;
    let gone = false;
    let mine = null;
    const names = needsOfPiece(u.bed);
    bringVoices(names).then(() => {
      if (gone || closed) return;
      V = voices(ctx, g, theseVoices(names));
      mine = playPiece(V, u.bed, ctx.currentTime + 0.1, u.to - elapsed());
      piece = mine;
      work();
    }, () => {});
    return () => {
      gone = true;
      if (piece === mine) piece = null;
      g.gain.setTargetAtTime(0, ctx.currentTime, 1.2);
      V?.stop(ctx.currentTime + 7);
    };
  }
  // Where sounds go. A skip closes this one softly and opens another.
  function open() {
    const from = ctx.createGain();
    from.gain.value = FRONT;
    from.connect(master);
    return from;
  }
  // Soft on the way out, and only then does the clock stop.
  function still() {
    const mine = ++turn;
    gate.gain.cancelScheduledValues(ctx.currentTime);
    gate.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4);
    return new Promise((done) => setTimeout(() => done(mine === turn ? ctx.suspend() : null), FADE * 1000 + 20));
  }
  async function move() {
    turn += 1;
    await ctx.resume();
    gate.gain.cancelScheduledValues(ctx.currentTime);
    gate.gain.setTargetAtTime(1, ctx.currentTime, FADE / 3);
  }
  // What is mixed ahead (lib/ahead.js) may not be ready yet, after a jump or on a slow phone. Then all of it waits together.
  // A quiet time never waits. What comes after it has until then to get ready.
  function waitFor(play) {
    if (steps[indexAt(elapsed() + 0.6)].k === 'settle') return;
    if (stalled || !(play.ready < 0.4)) return;
    stalled = setTimeout(carryOn, PATIENCE);
    still();
    play.enough().then(carryOn, carryOn);
  }
  // Where a browser cannot mix ahead after all, the practice goes on from here the old way.
  function mixLive(u) {
    live = true;
    const t = elapsed();
    shutUnit(u, true);
    if (u.world) openWorld(u, Math.max(0, t - u.from));
    else openUnit(u, Math.max(indexAt(t), u.first), Math.max(0, t - Math.max(starts[indexAt(t)], starts[u.first])));
  }
  // The recording of a dharana is all there is to hear, so its place is the place of the sitting.
  // The sound card's clock moves a buffer at a time, so it is read evened out here too. A small step is not shown at
  // once: the picture takes it over the next second or so, or a moving picture would jump with every one.
  function follow(u) {
    if (!u?.recording || voice.paused || voice.seeking || voice.ended || stalled) return;
    const off = even() - zero - u.from - voice.currentTime;
    if (Math.abs(off) <= 0.06) return;
    if (Math.abs(off) > 1) {
      zero += off;
      owed = 0;
    } else {
      zero += off * 0.3;
      owed += off * 0.3;
    }
  }
  // A recording that is still coming in holds the whole sitting, so voice, bells and breath stay together.
  function wait() {
    if (paused || ended || stalled || voiceStep < 0 || elapsed() >= units[voiceStep].to) return;
    stalled = setTimeout(units[voiceStep].recording ? again : carryOn, PATIENCE);
    still();
  }
  // The internet went away in the middle of a dharana: it is asked for again until it is back, from the same moment.
  function again() {
    if (!stalled || paused || closed) return;
    clearTimeout(stalled);
    stalled = setTimeout(again, PATIENCE);
    if (voice.error || voice.networkState === 3) {
      const at = voice.currentTime || Math.max(0, elapsed() - units[voiceStep].from);
      voice.src = units[voiceStep].recording;
      voice.currentTime = at;
    }
    voice.play().catch(() => {});
  }
  function broke() {
    if (!units[voiceStep]?.recording) return carryOn();
    if (!stalled) wait();
    return undefined;
  }
  function carryOn() {
    if (!stalled) return;
    clearTimeout(stalled);
    stalled = 0;
    if (!paused) move();
  }
  // A call, or another app, may stop the sound card. It is started again as soon as that is allowed.
  function wake() {
    if (ctx && !paused && !ended && !stalled && ctx.state !== 'running' && ctx.state !== 'closed') move().catch(() => {});
    work();
  }
  // Everything that sounds closes softly, so that it can go on from another moment.
  function clear(keep) {
    carryOn();
    const old = out;
    const gone = ctx.createGain();
    old.disconnect();
    old.connect(gone).connect(master);
    gone.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4);
    nodes.forEach((o) => o.stop(ctx.currentTime + FADE * 1.5));
    nodes.clear();
    setTimeout(() => gone.disconnect(), 400);
    later = [];
    units.forEach((u) => u !== keep && shutUnit(u, true));
    out = open();
    if (voiceStep >= 0) voice.pause();
    voiceStep = -1;
  }
  function work() {
    if (!ctx || paused || ended) return;
    const until = ahead();
    while (next < steps.length && zero + starts[next] < until) give(next++);
    if (later.length) {
      const ready = later.filter(([at]) => at <= until);
      later = later.filter(([at]) => at > until);
      ready.forEach(([at, go]) => due(at, go));
    }
    guide();
    const n = indexAt(elapsed());
    if (steps[n].k === 'settle') { // what arrives in the middle of a quiet time is heard from there on
      const u = units[steps[n].step];
      const into = Math.max(0, elapsed() - starts[n]);
      if (quiet?.i === n && !quiet.had && cueOf('settle')) quiet.had = calm(zero + starts[n], steps[n].sec, false);
      if (!u.live && u.designed && !u.world && next > n && steps[n].sec - into > 1 && haveVoices(needed(u))) {
        openUnit(u, n, into);
        u.plain = false;
      }
    }
    for (const u of units) {
      if (!u.live) continue;
      u.live.play.until(until);
      if (u.live.play.mix?.failed) mixLive(u);
      waitFor(u.live.play);
      if (ctx.currentTime - zero > u.to + TAIL) shutUnit(u);
    }
    piece?.until(until);
    if (elapsed() < total) stock(steps[indexAt(elapsed())].step);
    if (ctx.currentTime - zero >= total) {
      ended = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
      guide();
      onEnd();
    }
  }

  return {
    total,
    // Made while the person still reads the card, so nothing has to be worked out in the middle of a breath.
    prepare() {
      // A dharana has every sound of its own. Only a quiet time before it needs a few of ours.
      if (steps.every((x) => x.journey)) {
        if (steps.some((x) => x.k === 'settle')) bringCues(CALMS);
        return;
      }
      bringCues(CALMS);
      readyBells([[784, 0.3], [174.6, 6], [174.6, 8], [220, 5], [392, 1.6], [523.25, 1.6], [523.25, 2.4], [349.23, 2], [261.63, 1.6]]);
      for (const u of units) if (!u.music && isBed(u.bed)) readyBed(u.bed);
      stock(0);
      // Its own voices come first. The short sounds only stand in for one that is late.
      Promise.race([bringVoices(needed(units[0])).catch(() => {}), new Promise((go) => setTimeout(go, BRING))]).then(() => bringCues());
    },
    // On a page that leads here: all of it is brought to the phone, and nothing is worked out yet.
    fetch() {
      if (!steps.every((x) => x.journey)) fetchVoices(needed(units[0]));
    },
    // `from`: seconds into the sitting, when someone comes back to one they had left.
    // Gives false if it was closed before it could begin.
    async begin(from = 0) {
      // Room to breathe for the sound card: this is not a game, so a steady sound matters more than an instant one.
      // The phone picks its own rate and as much room as it wants, and works out sound in larger pieces at a time. The way
      // that was here before (a fixed rate and a fixed 0.2 s) buzzed on a real phone, and this way did not (the /listen page).
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback', renderSizeHint: 512 });
      master = ctx.createGain();
      master.gain.value = vol;
      gate = ctx.createGain();
      // Deep swells are held back so a phone's speaker cannot rattle, and all of it stays just under full volume (lib/guard.js).
      const kept = guard(ctx);
      master.connect(gate).connect(kept.input);
      kept.output.connect(ctx.destination);
      out = open();
      if (tone) {
        drone = ctx.createGain();
        drone.gain.value = 0;
        const soft = ctx.createBiquadFilter();
        soft.type = 'lowpass';
        soft.frequency.value = 420;
        drone.connect(soft).connect(master);
        // One string for each note: two a hair apart beat against each other every few seconds, and on a phone that beat rattles.
        for (const [f, v] of [[87.31, 0.71], [130.81, 0.34], [174.61, 0.28]]) {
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
      const touch = (src, el = new Audio(src)) => {
        el.volume = vol;
        el.muted = true;
        el.play().then(() => {
          if (el === voice ? voiceStep < 0 : behind.step < 0) el.pause();
          el.muted = false;
        }, () => (el.muted = false));
        return el;
      };
      const said = units.find((u) => u.voice);
      if (said) {
        voice = touch(said.voice, said.player?.() || undefined);
        voice.preload = 'auto';
        voice.addEventListener('waiting', wait);
        for (const e of ['playing', 'ended']) voice.addEventListener(e, carryOn);
        voice.addEventListener('error', broke);
      }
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
      const step = steps[indexAt(from)].step;
      stock(step);
      const coming = bringVoices(needed(units[step])).catch(() => {});
      if (steps[indexAt(from)].k !== 'settle') await Promise.race([coming, new Promise((go) => setTimeout(go, BRING))]);
      else await Promise.race([bringCues(CALMS), new Promise((go) => setTimeout(go, 600))]);
      const w = units[step].world;
      const join = Math.max(0, from - units[step].from);
      const warm = w && w.warm(ctx, join);
      const ready = w && await Promise.race([warm, new Promise((_, no) => setTimeout(no, BRING_WORLD, new Error('late')))]).catch((err) => {
        warm.then((m) => m.close?.(), () => {});
        ctx.close().catch(() => {});
        ctx = null;
        throw Object.assign(err, { sound: true });
      });
      if (closed) {
        ready?.close?.();
        return false;
      }
      // A breath is never joined in its middle.
      if (from) {
        let i = indexAt(from);
        while (BREATH.includes(steps[i].k) && steps[i].k !== 'in') i -= 1;
        if (['in', 'fast'].includes(steps[i].k)) from = starts[i];
      }
      zero = ctx.currentTime + 0.15 - from;
      owed = 0;
      enter(from, ready);
      paused = false;
      ctx.onstatechange = wake;
      document.addEventListener('visibilitychange', wake);
      timer = setInterval(work, 250);
      work();
      return true;
    },
    at: elapsed,
    // After the end: the seconds its recording still rings.
    rest: () => (ended && voiceStep >= 0 && !voice.ended && !voice.error && voice.duration - voice.currentTime) || 0,
    // `held`: a moment to look at while the playhead is being moved. What sounds stays where it is.
    now(held) {
      // What is seen waits for what is heard, as wireless earphones play a little late.
      // A recording needs none of it: its player already tells the very second that is heard, and the clock follows that.
      const behindIt = units[voiceStep]?.recording ? 0 : Math.min(0.5, ctx?.outputLatency || 0);
      late += (behindIt - late) * 0.03;
      const w = performance.now() / 1000;
      owed -= owed * Math.min(1, (w - owedAt) * 1.2);
      owedAt = w;
      const t = held ?? Math.min(total, Math.max(0, even() - (zero - owed) - late));
      const i = indexAt(t);
      return { i, step: steps[i], into: t - starts[i], left: starts[i] + steps[i].sec - t, t, waiting: !!stalled };
    },
    async pause() {
      paused = true;
      voice?.pause();
      song?.pause();
      clearTimeout(stalled);
      stalled = 0;
      if (ctx) await still();
    },
    async resume() {
      await move();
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
      const u = units[steps[to].step];
      const at = ctx.currentTime - starts[to] + 0.1;
      // Out of the quiet time into its own practice: that is being mixed already, so it goes straight on in the same mix.
      const same = steps[i].k === 'settle' && u.live?.play.move && u;
      clear(same);
      zero = at;
      owed = 0;
      if (same) {
        next = to + 1;
        u.live.play.move(at + u.live.from, FADE);
      } else {
        u.live = undefined;
        next = to;
      }
      work();
    },
    // To any second of it, forward or back, also while it is paused or after its end. Only a preview does this.
    seek(to) {
      let from = Math.min(total - 0.5, Math.max(0, to));
      const s = steps[indexAt(from)];
      if (s.k === 'fast') { // a stroke is never joined in its middle
        const [at, len] = [starts[indexAt(from)], s.in + s.out];
        from = at + Math.min(s.reps - 1, Math.round((from - at) / len)) * len;
      }
      clear();
      units.forEach((u) => (u.live = undefined));
      behind.stop();
      behind = { step: -2, stop: () => {} };
      zero = ctx.currentTime - from + 0.1;
      owed = 0;
      enter(from);
      if (ended) {
        ended = false;
        document.addEventListener('visibilitychange', wake);
        timer = setInterval(work, 250);
      }
      work();
    },
    close() {
      closed = true;
      clearInterval(timer);
      keepOnly([]);
      voice?.pause();
      song?.pause();
      // After a full sitting the last bells ring out before the sound is let go.
      document.removeEventListener('visibilitychange', wake);
      clearTimeout(stalled);
      if (!ctx) return;
      ctx.onstatechange = null;
      if (!ended && !paused) gate.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4);
      paused = true;
      // What still mixes ahead must be told to end, or the phone keeps all of it for as long as the site is open.
      behind.stop();
      for (const u of units) u.live?.V.stop(ctx.currentTime + (ended ? 14.5 : FADE));
      setTimeout(() => ctx.close().catch(() => {}), ended ? 15000 : FADE * 1000 + 40);
    },
  };
}
