import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair } from 'jose';
import { createApp } from '../app.js';
import { tokenVerifier } from '../auth.js';
import { firebaseFromEnv } from '../config.js';

const PROJECT = 'trikalay-test';
const now = () => Math.floor(Date.now() / 1000);
let server, base, good, other, people, ready;

const store = {
  ready: () => ready,
  async saveUser({ uid, email, name, fallbackName }) {
    const doc = { name: name || people.get(uid)?.name || fallbackName, email };
    people.set(uid, doc);
    return doc;
  },
  async deleteUser(uid) {
    people.delete(uid);
  },
};

function token({ key = good.privateKey, iss = PROJECT, aud = PROJECT, exp = now() + 3600, authTime = now(), sub = 'u1', ...claims } = {}) {
  return new SignJWT({ email: 'asha@example.com', auth_time: authTime, ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(`https://securetoken.google.com/${iss}`)
    .setAudience(aud).setSubject(sub).setIssuedAt().setExpirationTime(exp)
    .sign(key);
}
const me = (method, t, body) =>
  fetch(`${base}/api/me`, {
    method,
    headers: { ...(t && { Authorization: `Bearer ${t}` }), 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });

before(async () => {
  [good, other] = await Promise.all([generateKeyPair('RS256'), generateKeyPair('RS256')]);
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(good.publicKey)), kid: 'k1', alg: 'RS256' }] });
  const firebase = firebaseFromEnv({ FIREBASE_PROJECT_ID: PROJECT, FIREBASE_API_KEY: 'web-key' });
  server = createApp({ firebase, store, verifyToken: tokenVerifier(PROJECT, keys) }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}`;
});
beforeEach(() => {
  people = new Map();
  ready = true;
});
after(() => server.close());

test('a first visit makes the account, later ones keep the name', async () => {
  const first = await me('PUT', await token({ name: 'Asha' }));
  assert.equal(first.status, 200);
  assert.equal((await first.json()).name, 'Asha');
  await me('PUT', await token(), { name: '  Asha Devi ' });
  assert.equal((await (await me('PUT', await token({ name: 'Asha' }))).json()).name, 'Asha Devi');
});

test('without a name, the start of the email is used', async () => {
  assert.equal((await (await me('PUT', await token())).json()).name, 'asha');
});

test('tokens that are missing, forged, expired or for another project are refused', async () => {
  const bad = {
    missing: undefined,
    nonsense: 'abc',
    forged: await token({ key: other.privateKey }),
    expired: await token({ exp: now() - 60 }),
    'other project': await token({ iss: 'evil', aud: 'evil' }),
    'other audience': await token({ aud: 'evil' }),
    unsigned: `${btoa('{"alg":"none"}')}.${btoa(JSON.stringify({ sub: 'u1' }))}.`.replaceAll('=', ''),
  };
  for (const [why, t] of Object.entries(bad)) assert.equal((await me('PUT', t)).status, 401, why);
  assert.equal(people.size, 0);
});

test('bad names are refused', async () => {
  const t = await token();
  for (const name of ['', '   ', 'x'.repeat(61), 5, null, { $gt: '' }]) {
    assert.equal((await me('PUT', t, { name })).status, 400, JSON.stringify(name));
  }
});

test('deleting needs a fresh sign-in and removes only that person', async () => {
  await me('PUT', await token({ sub: 'u1' }));
  await me('PUT', await token({ sub: 'u2' }));
  assert.equal((await me('DELETE', await token({ sub: 'u1', authTime: now() - 3600 }))).status, 403);
  assert.equal(people.size, 2);
  assert.equal((await me('DELETE', await token({ sub: 'u1' }))).status, 204);
  assert.deepEqual([...people.keys()], ['u2']);
});

test('a database that is away gives 503', async () => {
  ready = false;
  assert.equal((await me('PUT', await token())).status, 503);
});

test('if Google’s keys cannot be fetched, the person is not told to sign in again', async () => {
  const verifyToken = async () => { throw new TypeError('fetch failed'); };
  const app = createApp({ firebase: { projectId: 'p', apiKey: 'k', authDomain: 'p.firebaseapp.com' }, store, verifyToken });
  const s = app.listen(0);
  await new Promise((r) => s.once('listening', r));
  const r = await fetch(`http://localhost:${s.address().port}/api/me`, { method: 'PUT', headers: { Authorization: 'Bearer x' } });
  s.close();
  assert.equal(r.status, 503);
});

test('without Firebase settings, sign-in is closed and nothing breaks', async () => {
  assert.equal(firebaseFromEnv({}), null);
  const s = createApp({ firebase: null, store }).listen(0);
  await new Promise((r) => s.once('listening', r));
  const u = `http://localhost:${s.address().port}`;
  assert.deepEqual(await (await fetch(`${u}/api/config`)).json(), { firebase: null });
  assert.equal((await fetch(`${u}/api/me`, { method: 'PUT' })).status, 404);
  s.close();
});
