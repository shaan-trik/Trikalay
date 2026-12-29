import express from 'express';
import { maybeUser, requireUser } from './auth.js';
import { dbState } from './db.js';
import { Day, Plan, read, readDays, write } from './keep.js';
import { GROUPS, Item, SAMAYAN, cardFor, cardOf, cleanItem, dropFiles, filesOf, inOrder, isGroup, mayHear, mayOpen, oldFiles, pageOf, settleSequence, shutCardOf, withSources } from './library.js';
import { insideOf } from '../shared/journeys.js';
import { journeyBase, journeyMarks, missing, recordingBase, recordingsOf } from './journeys.js';
import { tellAdmins } from './mail.js';
import { linkTo, saveUpload } from './media.js';
import { addSound, dropSound, soundsOf } from './mine.js';
import { Request, isFirstAdmin, personOf, standingOf } from './people.js';
import { User } from './users.js';

const needDb = (req, res, next) =>
  dbState() === 'connected' ? next() : res.status(503).json({ error: 'The database is not reachable right now' });
const no = (res, status, error) => res.status(status).json({ error });
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
// No quotes, commas or brackets: the address also goes into an email header.
const EMAIL = /^[^\s@,;:<>()[\]"\\]+@[^\s@,;:<>()[\]"\\]+\.[^\s@,;:<>()[\]"\\]+$/;
const MAX_KEEP = 400_000;

/* ---- anyone: the open library ---- */
export function libraryRoutes({ verifyToken }) {
  const r = express.Router();
  r.use(needDb);
  if (verifyToken) r.use(maybeUser(verifyToken));
  const who = (req) => (req.user ? personOf(req.user) : null);

  // A Samayan item shows its name to everyone, and nothing more until the person is approved.
  // `at` is its place among all of them, so the locked ones can stand where they belong.
  r.get('/', async (req, res) => {
    const person = await who(req);
    const drafts = req.query.drafts === '1' && !!person?.admin; // admin mode: also what is not posted
    const rows = inOrder(await withSources(await Item.find({ gone: null, ...(!drafts && { live: true }) }).lean())).map((x, at) => ({ x, at }));
    const open = rows.filter(({ x }) => mayOpen(x, person));
    const locked = rows.filter(({ x }) => !mayOpen(x, person) && x.groups.includes(SAMAYAN));
    res.json({ items: open.map(({ x, at }) => ({ ...cardFor(x, person), at, ...(drafts && { live: x.live, of: x.body.of }) })), locked: locked.map(({ x, at }) => ({ ...shutCardOf(x), at })), groups: GROUPS });
  });
  const one = async (id) => {
    const x = await Item.findById(id).lean();
    return x && (await withSources([x]))[0];
  };
  // A recording of a practice, for someone who has made it theirs. It is found also when the practice is hidden or changed.
  r.get('/:id/sound/:file', async (req, res) => {
    const [x, person] = await Promise.all([one(req.params.id), who(req)]);
    const f = req.params.file === 'audio' ? x?.body.audio : req.params.file;
    if (!f || !['practice', 'sequence'].includes(x.type) || f === x.cover || !filesOf(x).includes(f)) return no(res, 404, 'This recording is not here any more');
    if (!mayOpen(x, person)) return no(res, 403, 'This is private');
    res.json({ link: linkTo(f) });
  });
  // What is inside a practice that is a world of its own. An admin always has the voice, the others once it is opened for them.
  r.get('/:id/journey', async (req, res) => {
    const [x, person] = await Promise.all([Item.findById(req.params.id).lean(), who(req)]);
    const id = x && insideOf(x.body);
    if (!id) return no(res, 404, 'This practice is not here any more');
    if (!mayOpen(x, person)) return no(res, 403, 'This is private');
    if ((await missing(id)).length) return no(res, 503, 'This practice is still on its way to the site');
    const told = mayHear(x, person);
    res.json({ base: journeyBase(told, id), marks: journeyMarks(told, id), told, recorded: { base: recordingBase(told), names: await recordingsOf(id, told) } });
  });
  r.get('/:id', async (req, res) => {
    const [x, person] = await Promise.all([one(req.params.id), who(req)]);
    if (!x || x.gone || (!x.live && !person?.admin)) return no(res, 404, 'This page is not here any more');
    if (!mayOpen(x, person)) return res.status(403).json({ error: 'This is private', ...(x.groups.includes(SAMAYAN) && { card: shutCardOf(x) }) });
    res.json(pageOf(x, person));
  });
  return r;
}

/* ---- a signed-in person: their plan, days and asking to be a Samayan ---- */
export function keepRoutes({ verifyToken }) {
  const r = express.Router();
  r.use(requireUser(verifyToken), needDb);
  const given = (req, res) => {
    const { rev, data } = req.body || {};
    if (!Number.isInteger(rev) || rev < 0 || !data || typeof data !== 'object' || Array.isArray(data)) return void no(res, 400, 'Nothing to save');
    if (JSON.stringify(data).length > MAX_KEEP) return void no(res, 413, 'This is too much to save');
    return { rev, data };
  };
  const send = (res, done) => res.status(done.ok ? 200 : 409).json(done);

  r.get('/', async (req, res) => {
    const { from, to } = req.query;
    if (!DATE.test(from) || !DATE.test(to)) return no(res, 400, 'Which days?');
    const uid = req.user.sub;
    const [plan, days, me] = await Promise.all([read(Plan, uid), readDays(uid, from, to), standingOf(req.user)]);
    res.json({ plan, days, me });
  });
  r.put('/plan', async (req, res) => {
    const x = given(req, res);
    if (x) send(res, await write(Plan, { id: req.user.sub, uid: req.user.sub, ...x }));
  });
  r.put('/days/:date', async (req, res) => {
    if (!DATE.test(req.params.date)) return no(res, 400, 'Which day?');
    const x = given(req, res);
    if (x) send(res, await write(Day, { id: `${req.user.sub}:${req.params.date}`, uid: req.user.sub, date: req.params.date, ...x }));
  });
  r.get('/sounds', async (req, res) => res.json(await soundsOf(req.user.sub)));
  r.put('/sounds', async (req, res) => res.status(201).json(await addSound(req.user.sub, req)));
  r.delete('/sounds/:id', async (req, res) => ((await dropSound(req.user.sub, req.params.id)) ? res.sendStatus(204) : no(res, 404, 'Not found')));
  r.post('/requests', async (req, res) => {
    const { name, email, batch } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 60) return no(res, 400, 'Write your name, up to 60 characters');
    if (typeof email !== 'string' || email.trim().length > 200 || !EMAIL.test(email.trim())) return no(res, 400, 'Write the email you registered with in S-Turn');
    if (!Number.isInteger(batch) || batch < 1 || batch > 999) return no(res, 400, 'Write your S-Turn batch as a number');
    const uid = req.user.sub;
    const now = await standingOf(req.user);
    if (now.groups.includes(SAMAYAN)) return res.json(now);
    const asked = { name: name.trim(), email: email.trim(), batch };
    // Asking again opens the same request, so nobody can flood the list, and Shaan is written to only once.
    const old = await Request.findOneAndUpdate({ uid, group: SAMAYAN, status: { $ne: 'approved' } }, { $set: { ...asked, note: '', status: 'waiting' } }, { upsert: true }).lean();
    if (old?.status !== 'waiting') tellAdmins({ ...asked, signedIn: req.user.email });
    res.json(await standingOf(req.user));
  });
  return r;
}

/* ---- admins ---- */
export function adminRoutes({ verifyToken }) {
  const r = express.Router();
  r.use(requireUser(verifyToken), needDb, async (req, res, next) => {
    req.person = await personOf(req.user);
    if (!req.person.admin) return no(res, 403, 'Only an admin can do this');
    next();
  });

  r.get('/items', async (req, res) => {
    const rows = await withSources(await Item.find({ gone: null }).sort({ updatedAt: -1 }).lean());
    res.json(rows.map((x) => ({ ...cardOf(x), live: x.live })));
  });
  // The raw item, for editing: file ids, with links beside them for the preview.
  r.get('/items/:id', async (req, res) => {
    const x = await Item.findById(req.params.id).lean();
    if (!x) return no(res, 404, 'Not found');
    const [{ keptBy }] = await withSources([x]);
    const { _id: id, createdAt, updatedAt, __v, addedBy, place, gone, old, ...rest } = x;
    res.json({ id, ...rest, keptBy, links: Object.fromEntries(filesOf(x).map((f) => [f, linkTo(f)])) });
  });
  r.post('/items', async (req, res) => {
    const item = cleanItem(req.body);
    if (item.type === 'sequence') await settleSequence(item.body, req.person.uid);
    // A new one stands last, until the admin moves it.
    const last = await Item.findOne({ area: item.area, gone: null, place: { $gt: 0 } }).sort({ place: -1 }).lean();
    const x = await Item.create({ ...item, place: (last?.place || 0) + 1, addedBy: req.person.uid });
    res.status(201).json({ id: x._id });
  });
  r.put('/items/:id', async (req, res) => {
    const was = await Item.findById(req.params.id).lean();
    if (!was) return no(res, 404, 'Not found');
    const item = cleanItem(req.body);
    if (item.type === 'sequence') await settleSequence(item.body, req.person.uid, was);
    const old = oldFiles(was, item.body);
    await Item.updateOne({ _id: was._id }, { $set: { ...item, ...(old && { old }) } });
    await dropFiles(filesOf(was));
    res.json({ id: was._id });
  });
  // Show or hide, or bring back what was deleted.
  r.patch('/items/:id', async (req, res) => {
    const { live, gone } = req.body || {};
    if (typeof live !== 'boolean' && gone !== false) return no(res, 400, 'Nothing to change');
    const x = await Item.findByIdAndUpdate(req.params.id, { ...(typeof live === 'boolean' && { $set: { live } }), ...(gone === false && { $unset: { gone: 1 } }) });
    return x ? res.sendStatus(204) : no(res, 404, 'Not found');
  });
  r.delete('/items/:id', async (req, res) => {
    const x = await Item.findByIdAndUpdate(req.params.id, { $set: { gone: new Date() } });
    return x ? res.sendStatus(204) : no(res, 404, 'Not found');
  });
  // The order of one shelf. A row is one card: one item, or all the parts of a series.
  r.put('/order', async (req, res) => {
    const { rows } = req.body || {};
    if (!Array.isArray(rows) || !rows.length || rows.length > 1000 || !rows.every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === 'string'))) return no(res, 400, 'Nothing to order');
    await Item.bulkWrite(rows.flatMap((ids, i) => ids.map((id) => ({ updateOne: { filter: { _id: id }, update: { $set: { place: i + 1 } }, timestamps: false } }))));
    res.sendStatus(204);
  });

  r.put('/files', async (req, res) => {
    const f = await saveUpload(req);
    res.status(201).json({ ...f, link: linkTo(f.id) });
  });

  const view = (u) => ({ uid: u._id, name: u.name, email: u.email, admin: !!u.admin, groups: u.groups || [] });
  r.get('/requests', async (req, res) => {
    const rows = await Request.find({ status: 'waiting' }).sort({ updatedAt: 1 }).lean();
    const people = await User.find({ _id: { $in: rows.map((x) => x.uid) } }).lean();
    const by = Object.fromEntries(people.map((u) => [u._id, view(u)]));
    res.json(rows.filter((x) => by[x.uid]).map((x) => ({ id: x._id, name: x.name, email: x.email, batch: x.batch, note: x.note, when: x.updatedAt, person: by[x.uid] })));
  });
  r.post('/requests/:id', async (req, res) => {
    const ok = req.body?.approve;
    if (typeof ok !== 'boolean' || !/^[0-9a-f]{24}$/.test(req.params.id)) return no(res, 400, 'Approve or decline?');
    const x = await Request.findOneAndUpdate({ _id: req.params.id, status: 'waiting' }, { $set: { status: ok ? 'approved' : 'declined', by: req.person.uid } });
    if (!x) return no(res, 404, 'This request was already answered');
    if (ok) await User.updateOne({ _id: x.uid }, { $addToSet: { groups: x.group } });
    res.sendStatus(204);
  });

  r.get('/people', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100) : '';
    const like = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    const rows = await User.find(q ? { $or: [{ email: like }, { name: like }] } : { $or: [{ admin: true }, { 'groups.0': { $exists: true } }] }).sort({ name: 1 }).limit(50).lean();
    res.json(rows.map(view));
  });
  r.patch('/people/:uid', async (req, res) => {
    const { admin, groups } = req.body || {};
    const set = {};
    if (typeof admin === 'boolean') {
      if (req.params.uid === req.person.uid && !admin && !isFirstAdmin(req.user)) return no(res, 400, 'Another admin has to remove you');
      set.admin = admin;
    }
    if (groups !== undefined) {
      if (!Array.isArray(groups) || !groups.every(isGroup)) return no(res, 400, 'That group does not exist');
      set.groups = [...new Set(groups)];
    }
    if (!Object.keys(set).length) return no(res, 400, 'Nothing to change');
    const u = await User.findByIdAndUpdate(req.params.uid, { $set: set }, { returnDocument: 'after' }).lean();
    if (!u) return no(res, 404, 'Not found');
    if (groups) await Request.deleteMany({ uid: u._id, status: 'approved', group: { $nin: groups } });
    res.json(view(u));
  });
  return r;
}
