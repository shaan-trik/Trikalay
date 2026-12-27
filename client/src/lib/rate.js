// Every sound is made or decoded at the rate of the person's own sound card. A sound at another rate is stretched while it
// plays, and that is heard as a fine grit over everything.
let rate = 0;
export function soundRate() {
  if (!rate) {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    rate = ctx.sampleRate;
    ctx.close().catch(() => {});
  }
  return rate;
}
