import { fileURLToPath } from 'node:url';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import { tokenVerifier } from './auth.js';
import { firebaseFromEnv } from './config.js';
import { dbSettled, dbState } from './db.js';
import { journeyRoutes, serveBreath, serveJourney, serveRecording } from './journeys.js';
import { meRoutes, mongoStore } from './me.js';
import { serveMedia } from './media.js';
import { adminRoutes, keepRoutes, libraryRoutes } from './routes.js';
import { plantJourneys } from './starter.js';

const DIST = fileURLToPath(new URL('../client/dist', import.meta.url));

// Other addresses of this site. They send people to the same page on the main one.
const HOME = 'https://trikalay.com';
const OTHER_HOSTS = new Set(['www.trikalay.com', 'trikalay.shaantrik.com']);

// What the browser may load. Firebase sign-in needs a few Google addresses.
const SELF = { 'media-src': ["'self'", 'data:', 'blob:'], 'img-src': ["'self'", 'data:', 'blob:'] };
function security(firebase) {
  const google = firebase && {
    'script-src': ["'self'", 'https://apis.google.com'],
    'connect-src': ["'self'", 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com'],
    'frame-src': [`https://${firebase.authDomain}`],
    'img-src': ["'self'", 'data:', 'blob:', 'https://*.googleusercontent.com'],
  };
  if (firebase?.emulator) {
    google['connect-src'].push(firebase.emulator);
    google['frame-src'].push(firebase.emulator);
  }
  return helmet({
    contentSecurityPolicy: { directives: { ...SELF, ...google } },
    // The Google window has to be able to report back to the page that opened it.
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  });
}

export function createApp({
  dist = DIST,
  firebase = firebaseFromEnv(),
  verifyToken = firebase && tokenVerifier(firebase.projectId),
  store = mongoStore,
} = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    if (OTHER_HOSTS.has(req.hostname)) res.redirect(301, HOME + req.originalUrl);
    else next();
  });
  app.use(security(firebase));
  app.use(compression());
  app.use((req, res, next) => {
    res.set('X-Robots-Tag', 'noindex, nofollow'); // keep the unfinished site out of search
    next();
  });

  app.get('/media/:id', serveMedia);
  app.get('/media/journey/:exp/:sig/:scope/{*file}', serveJourney);
  app.get('/media/breath/:name', serveBreath);
  app.get('/media/recording/:exp/:sig/:scope/:name', serveRecording);
  app.get('/media/:id/:kind', serveMedia);

  const api = express.Router();
  api.put('/journeys/:hash', journeyRoutes(plantJourneys));
  api.use(express.json({ limit: '4mb' })); // a whole book is saved in one go
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.get('/health', (req, res) => res.json({ ok: true, db: dbState() }));
  api.get('/config', (req, res) => res.json({ firebase }));
  api.use(async (req, res, next) => {
    await dbSettled();
    next();
  });
  if (firebase) api.use('/me', meRoutes({ verifyToken, store }));
  if (firebase) {
    api.use('/keep', keepRoutes({ verifyToken }));
    api.use('/admin', adminRoutes({ verifyToken }));
  }
  api.use('/library', libraryRoutes({ verifyToken }));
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
    res.status(status).json({ error: err.expose && status < 500 && !err.type ? err.message : status >= 500 ? 'Something went wrong' : 'Bad request' });
  });
  return app;
}
