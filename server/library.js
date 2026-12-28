// The library: everything people can browse in Gyan, Yog and Charya. Admins write it.
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { FAST, KINDS, breathsIn, kindId } from '../shared/breath.js';
import { FIGS } from '../shared/ready.js';
import { isFile, isPicture, linkTo } from './media.js';

// An item is open to everyone, or only to S-Turn Samayans.
export const SAMAYAN = 'sturn';
export const GROUPS = [{ id: SAMAYAN, name: 'S-Turn Samayan' }];
// Two groups from before. What was marked for them alone stays hidden until an admin chooses who can open it.
const GROUP_IDS = [SAMAYAN, 'samaya', 'touch'];
export const isGroup = (g) => GROUP_IDS.includes(g);
export const TYPES = { gyan: ['audio', 'reading'], yog: ['practice'], charya: ['conduct'] };

export const Item = mongoose.model(
  'Item',
  new mongoose.Schema(
    {
      _id: { type: String, default: randomUUID },
      area: { type: String, required: true },
      type: { type: String, required: true },
      live: { type: Boolean, default: false },
      groups: [String],
      title: { type: String, required: true },
      sa: String,
      summary: String,
      by: String,
      topic: String,
      series: String,
      order: { type: Number, default: 0 },
      cover: String,
      body: { type: mongoose.Schema.Types.Mixed, default: {} },
      addedBy: String,
    },
    { timestamps: true, minimize: false },
  ),
);

const bad = (message) => Object.assign(new Error(message), { status: 400, expose: true });
const text = (v, max, label, required) => {
  if (v == null || v === '') {
    if (required) throw bad(`${label} is missing`);
    return '';
  }
  if (typeof v !== 'string') throw bad(`${label} is not text`);
  if (v.trim().length > max) throw bad(`${label} is too long (up to ${max} characters)`);
  if (required && !v.trim()) throw bad(`${label} is missing`);
  return v.trim();
};
const number = (v, min, max, label) => {
  const n = Number(v);
  if (v === '' || v == null || !Number.isFinite(n) || n < min || n > max) throw bad(`${label} needs a number from ${min} to ${max}`);
  return n;
};
const list = (v, max, label) => {
  if (v == null) return [];
  if (!Array.isArray(v) || v.length > max) throw bad(`${label} can have up to ${max} entries`);
  return v;
};
const file = (v, check, label) => {
  if (!v) return null;
  if (!check(v)) throw bad(`${label} is not a file from this site`);
  return v;
};
const audioOf = (b) =>
  b.audio ? { audio: file(b.audio, isFile, 'The audio'), sec: Math.round(number(b.sec, 1, 86400, 'The length')) } : {};
const slidesOf = (b) =>
  list(b.slides, 200, 'Slides')
    .map((s) => ({ at: number(s?.at, 0, 86400, 'A slide time'), file: file(s?.file, isPicture, 'A slide') || '', caption: text(s?.caption, 300, 'A caption') }))
    .filter((s) => s.file || s.caption)
    .sort((a, b2) => a.at - b2.at);
const sectionsOf = (b, required) => {
  const out = list(b.sections, 300, 'Chapters').map((s) => ({ title: text(s?.title, 160, 'A chapter title'), text: text(s?.text, 60000, 'A chapter', true) }));
  if (required && !out.length) throw bad('Add at least one chapter');
  return out;
};

const BODY = {
  audio: (b) => {
    if (!b.audio) throw bad('Add the audio file');
    return { ...audioOf(b), slides: slidesOf(b), sections: sectionsOf(b), live: text(b.live, 200, 'The line to live') };
  },
  reading: (b) => ({ ...audioOf(b), sections: sectionsOf(b, true), live: text(b.live, 200, 'The line to live') }),
  practice: (b) => {
    const kind = kindId(b.kind);
    if (!KINDS.some((k) => k.id === kind)) throw bad('Choose what kind of practice it is');
    const out = {
      kind,
      how: list(b.how, 30, 'Steps').map((s) => text(s, 600, 'A step')).filter(Boolean),
      care: text(b.care, 600, 'The care note'),
      ...audioOf(b),
    };
    if (b.fig) {
      if (!FIGS.includes(b.fig)) throw bad('That figure does not exist');
      out.fig = b.fig;
    }
    if (b.fast) {
      const f = b.fast;
      if (!FAST.some((x) => x.way === f.way)) throw bad('Choose which fast breath it is');
      out.fast = {
        way: f.way, in: number(f.in, 0, 10, 'The breath in'), out: number(f.out, 0.2, 10, 'The breath out'),
        reps: Math.round(number(f.reps, 1, 500, 'Breaths')), rounds: Math.round(number(f.rounds, 1, 50, 'Rounds')), rest: Math.round(number(f.rest, 0, 1800, 'The rest')),
      };
    } else if (b.breath) {
      const ratio = list(b.breath.ratio, 3, 'The ratio').map((n, i) => number(n, i === 1 ? 0 : 1, 120, 'The ratio'));
      if (ratio.length !== 3) throw bad('The ratio needs three numbers');
      out.breath = { ratio, rounds: Math.round(number(b.breath.rounds, 1, 200, 'Rounds')), alternate: !!b.breath.alternate };
    } else if (!out.audio) out.sec = Math.round(number(b.sec, 10, 86400, 'The length'));
    return out;
  },
  conduct: (b) => {
    const rules = list(b.rules, 200, 'Rules').map((r) => ({
      id: text(r?.id, 40, 'A rule number') || randomUUID(),
      name: text(r?.name, 120, 'A rule name', true),
      text: text(r?.text, 600, 'A rule'),
      ask: text(r?.ask, 300, 'A question'),
    }));
    if (!rules.length) throw bad('Add at least one rule');
    const ids = new Set(rules.map((r) => r.id));
    if (ids.size !== rules.length) throw bad('Two rules have the same number');
    const layouts = list(b.layouts, 8, 'Layouts').map((l) => ({
      name: text(l?.name, 80, 'A layout name', true),
      about: text(l?.about, 300, 'A layout'),
      groups: list(l?.groups, 40, 'Groups').map((g) => ({
        name: text(g?.name, 160, 'A group name', true),
        about: text(g?.about, 600, 'A group'),
        parts: list(g?.parts, 40, 'Parts').map((p) => ({
          name: text(p?.name, 200, 'A part'),
          ask: text(p?.ask, 300, 'A question'),
          rules: list(p?.rules, 200, 'Rules in a part').filter((id) => ids.has(id)),
        })),
      })),
    }));
    return { rules, layouts };
  },
};

export function cleanItem(b) {
  if (!b || typeof b !== 'object') throw bad('Nothing to save');
  if (!Object.hasOwn(TYPES, b.area) || !TYPES[b.area].includes(b.type)) throw bad('Choose where this belongs');
  const groups = list(b.groups, GROUP_IDS.length, 'Groups');
  if (!groups.every(isGroup)) throw bad('That group does not exist');
  return {
    area: b.area,
    type: b.type,
    live: b.live === true,
    groups: [...new Set(groups)],
    title: text(b.title, 120, 'The title', true),
    sa: text(b.sa, 120, 'The Sanskrit title'),
    summary: text(b.summary, 400, 'The summary'),
    by: text(b.by, 120, 'The name of the speaker or writer'),
    topic: text(b.topic, 60, 'The topic'),
    series: text(b.series, 120, 'The series'),
    order: number(b.order || 0, 0, 9999, 'The place in the series'),
    cover: file(b.cover, isPicture, 'The cover'),
    body: BODY[b.type](b.body && typeof b.body === 'object' ? b.body : {}),
  };
}

export const mayOpen = (item, person) => !item.groups.length || !!person?.admin || item.groups.some((g) => person?.groups?.includes(g));

// Minutes shown on a card, worked out once here so every screen says the same.
function minutes({ type, body }) {
  if (type === 'reading') return Math.max(1, Math.round(body.sections.reduce((a, s) => a + s.text.split(/\s+/).length, 0) / 200));
  if (body.breath) {
    const { ratio } = body.breath;
    return Math.max(1, Math.round((breathsIn(body.breath) * (ratio[0] + ratio[1] + ratio[2] + 2)) / 60));
  }
  if (body.fast) {
    const { in: a, out: b, reps, rounds, rest } = body.fast;
    return Math.max(1, Math.round((rounds * reps * (a + b) + (rounds - 1) * rest) / 60));
  }
  return body.sec ? Math.max(1, Math.round(body.sec / 60)) : 0;
}
export const cardOf = (x) => ({
  id: x._id, area: x.area, type: x.type, title: x.title, sa: x.sa, summary: x.summary, by: x.by, topic: x.topic,
  series: x.series, order: x.order, groups: x.groups, cover: linkTo(x.cover), minutes: minutes(x), kind: kindId(x.body.kind),
  line: x.body.live || '', hasAudio: !!x.body.audio, rules: x.body.rules?.length, breath: x.body.breath, fast: x.body.fast, fig: x.body.fig, sec: x.body.sec,
});
// What anyone may see of a Samayan item: that it is here, and its name. Nothing of what is inside.
export const shutCardOf = (x) => ({
  id: x._id, area: x.area, type: x.type, title: x.title, topic: x.topic, series: x.series, ...(x.body.kind && { kind: kindId(x.body.kind) }),
});
export const pageOf = (x) => ({
  ...cardOf(x),
  body: { ...x.body, ...(x.body.kind && { kind: kindId(x.body.kind) }), audio: linkTo(x.body.audio), ...(x.body.slides && { slides: x.body.slides.map((s) => ({ ...s, file: linkTo(s.file) })) }) },
});
export const filesOf = (x) => [x.cover, x.body?.audio, ...(x.body?.slides || []).map((s) => s.file)].filter(Boolean);
