import { Router } from 'express';
import { runAccrualTick } from '../jobs/interestJob.js';

const router = Router();

/**
 * Scheduled caller for the hourly interest accrual.
 * Vercel Cron invokes GET /api/cron/interest with `Authorization: Bearer $CRON_SECRET`
 * (the header Vercel adds automatically when CRON_SECRET is set on the project).
 * The accrual itself is idempotent (unique period key + ON CONFLICT DO NOTHING),
 * so cron and the read-triggered catch-up can never double-post an hour.
 */
router.get('/interest', async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  if (!secret || auth !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const rowsWritten = await runAccrualTick();
    res.json({ ok: true, rowsWritten });
  } catch (err) {
    console.error('[cron] interest tick failed:', err.message);
    res.status(500).json({ error: 'Interest tick failed' });
  }
});

export default router;
