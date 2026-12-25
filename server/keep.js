// What a person keeps: their plan, and one record for each day.
// Kept as text so it comes back exactly as saved. `rev` stops an old open tab from overwriting newer work.
import mongoose from 'mongoose';

const shape = { _id: String, uid: { type: String, index: true }, date: String, rev: { type: Number, default: 0 }, data: String };
export const Plan = mongoose.model('Plan', new mongoose.Schema(shape, { timestamps: true }));
export const Day = mongoose.model('Day', new mongoose.Schema(shape, { timestamps: true }));

const out = (d) => (d ? { rev: d.rev, data: JSON.parse(d.data) } : { rev: 0, data: null });
export const read = async (Model, id) => out(await Model.findById(id).lean());

// Saves only on top of the copy the person was looking at. Gives back { ok, rev, data }.
export async function write(Model, { id, uid, date, rev, data }) {
  const next = { uid, date, rev: rev + 1, data: JSON.stringify(data) };
  if (rev === 0) {
    try {
      await Model.create({ _id: id, ...next });
      return { ok: true, rev: 1 };
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  } else {
    const done = await Model.updateOne({ _id: id, rev }, { $set: next });
    if (done.matchedCount) return { ok: true, rev: rev + 1 };
  }
  return { ok: false, ...(await read(Model, id)) };
}
export async function readDays(uid, from, to) {
  const rows = await Day.find({ uid, date: { $gte: from, $lte: to } }).lean();
  return Object.fromEntries(rows.map((r) => [r.date, out(r)]));
}
