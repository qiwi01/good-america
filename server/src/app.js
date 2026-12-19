import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

import { query } from './db/pool.js';
import authRoutes from './routes/auth.js';
import accountRoutes from './routes/account.js';
import fundingRoutes from './routes/funding.js';
import loanRoutes from './routes/loans.js';
import investmentRoutes from './routes/investments.js';
import adminRoutes from './routes/admin.js';
import supportRoutes from './routes/support.js';
import cronRoutes from './routes/cron.js';

const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));
// 12mb: payment proof / gift-card images arrive as base64 data URLs in JSON.
app.use(express.json({ limit: '12mb' }));
app.use(cookieParser());

app.use('/api', rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false
}));

// Log slow endpoints so a sluggish query is visible in the host's logs instead
// of only showing up as "the app feels slow".
app.use((req, res, next) => {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    if (ms > 500 || process.env.LOG_REQUESTS === 'true') {
      console.log(`[api] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(0)}ms`);
    }
  });
  next();
});

// Diagnostic health check: also probes the database so deploy-time problems
// (missing DATABASE_URL, unreachable host, or un-run migrations) are visible
// at a glance instead of surfacing as opaque 500s on real routes.
app.get('/api/health', async (req, res) => {
  const base = { ok: true, service: 'good-america-law-firm' };
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({
      ...base, ok: false, db: 'DATABASE_URL is not set on this environment'
    });
  }
  try {
    const { rows } = await query('SELECT COUNT(*)::int AS n FROM offerings');
    return res.json({ ...base, db: 'ok', offerings: rows[0].n });
  } catch (err) {
    return res.status(503).json({
      ...base, ok: false,
      db: 'unreachable or un-migrated',
      detail: String(err.message || err).slice(0, 200)
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/account', accountRoutes);
app.use('/api/funding', fundingRoutes);
app.use('/api/loans', loanRoutes);
app.use('/api/investments', investmentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/support', supportRoutes);
// Vercel Cron target — secured by CRON_SECRET, no session cookie involved.
app.use('/api/cron', cronRoutes);

app.use((req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
});

export default app;
