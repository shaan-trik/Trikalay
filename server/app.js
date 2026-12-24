import { fileURLToPath } from 'node:url';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import { dbState } from './db.js';

const DIST = fileURLToPath(new URL('../client/dist', import.meta.url));

export function createApp({ dist = DIST } = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(compression());
  app.use((req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, nofollow'); // keep the unfinished site out of search
    next();
  });

  const api = express.Router();
  api.use(express.json({ limit: '1mb' }));
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.get('/health', (req, res) => res.json({ ok: true, db: dbState() }));
  api.use((req, res) => res.status(404).json({ error: 'Not found' }));
  app.use('/api', api);

  // Built files carry a hash in their name, so they can be kept for good.
  app.use('/assets', express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y' }));
  app.use('/assets', (req, res) => res.sendStatus(404));
  app.use(express.static(dist, { index: false }));

  // Every other address is a page of the app.
  app.get('/{*page}', (req, res) => {
    res.sendFile('index.html', { root: dist, headers: { 'Cache-Control': 'no-cache' } });
  });

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Something went wrong' : 'Bad request' });
  });
  return app;
}
