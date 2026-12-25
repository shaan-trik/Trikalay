// A person's own recordings and music for their sequences. Only they can see or play them.
import mongoose from 'mongoose';
import { isFile, linkTo, removeFile, saveUpload } from './media.js';

export const ROOM = 500 * 1024 * 1024; // for each person

export const Sound = mongoose.model(
  'Sound',
  new mongoose.Schema({ _id: String, uid: { type: String, index: true }, name: String, sec: Number, size: Number }, { timestamps: true }),
);

const refuse = (status, message) => Object.assign(new Error(message), { status, expose: true });
const used = (rows) => rows.reduce((a, x) => a + x.size, 0);
const full = () => refuse(413, 'Your audio space is full. Delete a recording you no longer use, then try again.');
const view = (x) => ({ id: x._id, name: x.name, sec: x.sec, size: x.size, link: linkTo(x._id) });

export async function soundsOf(uid) {
  const rows = await Sound.find({ uid }).sort({ createdAt: -1 }).lean();
  return { files: rows.map(view), used: used(rows), room: ROOM };
}
export async function addSound(uid, req, room = ROOM) {
  const name = String(req.query.name || '').trim().slice(0, 120) || 'My audio';
  const sec = Math.round(Number(req.query.sec));
  if (!(sec >= 1 && sec <= 86400)) throw refuse(400, 'The length of this audio could not be read');
  const before = used(await Sound.find({ uid }).lean());
  if (before + Number(req.headers['content-length'] || 0) > room) throw full();
  const { id, size } = await saveUpload(req);
  const keep = async () => {
    if (/\.(jpg|png|webp)$/.test(id)) throw refuse(415, 'Use an MP3, M4A, OGG or WAV file');
    await Sound.create({ _id: id, uid, name, sec, size });
    // Counted again, because two uploads can run at the same time.
    if (used(await Sound.find({ uid }).lean()) > room) throw full();
  };
  try {
    await keep();
  } catch (err) {
    await Sound.deleteOne({ _id: id });
    await removeFile(id);
    throw err;
  }
  return view({ _id: id, name, sec, size });
}
export async function dropSound(uid, id) {
  if (!isFile(id)) return false;
  const x = await Sound.findOneAndDelete({ _id: id, uid }).lean();
  if (x) await removeFile(id);
  return !!x;
}
export async function dropSounds(uid) {
  for (const x of await Sound.find({ uid }).lean()) await dropSound(uid, x._id);
}
