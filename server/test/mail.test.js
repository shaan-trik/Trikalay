import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mailOn, requestMail } from '../mail.js';

const env = { MAIL_USER: 'site@example.com', MAIL_PASSWORD: 'x', ADMIN_EMAILS: 'boss@example.com' };
const asked = { name: 'Asha\nBcc: x@y.z', email: 'asha@sturn.example', batch: 3, signedIn: 'asha@example.com' };

test('the email about a request answers to the S-Turn address and flags another sign-in email', () => {
  const m = requestMail(asked, env);
  assert.deepEqual([m.to, m.replyTo.address, m.from.address], ['boss@example.com', 'asha@sturn.example', 'site@example.com']);
  assert.ok(!/\n/.test(m.subject + m.replyTo.name));
  assert.match(m.text, /batch: 3/);
  assert.match(m.text, /another email, asha@example\.com/);
  assert.match(requestMail({ ...asked, signedIn: 'Asha@sturn.example' }, env).text, /same email/);
});

test('without the mail settings nothing is sent', () => {
  assert.equal(mailOn({ ADMIN_EMAILS: 'boss@example.com' }), false);
  assert.equal(mailOn(env), true);
});
