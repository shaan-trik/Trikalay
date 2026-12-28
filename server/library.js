// The library: everything people can browse in Gyan, Yog and Charya. Admins write it.
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { FAST, KINDS, kindId, practiceSec } from '../shared/breath.js';
import { JOURNEYS, isJourney } from '../shared/journeys.js';
import { FIGS, NAAM_LONG, oneNaam, partOf } from '../shared/ready.js';
import { coverOfJourney } from './journeys.js';
import { isFile, isPicture, linkTo, removeFile } from './media.js';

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
      place: Number, // where an admin put it on its shelf
      gone: Date, // deleted then. It can be brought back for a while
      old: { type: [String], default: undefined }, // recordings it had before, for those who made it theirs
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

const one = (v, all, message) => {
  if (!all.includes(v)) throw bad(message);
  return v;
};
// The name of a sound, a flower or a colour, such as `nadi.2`. The screens know them; one they don't know plays the usual.
const word = (v, label) => {
  if (typeof v !== 'string' || !/^[a-z]{2,20}(\.[0-2])?$/.test(v)) throw bad(`${label} is not one of ours`);
  return v;
};
// What an admin sees beside a file they brought: its name, and how long it is.
const named = (b, what) => ({
  ...(b[`${what}Name`] && { [`${what}Name`]: text(b[`${what}Name`], 160, 'The name of the file') }),
  ...(b[`${what}Sec`] && { [`${what}Sec`]: Math.round(number(b[`${what}Sec`], 1, 86400, 'The length')) }),
});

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
      ...(b.audio && named(b, 'audio')),
    };
    // A world of its own has its own sound and figure. Only its length can be chosen, and who hears the voice in it.
    if (b.journey) {
      if (!isJourney(b.journey)) throw bad('That practice does not exist');
      const { least, most } = JOURNEYS[b.journey];
      return { kind, how: out.how, care: out.care, journey: b.journey, sec: Math.round(number(b.sec, least * 60, most * 60, 'The length')), ...(b.voiced === true && { voiced: true }) };
    }
    if (b.audio && b.led === true) out.led = true;
    if (b.music) Object.assign(out, { music: file(b.music, isFile, 'The music') }, named(b, 'music'));
    if (b.fig) out.fig = one(b.fig, FIGS, 'That figure does not exist');
    if (b.fig === 'sumiran' && b.naam) out.naam = oneNaam(text(b.naam, NAAM_LONG, 'The naam'));
    if (b.flower) Object.assign(out, { flower: word(b.flower, 'The flower'), colour: word(b.colour, 'The colour') });
    if (b.sound) out.sound = word(b.sound, 'The sound');
    if (b.bed) out.bed = word(b.bed, 'The music');
    if (out.bed === 'own' && !out.music) throw bad('Add the music file, or choose other music');
    const rest = (v) => Math.round(number(v ?? 0, 0, 1800, 'The rest'));
    if (b.fast) {
      const f = b.fast;
      out.fast = {
        way: one(f.way, [...FAST.map((x) => x.way), 'own'], 'Choose which fast breath it is'),
        in: number(f.in, 0, 10, 'The breath in'), out: number(f.out, 0.2, 10, 'The breath out'),
        reps: Math.round(number(f.reps, 1, 500, 'Breaths')), rounds: Math.round(number(f.rounds, 1, 50, 'Rounds')), rest: rest(f.rest),
      };
    } else if (b.breath) {
      const w = b.breath;
      const ratio = list(w.ratio, 3, 'The ratio').map((n, i) => number(n, i === 1 ? 0 : 1, 300, 'The ratio'));
      if (ratio.length !== 3) throw bad('The ratio needs three numbers');
      out.breath = { ratio, rounds: number(w.rounds, 0.5, 400, 'Rounds'), alternate: !!w.alternate };
      if (w.sets != null) out.breath.sets = Math.round(number(w.sets, 1, 200, 'Sets'));
      if (w.rest != null) out.breath.rest = rest(w.rest);
      if (w.own) Object.assign(out.breath, { own: true, empty: Math.round(number(w.empty ?? 2, 0, 120, 'Hold empty')) });
      if (w.own && w.by) {
        if (!Array.isArray(w.by) || w.by.length !== 2) throw bad('Choose the nostrils');
        out.breath.by = w.by.map((n) => one(n, ['left', 'right', 'both'], 'Choose the nostrils'));
      }
    } else if (b.rounds) {
      const r = b.rounds;
      out.rounds = { n: Math.round(number(r.n, 1, 500, 'Rounds')), sec: Math.round(number(r.sec, 3, 7200, 'The length of a round')), rest: rest(r.rest) };
    } else {
      if (!out.audio) out.sec = Math.round(number(b.sec, 10, 86400, 'The length'));
      if (b.sets > 1) Object.assign(out, { sets: Math.round(number(b.sets, 1, 12, 'Sets')), rest: rest(b.rest) });
    }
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
function minutes({ type, body }, card) {
  if (type === 'reading') return Math.max(1, Math.round(body.sections.reduce((a, s) => a + s.text.split(/\s+/).length, 0) / 200));
  const sec = type === 'practice' ? practiceSec(partOf(card)) : body.sec;
  return sec ? Math.max(1, Math.round(sec / 60)) : 0;
}
export const cardOf = (x) => {
  const b = x.body;
  const card = {
    id: x._id, area: x.area, type: x.type, title: x.title, sa: x.sa, summary: x.summary, by: x.by, topic: x.topic,
    series: x.series, order: x.order, groups: x.groups, cover: linkTo(x.cover) || (b.journey ? coverOfJourney(b.journey) : null), kind: kindId(b.kind),
    line: b.live || '', hasAudio: !!b.audio, rules: b.rules?.length, breath: b.breath, fast: b.fast, fig: b.fig, sec: b.sec, journey: b.journey, voiced: b.voiced,
  };
  if (x.type === 'practice') {
    Object.assign(card, {
      rounds: b.rounds, sets: b.sets, rest: b.rest, file: b.audio, led: b.led, naam: b.naam, flower: b.flower, colour: b.colour, sound: b.sound, bed: b.bed,
      ...(b.music && { music: { id: b.music, name: b.musicName || 'Its own music', sec: b.musicSec || 0 } }),
    });
  }
  return { ...card, minutes: minutes(x, card) };
};
// What anyone may see of a Samayan item: that it is here, and its name. Nothing of what is inside.
export const shutCardOf = (x) => ({
  id: x._id, area: x.area, type: x.type, title: x.title, topic: x.topic, series: x.series, ...(x.body.kind && { kind: kindId(x.body.kind) }),
});
export const pageOf = (x) => ({
  ...cardOf(x),
  body: { ...x.body, ...(x.body.kind && { kind: kindId(x.body.kind) }), audio: linkTo(x.body.audio), ...(x.body.slides && { slides: x.body.slides.map((s) => ({ ...s, file: linkTo(s.file) })) }) },
});
export const filesOf = (x) => [x.cover, x.body?.audio, x.body?.music, ...(x.body?.slides || []).map((s) => s.file), ...(x.old || [])].filter(Boolean);
// The recordings of a practice stay after it is changed, for those who made it theirs with the one it had.
export function oldFiles(was, body) {
  if (was.type !== 'practice') return undefined;
  const now = [body.audio, body.music];
  return [...new Set([...(was.old || []), was.body.audio, was.body.music])].filter((f) => f && !now.includes(f));
}

// The order on the shelves. An admin's own order comes first, and until there is one it is by topic, as it was planted.
const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const inOrder = (items) => items.toSorted((a, b) =>
  (a.area !== 'yog' && order(a.topic || '', b.topic || '')) || (a.place || 0) - (b.place || 0) || order(a.topic || '', b.topic || '')
  || order(a.series || '', b.series || '') || a.order - b.order || order(a.createdAt, b.createdAt));

export async function dropFiles(files) {
  for (const f of files) {
    if (!(await Item.exists({ $or: [{ cover: f }, { 'body.audio': f }, { 'body.music': f }, { 'body.slides.file': f }, { old: f }] }))) await removeFile(f);
  }
}
// What was deleted can be brought back for thirty days. Then it goes for good, and its files with it.
export const KEEP_DAYS = 30;
export async function clearGone(now = Date.now()) {
  for (const x of await Item.find({ gone: { $lt: new Date(now - KEEP_DAYS * 864e5) } }).lean()) {
    await Item.deleteOne({ _id: x._id });
    await dropFiles(filesOf(x));
  }
}
