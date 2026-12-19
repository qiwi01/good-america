import dotenv from 'dotenv';
dotenv.config();

import app from './app.js';
import { startInterestJob } from './jobs/interestJob.js';

const port = process.env.PORT || 4000;

// Serverless platforms (Vercel) must never start a background interval: the
// process is expected to finish after each response, and a live timer keeps the
// invocation open so requests hang until the platform times them out. There the
// accrual runs from the /api/cron/interest route (see vercel.json) instead.
const serverless = Boolean(process.env.VERCEL) || process.env.SERVERLESS === 'true';

app.listen(port, () => {
  console.log(`Good America Law Firm API listening on http://localhost:${port}`);
  if (serverless) {
    console.log('[interest] background timer disabled (serverless) — use /api/cron/interest');
  } else {
    startInterestJob();
  }
});

