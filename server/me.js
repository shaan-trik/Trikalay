import express from 'express';
import { requireUser } from './auth.js';
import { dbState } from './db.js';
import * as mongoUsers from './users.js';

const FRESH_SIGN_IN_SEC = 5 * 60;

export const mongoStore = { ...mongoUsers, ready: () => dbState() === 'connected' };

export function meRoutes({ verifyToken, store }) {
  const router = express.Router();
  router.use(requireUser(verifyToken));
  router.use((req, res, next) => {
    if (store.ready()) return next();
    res.status(503).json({ error: 'The database is not reachable right now' });
  });

  router.put('/', async (req, res) => {
    const given = req.body?.name;
    if (given !== undefined && (typeof given !== 'string' || !given.trim() || given.trim().length > 60)) {
      return res.status(400).json({ error: 'A name needs 1 to 60 characters' });
    }
    const { sub: uid, email = '', name: tokenName } = req.user;
    const fallbackName = (tokenName || email.split('@')[0] || 'Sadhak').slice(0, 60);
    res.json(await store.saveUser({ uid, email, name: given?.trim(), fallbackName }));
  });

  // Deleting asks for a sign-in within the last 5 minutes, so an open, unattended phone is not enough.
  router.delete('/', async (req, res) => {
    if (Date.now() / 1000 - req.user.auth_time > FRESH_SIGN_IN_SEC) {
      return res.status(403).json({ error: 'Please confirm it is you first' });
    }
    await store.deleteUser(req.user.sub);
    res.sendStatus(204);
  });
  return router;
}
