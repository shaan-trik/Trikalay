// The last thing every sound of a sitting passes through, on its way to the speaker.
// Deep notes carry most of the strength of our music, and a phone's own small speaker cannot play them: when they swell, it
// rattles, and that is heard as a buzz that comes and goes with the swell. So the deep part alone is held back when it
// swells, and left as it is when it is soft, so earphones still hear all of its depth. Then the whole is kept under full
// volume, so nothing can crackle.
const SPLIT = 150; // Hz. Below this a phone speaker gives almost nothing back
const LOW = { threshold: -30, knee: 12, ratio: 4, attack: 0.03, release: 0.5 }; // slow enough to leave the shape of every deep note whole
const AHEAD = 0.006; // the browser's compressor looks this far ahead, so the rest waits as long and both halves meet again in step
// Measured in Chrome: what the compressor adds by itself to a soft sound, taken off again.
export const BACK = 0.285;
const ROOF = { threshold: -3, knee: 0, ratio: 20, attack: 0.002, release: 0.15 };
const EVEN = 0.82; // the browser lifts what passes through a compressor

function pass(ctx, type) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = SPLIT;
  f.Q.value = 20 * Math.log10(Math.SQRT1_2); // in decibels for these two kinds: the flat Butterworth shape
  return f;
}
const set = (node, values) => {
  for (const [k, v] of Object.entries(values)) node[k].value = v;
  return node;
};
export function guard(ctx) {
  const input = ctx.createGain();
  const output = ctx.createGain();
  output.gain.value = EVEN;
  // Two filters on each side, so the halves add up again to the very sound that came in.
  const low = [pass(ctx, 'lowpass'), pass(ctx, 'lowpass')];
  const high = [pass(ctx, 'highpass'), pass(ctx, 'highpass')];
  const hold = set(ctx.createDynamicsCompressor(), LOW);
  const back = ctx.createGain();
  back.gain.value = BACK;
  const wait = ctx.createDelay(0.05);
  wait.delayTime.value = AHEAD;
  const join = ctx.createGain();
  input.connect(low[0]).connect(low[1]).connect(hold).connect(back).connect(join);
  input.connect(high[0]).connect(high[1]).connect(wait).connect(join);
  const roof = set(ctx.createDynamicsCompressor(), ROOF);
  join.connect(roof).connect(output);
  return { input, output };
}
