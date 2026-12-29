// A practice is many sounds at once, some of them in space with a deep hall around them. A phone cannot always mix all that at
// the very moment it is heard, and then the sound cracks and falls behind. So nothing is ever mixed while it is heard: it is
// done ahead of time, where the clock does not matter, and what plays is a finished recording. Every new practice goes this
// way too: a dharana comes with recordings (lib/journey.js), and all else, or a length without one, is mixed here.
import mixer from './mixer.js?url&no-inline';

const PIECE = 128 * 375; // about a second
const KEEP = 85; // seconds that are kept ready, so it goes on behind a locked screen as well
const FIRST = 5; // seconds that must be ready before it begins
const LEAD = 14; // a part begins this long before it is heard, so that all that still rings is in it
const CROSS = 4; // and one goes over into the next for so long
const LONG = 300; // seconds in one part. A phone has little memory
const STEP = 2;
const SHORT = 40; // the first part, which shows how fast this phone is. A slow one mixes a few short parts side by side
const LANES = 3;
const SLOW = 1.6; // seconds mixed in one second
const WEAK = 1.2; // from here on the hall is made smaller and the places simpler, as sound without a gap matters more
const KEY = 'trikalay.weak'; // known from the last time, so the next sitting begins right
const FOR = 3 * 24 * 3600 * 1000; // only for a few days: a phone that was busy once gets its full sound back
let weak = false;
try {
  weak = Date.now() - Number(localStorage.getItem(KEY)) < FOR; // an old mark, a plain 1, has run out
} catch {
  /* it is found out again */
}
function isWeak() {
  weak = true;
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* it is found out again */
  }
}
// The two heaviest things in a mix, made light.
function lighten(c) {
  c.createPanner = () => Object.defineProperty(new PannerNode(c), 'panningModel', { set() {} });
  const real = Object.getOwnPropertyDescriptor(ConvolverNode.prototype, 'buffer');
  let small = null;
  c.createConvolver = () => Object.defineProperty(new ConvolverNode(c), 'buffer', {
    get: () => small,
    set(hall) {
      small ||= shorter(hall);
      real.set.call(this, small);
    },
  });
}
const HALL = 2; // seconds
function shorter(b) {
  const n = Math.min(b.length, Math.round(HALL * b.sampleRate));
  const out = new AudioBuffer({ length: n, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate });
  for (let c = 0; c < b.numberOfChannels; c++) out.copyToChannel(b.getChannelData(c).slice(0, n).map((x, i) => x * Math.cos((Math.PI / 2) * (i / n))), c);
  return out;
}

const able = () => typeof OfflineAudioContext !== 'undefined' && 'suspend' in OfflineAudioContext.prototype && typeof AudioWorkletNode !== 'undefined' && 'audioWorklet' in BaseAudioContext.prototype;
const tick = () => new Promise((go) => setTimeout(go, 0));

// Mixes `world` from second `from` on. A `whole` one cannot be joined in its middle, so it is mixed in one go.
class Mix {
  constructor(world, rate, from, sec) {
    Object.assign(this, { world, rate, from, end: sec + LEAD, parts: [], heard: from, over: false, slow: false, waiting: new Set(), files: null, failed: null });
    this.took = 0; // time spent on mixing, and what came of it
    this.made = 0;
    this.add(from);
  }
  // Seconds of the world that are ready without a gap.
  get upTo() {
    let t = this.from;
    for (const p of this.parts) {
      if (p.join > t + 0.01) break;
      t = Math.max(t, Math.min(p.at, p.till ?? Infinity));
    }
    return t;
  }
  add(join) {
    const start = join === this.from ? join : join - LEAD;
    const p = { join, start, at: start, till: null, to: Math.min(this.end, join + (this.world.whole ? Infinity : this.slow || join === this.from ? SHORT : LONG)), pieces: [], done: false };
    this.parts.push(p);
    this.run(p).catch((err) => { if (!this.over) { this.failed = err; this.tell(); } });
  }
  more() {
    if (this.over || this.failed) return;
    if (this.took > 1) this.slow = this.speed < SLOW;
    if (this.took > 4 && !weak && this.speed < WEAK) isWeak();
    const last = this.parts.at(-1);
    const busy = this.parts.filter((p) => !p.done).length;
    if (last.to < this.end && busy < (this.slow ? LANES : 1) && last.to - LEAD < this.heard + KEEP) {
      last.till = last.to;
      this.add(last.to);
      this.more();
    }
  }
  async run(p) {
    const { rate } = this;
    const room = Math.ceil(((p.to + CROSS - p.start) * rate) / PIECE + 1) * PIECE;
    const c = new OfflineAudioContext(1, room, rate);
    if (weak) lighten(c);
    await c.audioWorklet.addModule(mixer);
    const take = new AudioWorkletNode(c, 'take', { numberOfOutputs: 1, outputChannelCount: [1], channelCount: 2, channelCountMode: 'explicit', processorOptions: { piece: PIECE } });
    take.connect(c.destination);
    take.port.onmessage = ({ data }) => {
      if (this.over) return;
      const at = p.at;
      p.at += PIECE / rate;
      if (p.at > p.join) p.pieces.push({ at, data });
      this.made += PIECE / rate;
      this.tell();
    };
    // The files of the first seconds are there. Later ones come in while it plays.
    const files = this.files || (await this.world.warm(c, p.start));
    if (this.over) return;
    const V = this.world.play(c, take, -p.start, p.start, files);
    let since = 0;
    const feed = async (t) => {
      V.until(t + STEP + 3);
      if (V.ready?.values) {
        this.files = V.ready;
        await Promise.race([Promise.allSettled([...V.ready.values()]), new Promise((go) => setTimeout(go, t > 16 || p.start !== this.from ? 20000 : 0))]);
      }
      await tick();
    };
    // Mixing cannot be broken off. What is left of it is silence, and that is done in a moment.
    const letGo = (t) => {
      V.stop(t);
      take.port.postMessage('end');
      take.disconnect();
      return c.resume();
    };
    const pause = (t) => {
      if (this.over || t * rate >= room - 128) return;
      c.suspend(t).then(async () => {
        if (since) this.took += (performance.now() - since) / 1000;
        since = 0;
        if (this.over) return letGo(t);
        this.more();
        pause(t + STEP);
        await feed(t);
        while (!this.over && p.start + t > this.heard + KEEP) await new Promise((go) => { p.go = go; });
        if (this.over) return letGo(t);
        since = performance.now();
        return c.resume();
      });
    };
    pause(STEP);
    await feed(0);
    since = performance.now();
    await c.startRendering();
    // Its last pieces come from another thread and may still be on their way.
    for (let n = 0; n < 60 && !this.over && p.at < p.start + room / rate - 0.01; n++) await new Promise((go) => setTimeout(go, 50));
    take.port.postMessage('end');
    take.port.onmessage = null;
    take.port.close();
    p.done = true;
    this.more();
    this.tell();
  }
  get speed() { return this.took ? this.made / this.took : 0; }
  hear(t) {
    this.heard = Math.max(this.heard, t);
    for (const p of this.parts) { const { go } = p; p.go = null; go?.(); }
    this.more();
  }
  tell() { for (const f of this.waiting) f(); }
  until(t) {
    return new Promise((go, no) => {
      const look = () => {
        if (this.failed) { this.waiting.delete(look); no(this.failed); } else if (this.upTo >= Math.min(t, this.end - LEAD)) { this.waiting.delete(look); go(); }
      };
      this.waiting.add(look);
      look();
    });
  }
  close() {
    this.over = true;
    this.waiting.clear();
    this.parts.forEach((p) => { p.pieces = []; p.go?.(); });
  }
}

// Plays what is mixed on the clock of the sitting. The world's second 0 is at `zero`.
class Played {
  constructor(ctx, out, zero, mix) {
    Object.assign(this, { ctx, out, zero, mix, live: new Set(), gains: new Map(), over: false });
    mix.waiting.add(this.lay = () => this.give());
    this.give();
  }
  give() {
    if (this.over) return;
    const { ctx, mix, zero } = this;
    mix.parts.forEach((p, i) => {
      while (p.pieces.length) {
        const piece = p.pieces.shift();
        const { at } = piece;
        const from = Math.round((zero + at) * ctx.sampleRate) / ctx.sampleRate;
        const late = Math.max(0, ctx.currentTime + 0.05 - from);
        if (late >= PIECE / ctx.sampleRate) continue;
        const b = piece.buffer || ctx.createBuffer(2, PIECE, ctx.sampleRate);
        piece.data?.forEach((x, c) => b.copyToChannel(x, c));
        const src = ctx.createBufferSource();
        src.buffer = b;
        src.connect(this.gainOf(p, i));
        src.start(from + late, late);
        const x = { src, p, piece: { at, buffer: b } };
        this.live.add(x);
        src.onended = () => { src.disconnect(); this.live.delete(x); };
      }
    });
  }
  // One part goes softly over into the next.
  gainOf(p, i) {
    if (!this.gains.has(p)) {
      const g = this.ctx.createGain();
      g.connect(this.out);
      this.gains.set(p, g);
      if (!i) {
        g.gain.setValueAtTime(0, this.ctx.currentTime);
        g.gain.setTargetAtTime(1, Math.max(this.ctx.currentTime, this.zero + this.mix.from), 0.03);
      } else {
        const a = Math.max(this.ctx.currentTime, this.zero + p.join);
        g.gain.setValueAtTime(0, this.ctx.currentTime);
        g.gain.setValueCurveAtTime(RISE, a, CROSS);
        this.gainOf(this.mix.parts[i - 1], i - 1).gain.setValueCurveAtTime(FALL, a, CROSS);
      }
    }
    return this.gains.get(p);
  }
  // Goes on at once from another second of the same mix, further ahead: what lies there is made already.
  move(zero, fade) {
    const { ctx } = this;
    const now = ctx.currentTime;
    this.zero = zero;
    for (const g of this.gains.values()) {
      g.gain.cancelScheduledValues(now);
      g.gain.setTargetAtTime(0, now, fade / 4);
      setTimeout(() => g.disconnect(), 400);
    }
    this.gains.clear();
    for (const { src, p, piece } of [...this.live]) {
      src.onended = null;
      src.stop(now + fade * 1.5);
      p.pieces.push(piece);
    }
    this.live.clear();
    this.mix.parts.forEach((p) => p.pieces.sort((a, b) => a.at - b.at));
    this.until();
  }
  // Seconds of sound that are ready from now on.
  get ready() { return this.mix.end - LEAD - 0.5 <= this.mix.upTo ? Infinity : this.zero + this.mix.upTo - this.ctx.currentTime; }
  enough() { return this.mix.until(this.ctx.currentTime - this.zero + FIRST); }
  until() {
    this.mix.hear(this.ctx.currentTime - this.zero);
    this.give();
  }
  stop(at) {
    this.over = true;
    this.mix.close();
    for (const x of this.live) { try { x.src.stop(at); } catch { /* it had already ended */ } }
    this.live.clear();
  }
}
// Both hold the same sound, so one takes away just what the other gives.
const RISE = Float32Array.from({ length: 2 }, (_, i) => i);
const FALL = Float32Array.from(RISE).reverse();

// The same world, mixed ahead. An old browser that cannot do it plays it as it is.
export function ahead(world, sec) {
  if (!able()) return world;
  return {
    __proto__: world,
    ahead: true,
    async warm(ctx, from = 0) {
      const mix = new Mix(world, ctx.sampleRate, from, sec);
      await mix.until(from + FIRST);
      return mix;
    },
    play: (ctx, out, zero, from, mix) => new Played(ctx, out, zero, mix || new Mix(world, ctx.sampleRate, from, sec)),
  };
}
