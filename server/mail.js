// Tells the admins by email that someone asks to be opened as an S-Turn Samayan.
// Without MAIL_USER and MAIL_PASSWORD in the private settings nothing is sent, and the request still waits in Admin.
import nodemailer from 'nodemailer';

const line = (s) => String(s).replace(/\s+/g, ' ').trim();

export function requestMail({ name, email, batch, signedIn }, env = process.env) {
  const same = email.toLowerCase() === (signedIn || '').toLowerCase();
  return {
    from: { name: 'Trikalay', address: env.MAIL_USER },
    to: env.MAIL_TO || env.ADMIN_EMAILS,
    // The reply goes to the S-Turn email, so only the real owner of that address can answer.
    replyTo: { name: line(name), address: email },
    subject: `${line(name)}, S-Turn batch ${batch}, asks to be a Samayan on Trikalay`,
    text: [
      `Name: ${line(name)}`,
      `S-Turn email: ${email}`,
      `S-Turn batch: ${batch}`,
      same ? 'They sign in with the same email.' : `Look closely: they sign in with another email, ${signedIn || 'none'}.`,
      '',
      'You know them? Approve here: https://trikalay.com/admin/requests',
      'You don’t? Reply to this email. Your reply goes to their S-Turn email.',
    ].join('\n'),
  };
}

export const mailOn = (env = process.env) => !!(env.MAIL_USER && env.MAIL_PASSWORD && (env.MAIL_TO || env.ADMIN_EMAILS));

let post = null;
export async function tellAdmins(request) {
  if (!mailOn()) return;
  post ||= nodemailer.createTransport({
    host: process.env.MAIL_HOST || 'smtp.gmail.com', port: 465, secure: true, connectionTimeout: 15_000,
    // Google shows an app password in four groups; the spaces are not part of it.
    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASSWORD.replace(/\s/g, '') },
  });
  try {
    await post.sendMail(requestMail(request));
  } catch (err) {
    // Only the code: the message can hold addresses.
    console.error(`The email about a request was not sent (${err.code || err.name}).`);
  }
}
