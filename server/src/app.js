import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';

import authRoutes from './routes/auth.js';
import accountRoutes from './routes/account.js';
import fundingRoutes from './routes/funding.js';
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

app.get('/api/health', (req, res) => res.json({ ok: true, service: 'good-america-law-firm' }));

app.use('/api/auth', authRoutes);
app.use('/api/account', accountRoutes);
app.use('/api/funding', fundingRoutes);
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
