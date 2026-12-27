import mongoose from 'mongoose';
import { nameDharana, plantLater, plantStarter } from './starter.js';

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
    plantStarter().then(plantLater).then(nameDharana).catch((err) => console.error(`The first library could not be added (${err.name}).`));
  } catch (err) {
    // Only the error's name: its message can contain the connection details.
    console.error(`Database connection failed (${err.name}). Trying again in 30 s.`);
    setTimeout(() => connectDb(uri), RETRY_MS).unref();
  }
}

export function dbState() {
  if (!configured) return 'not configured';
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}
