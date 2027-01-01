// The library: everything people can browse in Gyan, Yog and Charya. Admins write it.
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { BLOCKS, FAST, KINDS, blockOf, guideOf, kindId, minutesOf, practiceSec, practicesIn, wayOf } from '../shared/breath.js';
import { JOURNEYS, fitJourney, insideOf, isJourney, isWorld } from '../shared/journeys.js';
import { FIGS, NAAMS, NAAM_LONG, hasNaam, oneNaam, partOf } from '../shared/ready.js';
import { coverOfJourney } from './journeys.js';
import { isFile, isPicture, linkTo, removeFile, twinOf } from './media.js';
import { Sound } from './mine.js';

// An item is open to everyone, or only to S-Turn Samayans.
export const SAMAYAN = 'sturn';
export const GROUPS = [{ id: SAMAYAN, name: 'S-Turn Samayan' }];
// Two groups from before. What was marked for them alone stays hidden until an admin chooses who can open it.
const GROUP_IDS = [SAMAYAN, 'samaya', 'touch'];
export const isGroup = (g) => GROUP_IDS.includes(g);
export const TYPES = { gyan: ['audio', 'reading'], yog: ['practice', 'sequence'], charya: ['conduct'] };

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
// A length kept from before its practice went in steps of five: it moves to the nearest that is there now, and is not refused.
const within = (sec, least, most) => (Number.isFinite(sec) ? Math.min(most * 60, Math.max(least * 60, sec)) : sec);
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

// The guiding voice may be open for all who can open the practice, or for a group of them. Else only admins have it.
const voicedOf = (b) => (b.voiced === true || isGroup(b.voiced)) && { voiced: b.voiced };
const naamOf = (b) => hasNaam(b) && { naam: oneNaam(text(b.naam, NAAM_LONG, 'The naam')) || NAAMS[0] };
// A breath that is a world of its own keeps its count, and brings its own sound and figure.
function worldOf(b) {
  if (!isWorld(b.world) || !b.fast || wayOf(b) !== b.world) throw bad('That practice does not exist');
  const { fast } = settingsOf({ fast: { ...b.fast, way: b.world } });
  return { world: b.world, fast };
}
const rest = (v) => Math.round(number(v ?? 0, 0, 1800, 'The rest'));
// How a practice looks, sounds and is timed. The same is asked of one practice and of each part of a sequence.
function settingsOf(b, { guided, least = 10 } = {}) {
  const out = {};
  if (b.fig) out.fig = one(b.fig, FIGS, 'That figure does not exist');
  if (b.fig === 'sumiran' && b.naam) out.naam = oneNaam(text(b.naam, NAAM_LONG, 'The naam'));
  if (b.flower) Object.assign(out, { flower: word(b.flower, 'The flower'), colour: word(b.colour, 'The colour') });
  if (b.sound) out.sound = word(b.sound, 'The sound');
  if (b.bed) out.bed = word(b.bed, 'The music');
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
    if (!guided) out.sec = Math.round(number(b.sec, least, 86400, 'The length'));
    if (b.sets > 1) Object.assign(out, { sets: Math.round(number(b.sets, 1, 12, 'Sets')), rest: rest(b.rest) });
  }
  return out;
}

const ID = /^[0-9a-f-]{36}$/;
const itemId = (v) => {
  if (typeof v !== 'string' || !ID.test(v)) throw bad('A part comes from something that is not in Browse');
  return v;
};
// A recording in a sequence. `item`: it belongs to that one in Browse. Without it, it is the admin's own, or already this sequence's.
const recording = (r, label) => ({
  id: file(r.id, isFile, label), name: text(r.name, 160, 'The name of the file') || label, sec: Math.round(number(r.sec || 0, 0, 86400, 'The length')),
  ...(r.item && { item: itemId(r.item) }),
});
// One part of a sequence, as it stands in the plan of whoever made it. Only what is used is kept.
function partIn(p) {
  if (!p || typeof p !== 'object') throw bad('A part is empty');
  const kind = kindId(p.kind);
  if (!BLOCKS.some((k) => k.id === kind)) throw bad('Choose what kind of practice each part is');
  const out = { id: text(p.id, 40, 'A part') || randomUUID(), name: text(p.name, 120, 'The name of a part') || blockOf(kind).name, kind, ...(p.from && { from: itemId(p.from) }) };
  if (p.journey) {
    if (!isJourney(p.journey) || !out.from) throw bad(`${out.name} does not exist`);
    const { least: alone, told, most } = JOURNEYS[p.journey], least = Math.min(alone, told);
    return { ...out, journey: p.journey, sec: Math.round(number(within(p.sec, least, most), least * 60, most * 60, `The length of ${out.name}`)), ...(typeof p.told === 'boolean' && { told: p.told }), ...naamOf(p) };
  }
  if (p.world) {
    if (!out.from) throw bad(`${out.name} does not exist`);
    const told = p.told !== false;
    const { world, fast } = fitJourney({ ...worldOf(p), told });
    return { ...out, world, told, fast };
  }
  const by = guideOf(p);
  Object.assign(out, settingsOf({
    ...p, ...(p.kind === 'visual' && !p.fig && { fig: 'within' }),
    ...(p.fast && { fast: { ...p.fast, way: wayOf(p) } }), ...(p.breath && { breath: { ...p.breath, alternate: p.breath.alternate !== false } }),
  }, { guided: !!by, least: 1 }));
  if (p.breath && !p.fast) out.breath.matra = number(p.breath.matra ?? 1, 0.1, 120, 'The matra');
  if (by) out.sec = Math.round(number(p.sec || p.voice?.sec || 600, 1, 86400, 'The length'));
  if (by === 'voice') out.voice = recording(p.voice, 'The recording');
  if (by === 'item') Object.assign(out, { item: itemId(p.item), ...(p.file && { file: file(p.file, isFile, 'The recording') }), ...(p.led && { led: true }) });
  if (out.bed === 'own') {
    if (!p.music) throw bad(`Choose the music of ${out.name} again`);
    out.music = recording(p.music, 'The music');
  }
  return out;
}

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
      const { least: alone, told, most } = JOURNEYS[b.journey], least = Math.min(alone, told);
      return { kind, how: out.how, care: out.care, journey: b.journey, sec: Math.round(number(within(b.sec, least, most), least * 60, most * 60, 'The length')), ...naamOf(b), ...voicedOf(b) };
    }
    if (b.world) return { kind, how: out.how, care: out.care, ...worldOf(b), ...voicedOf(b) };
    if (b.audio && b.led === true) out.led = true;
    if (b.music) Object.assign(out, { music: file(b.music, isFile, 'The music') }, named(b, 'music'));
    Object.assign(out, settingsOf(b, { guided: !!out.audio }));
    if (out.bed === 'own' && !out.music) throw bad('Add the music file, or choose other music');
    return out;
  },
  // Several practices, one after another, as the admin sits them. `of` is the admin's own practice it was made from.
  sequence: (b) => {
    const blocks = list(b.blocks, 60, 'Parts').map((x) => ({
      id: text(x?.id, 40, 'A part') || randomUUID(),
      ...(BLOCKS.some((k) => k.id === x?.kind) && { kind: x.kind }),
      ...(x?.name && { name: text(x.name, 80, 'The name of a group') }),
      ...(x?.group && { group: true }),
      ...(x?.ready != null && { ready: rest(x.ready) }),
      ...(x?.gap != null && { gap: rest(x.gap) }),
      steps: list(x?.steps, 60, 'Parts').map(partIn),
    })).filter((x) => x.steps.length);
    if (!blocks.length) throw bad('There is no practice in it yet');
    return {
      blocks,
      how: list(b.how, 30, 'Steps').map((s) => text(s, 600, 'A step')).filter(Boolean),
      care: text(b.care, 600, 'The care note'),
      ...(b.of && { of: text(b.of, 40, 'The sequence') }),
      ...(b.made && { made: itemId(b.made) }),
    };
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

/* ---- sequences ---- */
const recordingsIn = (body) => (body.blocks || []).flatMap((b) => b.steps).flatMap((s) => [s.voice, s.music]).filter(Boolean);
// Its own recordings, not those that belong to a practice in Browse.
const ownIn = (body) => recordingsIn(body).filter((r) => !r.item);
// What in Browse its parts come from.
const sourcesOf = (body) => [...new Set([body.made, ...(body.blocks || []).flatMap((b) => b.steps).flatMap((s) => [s.from, s.item, s.voice?.item, s.music?.item])].filter(Boolean))];
const NOBODY = 'none';
const both = (a, b) => {
  if (!a.length || !b.length) return a.length ? a : b;
  const c = a.filter((g) => b.includes(g));
  return c.length ? c : [NOBODY];
};
// A sequence opens only for someone who may open every part of it, as those parts stand now. So whoever answers with
// items reads them through here first.
export async function withSources(rows) {
  const ids = [...new Set(rows.filter((x) => x.type === 'sequence').flatMap((x) => sourcesOf(x.body)))];
  if (!ids.length) return rows;
  const by = new Map((await Item.find({ _id: { $in: ids } }).select('title groups cover body.care').lean()).map((x) => [x._id, x]));
  return rows.map((x) => {
    if (x.type !== 'sequence') return x;
    const of = sourcesOf(x.body).map((id) => by.get(id)).filter(Boolean);
    return { ...x, groups: of.reduce((a, y) => both(a, y.groups), x.groups), sources: by, keptBy: of.filter((y) => y.groups.length).map((y) => y.title) };
  });
}
// Before a sequence is saved: every part is still there, and the admin's own recordings get a twin that belongs to the
// sequence, so others can hear them and the admin can still delete their own.
export async function settleSequence(body, uid, was) {
  if (body.made && body.made === was?._id) delete body.made;
  const found = new Map((await Item.find({ _id: { $in: sourcesOf(body) } }).lean()).map((x) => [x._id, x]));
  const before = was ? ownIn(was.body) : [];
  const already = new Set([...before.map((r) => r.id), ...(was?.old || [])]);
  const holds = (x, f) => [x.body.audio, x.body.music, ...(x.old || []), ...recordingsIn(x.body).map((r) => r.id)].includes(f);
  const lost = (s) => bad(`The recording in ${s.name} is not here any more. Choose it again, then post it.`);
  const twins = [];
  for (const s of body.blocks.flatMap((b) => b.steps)) {
    if (insideOf(s) && insideOf(found.get(s.from)?.body || {}) !== insideOf(s)) throw bad(`${s.name} is not in Browse any more. Take it out, then post it.`);
    if (s.item) {
      const x = found.get(s.item);
      s.file ||= x?.body.audio;
      if (!x || !s.file || !holds(x, s.file)) throw lost(s);
    }
    for (const r of [s.voice, s.music].filter(Boolean)) {
      const x = r.item && found.get(r.item);
      if (r.item && (!x || !holds(x, r.id))) throw lost(s);
      if (x?.type === 'practice') continue; // it stays with that practice, and opens with it
      delete r.item;
      const same = before.find((y) => y.id === r.id || y.src === r.id);
      if (same) Object.assign(r, { id: same.id, ...(same.src && { src: same.src }) });
      else if (!already.has(r.id)) {
        if (!x && !(await Sound.exists({ _id: r.id, uid }))) throw lost(s);
        twins.push(r);
      }
    }
  }
  const made = new Map();
  for (const r of twins) {
    r.src = r.id;
    if (!made.has(r.src)) made.set(r.src, await twinOf(r.src));
    r.id = made.get(r.src);
  }
  return body;
}
// How a part is drawn on a card, when the sequence has no picture of its own.
const faceOf = (s, sources) => ({
  name: s.name, kind: s.kind, ...(s.fig && { fig: s.fig }), ...(s.fast && { fast: { way: s.fast.way } }), ...(s.breath && { breath: { alternate: s.breath.alternate } }),
  cover: linkTo(sources?.get(s.from)?.cover) || (insideOf(s) ? coverOfJourney(insideOf(s)) : null),
});
const SETTLE = 10; // the quiet before a part, where nobody has chosen their own yet

// Minutes shown on a card, worked out once here so every screen says the same.
function minutes({ type, body }, card) {
  if (type === 'sequence') return minutesOf(body, SETTLE);
  if (type === 'reading') return Math.max(1, Math.round(body.sections.reduce((a, s) => a + s.text.split(/\s+/).length, 0) / 200));
  const sec = type === 'practice' ? practiceSec(partOf(card)) : body.sec;
  return sec ? Math.max(1, Math.round(sec / 60)) : 0;
}
export const cardOf = (x) => {
  const b = x.body;
  const card = {
    id: x._id, area: x.area, type: x.type, title: x.title, sa: x.sa, summary: x.summary, by: x.by, topic: x.topic,
    series: x.series, order: x.order, groups: x.groups, cover: linkTo(x.cover) || (insideOf(b) ? coverOfJourney(insideOf(b)) : null), kind: kindId(b.kind),
    line: b.live || '', hasAudio: !!b.audio, rules: b.rules?.length, breath: b.breath, fast: b.fast, fig: b.fig, sec: b.sec, journey: b.journey, world: b.world, voiced: b.voiced,
  };
  if (x.type === 'practice') {
    Object.assign(card, {
      rounds: b.rounds, sets: b.sets, rest: b.rest, file: b.audio, led: b.led, naam: b.naam, flower: b.flower, colour: b.colour, sound: b.sound, bed: b.bed,
      ...(b.music && { music: { id: b.music, name: b.musicName || 'Its own music', sec: b.musicSec || 0 } }),
    });
  }
  if (x.type === 'sequence') card.parts = practicesIn(b).map((s) => faceOf(s, x.sources));
  return { ...card, minutes: minutes(x, card) };
};
export const mayHear = ({ body }, person) => body.voiced === true || !!person?.admin || !!person?.groups?.includes(body.voiced);
// The same card, as this person has it: is the voice open for them?
export const cardFor = (x, person) => ({ ...cardOf(x), ...(insideOf(x.body) && { voiced: mayHear(x, person) }) });
// What anyone may see of a Samayan item: that it is here, and its name. Nothing of what is inside.
export const shutCardOf = (x) => ({
  id: x._id, area: x.area, type: x.type, title: x.title, topic: x.topic, series: x.series, ...(x.body.kind && { kind: kindId(x.body.kind) }),
});
// Whoever makes a sequence theirs still finds its recordings here, so each says where it belongs.
const partOut = (x) => (s) => {
  const out = ({ src: _s, ...r }) => ({ ...r, item: r.item || x._id });
  return { ...s, ...(s.voice && { voice: out(s.voice) }), ...(s.music && { music: out(s.music) }) };
};
const sequenceOut = (x) => ({
  blocks: x.body.blocks.map((b) => ({ ...b, steps: b.steps.map(partOut(x)) })), how: x.body.how, care: x.body.care,
  // What to take care of in each part, said once.
  cares: [...new Set(practicesIn(x.body).map((s) => x.sources?.get(s.from)?.body?.care).filter(Boolean))],
});
export const pageOf = (x, person) => (x.type === 'sequence' ? { ...cardOf(x), body: sequenceOut(x) } : {
  ...cardFor(x, person),
  body: { ...x.body, ...(x.body.kind && { kind: kindId(x.body.kind) }), audio: linkTo(x.body.audio), ...(x.body.slides && { slides: x.body.slides.map((s) => ({ ...s, file: linkTo(s.file) })) }) },
});
export const filesOf = (x) => [x.cover, x.body?.audio, x.body?.music, ...(x.body?.slides || []).map((s) => s.file), ...ownIn(x.body || {}).map((r) => r.id), ...(x.old || [])].filter(Boolean);
// The recordings of a practice stay after it is changed, for those who made it theirs with the one it had.
export function oldFiles(was, body) {
  if (!['practice', 'sequence'].includes(was.type)) return undefined;
  const all = (b) => [b.audio, b.music, ...ownIn(b).map((r) => r.id)];
  const now = all(body);
  return [...new Set([...(was.old || []), ...all(was.body)])].filter((f) => f && !now.includes(f));
}

// The order on the shelves. An admin's own order comes first, and until there is one it is by topic, as it was planted.
const order = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export const inOrder = (items) => items.toSorted((a, b) =>
  (a.area !== 'yog' && order(a.topic || '', b.topic || '')) || (a.place || 0) - (b.place || 0) || order(a.topic || '', b.topic || '')
  || order(a.series || '', b.series || '') || a.order - b.order || order(a.createdAt, b.createdAt));

export async function dropFiles(files) {
  for (const f of files) {
    if (!(await Item.exists({ $or: [{ cover: f }, { 'body.audio': f }, { 'body.music': f }, { 'body.slides.file': f }, { 'body.blocks.steps.voice.id': f }, { 'body.blocks.steps.music.id': f }, { old: f }] }))) await removeFile(f);
  }
}
// What was deleted can be brought back for thirty days. Then it goes for good, and its files with it, unless a sequence still has it as a part.
export const KEEP_DAYS = 30;
export async function clearGone(now = Date.now()) {
  for (const x of await Item.find({ gone: { $lt: new Date(now - KEEP_DAYS * 864e5) } }).lean()) {
    if (await Item.exists({ _id: { $ne: x._id }, $or: [{ 'body.made': x._id }, ...['from', 'item', 'voice.item', 'music.item'].map((k) => ({ [`body.blocks.steps.${k}`]: x._id }))] })) continue;
    await Item.deleteOne({ _id: x._id });
    await dropFiles(filesOf(x));
  }
}
