import { createApp } from './app.js';
import { connectDb } from './db.js';

const port = process.env.PORT || 3000;

createApp().listen(port, (err) => {
  if (err) throw err;
  console.log(`Trikalay is running on port ${port}`);
});

// The site opens even when the database is slow or down; /api/health shows its state.
connectDb(process.env.MONGODB_URI);
