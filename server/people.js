// Who a person is here: which private groups are confirmed for them, and whether they are an admin.
import mongoose from 'mongoose';
import { User } from './users.js';

export const Request = mongoose.model(
  'Request',
  new mongoose.Schema(
    { uid: { type: String, index: true }, group: String, note: String, name: String, email: String, batch: Number, status: { type: String, default: 'waiting' }, by: String },
    { timestamps: true },
  ),
);

// The first admins are named in the private settings file. They can add others from the site.
const firstAdmins = () => (process.env.ADMIN_EMAILS || '').toLowerCase().split(/[\s,]+/).filter(Boolean);
export const isFirstAdmin = (token) => token.email_verified === true && firstAdmins().includes((token.email || '').toLowerCase());

export async function personOf(token) {
  const u = await User.findById(token.sub).lean();
  return { uid: token.sub, admin: isFirstAdmin(token) || !!u?.admin, groups: u?.groups || [] };
}
export async function standingOf(token) {
  const [p, asked] = await Promise.all([personOf(token), Request.find({ uid: token.sub }).sort({ createdAt: 1 }).lean()]);
  const waiting = p.admin ? await Request.countDocuments({ status: 'waiting' }) : 0;
  return { ...p, requests: Object.fromEntries(asked.map((r) => [r.group, r.status])), ...(p.admin && { waiting }) };
}
