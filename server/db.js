import mongoose from 'mongoose';
import { clearGone } from './library.js';
import { nameDharana, nameMatra, plantJourneys, plantLater, plantStarter } from './starter.js';

const RETRY_MS = 30_000;
let configured = false;

// Fail at once instead of holding requests while the database is away.
mongoose.set('bufferCommands', false);

export async function connectDb(uri) {
  if (!uri) {
    console.log('MONGODB_URI is not set, so nothing is saved yet.');
    return;
  }
  configured = true;
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
    console.log('Database connected.');
    plantStarter().then(plantLater).then(nameDharana).then(nameMatra).then(plantJourneys).then(() => clearGone()).catch((err) => console.error(`The first library could not be added (${err.name}).`));
  } catch (err) {
    // Only the error's name: its message can contain the connection details.
    console.error(`Database connection failed (${err.name}). Trying again in 30 s.`);
    setTimeout(() => connectDb(uri), RETRY_MS).unref();
  }
}

// The host puts the site to sleep when nobody visits. The first visitor wakes it, and waits here for the database
// instead of being told that it is not reachable.
export async function dbSettled(ms = 8000) {
  if (mongoose.connection.readyState !== 2) return;
  let timer;
  const late = new Promise((done) => (timer = setTimeout(done, ms)));
  await Promise.race([mongoose.connection.asPromise().catch(() => {}), late]);
  clearTimeout(timer);
}

export function dbState() {
  if (!configured) return 'not configured';
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}
