import mongoose from 'mongoose';
import { dropSounds } from './mine.js';

export const User = mongoose.model(
  'User',
  new mongoose.Schema(
    {
      _id: String, // the Firebase user id
      name: { type: String, required: true, maxlength: 60 },
      email: String,
      admin: Boolean,
      groups: [String], // private groups confirmed for this person
    },
    { timestamps: true },
  ),
);

// Finds the person's account, making it on their first visit. A given name replaces the old one.
export async function saveUser({ uid, email, name, fallbackName }) {
  const set = { email, ...(name && { name }) };
  const update = { $set: set, ...(!name && { $setOnInsert: { name: fallbackName } }) };
  const options = { upsert: true, returnDocument: 'after', runValidators: true };
  const run = () => User.findByIdAndUpdate(uid, update, options).lean();
  // Two first visits at the same moment: the second finds the account the first one made.
  const doc = await run().catch((err) => (err.code === 11000 ? run() : Promise.reject(err)));
  return { name: doc.name, email: doc.email, since: doc.createdAt };
}

// Removes everything we keep about a person. New collections must be added here.
export async function deleteUser(uid) {
  const { Plan, Day, Request } = mongoose.models;
  await Promise.all([Plan, Day, Request].map((m) => m?.deleteMany({ uid })));
  await dropSounds(uid);
  await User.deleteOne({ _id: uid });
}
