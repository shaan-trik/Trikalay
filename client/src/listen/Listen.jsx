// A page that is not in the menus: it plays the same sound in a few ways, so that an ear on a real phone can tell which
// way of playing makes the buzz. Nothing here is kept.
import { useEffect, useRef, useState } from 'react';
import { stepsOf } from '../../../shared/breath.js';
import { bring } from '../lib/beds.js';
import { guard } from '../lib/guard.js';
import { soundRate } from '../lib/rate.js';
import { bringVoices, theseVoices } from '../lib/sound/files.js';
import { levelOf, needsOf, score } from '../lib/sound/score.js';
import { voices } from '../lib/sound/voices.js';
import settle from '../assets/cues/settle.mp3';

const SEC = 15;
const NADI = { blocks: [{ id: 'b', kind: 'pranayam', steps: [{ id: 's', name: 'Nadi Shodhan', kind: 'pranayam', breath: { ratio: [4, 16, 8], rounds: 1, alternate: true } }] }] };

// A finished sound as a WAV file, so the phone plays it as it plays a recording.
function wav(b) {
  const n = b.length;
  const ch = b.numberOfChannels;
  const out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const text = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); text(8, 'WAVE'); text(12, 'fmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, b.sampleRate, true);
  out.setUint32(28, b.sampleRate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); text(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const data = [...Array(ch)].map((_, c) => b.getChannelData(c));
  let at = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++, at += 2) out.setInt16(at, Math.max(-1, Math.min(1, data[c][i])) * 32767, true);
  return URL.createObjectURL(new Blob([out], { type: 'audio/wav' }));
}
// Today's way, or with a larger store of sound ahead for the sound card.
function live(big) {
  const ctx = big ? new AudioContext({ latencyHint: 'playback', ...(big === 2 && { renderSizeHint: 512 }) }) : new AudioContext({ latencyHint: 0.2, sampleRate: soundRate() });
  const kept = guard(ctx);
  kept.output.connect(ctx.destination);
  return { ctx, to: kept.input };
}
async function nadiInto(c, to) {
  const steps = stepsOf(NADI, 0);
  const { id, design } = steps[0].sound;
  const how = { id, design, plain: false, piece: null };
  const needs = needsOf(steps, how);
  await bringVoices(needs);
  const g = c.createGain();
  g.gain.value = levelOf(id, design);
  g.connect(to);
  score(voices(c, g, theseVoices(needs)), steps, c.currentTime + 0.1, how).until(c.currentTime + SEC + 2);
}
async function settleInto(c, to) {
  const buffer = await bring(settle);
  const o = c.createBufferSource();
  const g = c.createGain();
  Object.assign(o, { buffer, loop: true, loopStart: 0.5, loopEnd: 24.5 });
  g.gain.value = 0.5 * 1.15;
  o.connect(g).connect(to);
  o.start(c.currentTime + 0.05, 0.5);
}
async function made(make) {
  const c = new OfflineAudioContext(2, SEC * soundRate(), soundRate());
  const kept = guard(c);
  kept.output.connect(c.destination);
  await make(c, kept.input);
  return c.startRendering();
}
const asFile = async (make) => wav(await made(make));
// Made ahead, then given to the sound card as the site does now that the buzz is gone.
async function asSite(make) {
  const buffer = await made(make);
  const ctx = new AudioContext({ latencyHint: 'playback', renderSizeHint: 512 });
  const o = new AudioBufferSourceNode(ctx, { buffer });
  o.connect(ctx.destination);
  o.start(ctx.currentTime + 0.05);
  return ctx;
}

const WAYS = [
  { id: 's1', label: '1. Settle sound, played the old way', run: async () => { const { ctx, to } = live(); await settleInto(ctx, to); return ctx; } },
  { id: 's2', label: '2. Settle sound, played as a plain file', run: () => asFile(settleInto) },
  { id: 's3', label: '3. Settle sound, played as the site plays it now', run: async () => { const { ctx, to } = live(2); await settleInto(ctx, to); return ctx; } },
  { id: 'n1', label: '4. Nadi Shodhan, mixed while it plays, the old way', run: async () => { const { ctx, to } = live(); await nadiInto(ctx, to); return ctx; } },
  { id: 'n2', label: '5. Nadi Shodhan, made the same way, played as a plain file', run: () => asFile(nadiInto) },
  { id: 'n3', label: '6. Nadi Shodhan, made the same way, played as the site plays it now', run: () => asSite(nadiInto) },
];

export default function Listen() {
  const [on, setOn] = useState(null);
  const [busy, setBusy] = useState(false);
  const now = useRef(null);
  const stop = () => {
    const x = now.current;
    now.current = null;
    if (x instanceof AudioContext) x.close().catch(() => {});
    else if (x) x.pause();
    setOn(null);
  };
  useEffect(() => stop, []);
  async function play(w) {
    stop();
    setBusy(true);
    try {
      const got = await w.run();
      let x = got;
      if (typeof got === 'string') {
        x = new Audio(got);
        await x.play();
      }
      now.current = x;
      setOn(w.id);
      setTimeout(() => now.current === x && stop(), SEC * 1000);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="page listen" style={{ padding: '32px var(--gutter)', maxWidth: 560, margin: '0 auto' }}>
      <h1>Listen</h1>
      <p className="mut">Use the phone&apos;s own speaker. Tap each one, listen for {SEC} seconds, and note which ones buzz.</p>
      <div style={{ display: 'grid', gap: 12, marginTop: 20 }}>
        {WAYS.map((w) => (
          <button key={w.id} type="button" disabled={busy} aria-pressed={on === w.id} onClick={() => (on === w.id ? stop() : play(w))} style={{ textAlign: 'left', padding: '16px 18px' }}>
            {on === w.id ? `Playing: ${w.label.slice(3)}` : w.label}
          </button>
        ))}
      </div>
    </main>
  );
}
