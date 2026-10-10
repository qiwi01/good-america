import dotenv from 'dotenv';
dotenv.config();

import app from './app.js';
import { startInterestJob } from './jobs/interestJob.js';

const port = process.env.PORT || 4000;

app.listen(port, () => {
  console.log(`Good America Law Firm API listening on http://localhost:${port}`);
  // Hourly interest accrual. On Vercel each function invocation is short-lived,
  // so this covers local/long-running deploys; a cron trigger should call the
  // same runAccrualTick() for serverless hosting.
  startInterestJob();
});

