import { userInfo } from 'node:os';
import path from 'node:path';
import { createApp } from './app.js';
import { connectDb } from './db.js';

// Settings can also come from trikalay.env in the hosting account's home folder, which is
// outside the website and the repository. Hostinger's own environment variables win over it.
// Not os.homedir(): Hostinger points HOME at a public website folder.
try {
  process.loadEnvFile(path.join(userInfo().homedir, 'trikalay.env'));
  console.log('Settings read from trikalay.env.');
} catch (err) {
  if (err.code !== 'ENOENT') console.error(`trikalay.env could not be read (${err.code}).`);
}

const port = process.env.PORT || 3000;

createApp().listen(port, (err) => {
  if (err) throw err;
  console.log(`Trikalay is running on port ${port}`);
});

// The site opens even when the database is slow or down; /api/health shows its state.
connectDb(process.env.MONGODB_URI);
