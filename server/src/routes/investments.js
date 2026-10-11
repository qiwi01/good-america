import { Router } from 'express';
import { query, withTransaction } from '../db/pool.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { isValidAmount, cmpMoney, normalizeMoney, addMoney } from '../lib/money.js';
import { effectiveRateBps, projectValue } from '../lib/rates.js';
import { maybeRunAccrualTick } from '../jobs/interestJob.js';

const router = Router();

const FUNDING_METHODS = ['crypto', 'zelle', 'venmo', 'debit_card', 'gift_card'];

const PLAN_COLUMNS = 'id, slug, title, tagline, summary, category, minimum_amount, max_amount,' +
  ' annual_rate_bps, min_term_months, max_term_months';

function shapePlan(r) {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    tagline: r.tagline,
    summary: r.summary,
    sector: r.category,
    minAmount: normalizeMoney(r.minimum_amount),
    maxAmount: r.max_amount ? normalizeMoney(r.max_amount) : null,
    rate: (Number(r.annual_rate_bps) / 100).toFixed(2),
    minTermMonths: r.min_term_months || 2,
    maxTermMonths: r.max_term_months || 60
  };
}

function loadPlan(slug) {
  return query(
    'SELECT ' + PLAN_COLUMNS + ' FROM offerings WHERE slug = $1 AND status = $2',
    [String(slug), 'published']
  );
}

// Public catalog: the three published plans.
router.get('/', async (req, res, next) => {
  try {
    const result = await query(
      'SELECT ' + PLAN_COLUMNS + ' FROM offerings WHERE status = $1 ORDER BY sort_order, id',
      ['published']
    );
    res.json({ plans: result.rows.map(shapePlan) });
  } catch (err) { next(err); }
});

// Projection: amount + term -> projected total. Read-only, no side effects.
// Declared before '/:slug' so Express does not treat "quote" as a plan slug.
router.get('/quote', async (req, res, next) => {
  try {
    const slug = req.query.slug;
    const amount = String(req.query.amount);
    const months = Number(req.query.months);

    const found = await loadPlan(slug);
    if (!found.rows.length) return res.status(404).json({ error: 'Plan not found' });
    const plan = found.rows[0];

    if (!isValidAmount(amount)) {
      return res.status(400).json({ error: 'Enter a valid amount, for example 500.00' });
    }
    const min = normalizeMoney(plan.minimum_amount);
    const max = plan.max_amount ? normalizeMoney(plan.max_amount) : null;
    if (cmpMoney(amount, min) < 0) {
      return res.status(400).json({ error: 'Minimum for the ' + plan.title + ' plan is $' + min });
    }
    if (max && cmpMoney(amount, max) > 0) {
      return res.status(400).json({ error: 'Maximum for the ' + plan.title + ' plan is $' + max });
    }

    const minM = plan.min_term_months || 2;
    const maxM = plan.max_term_months || 60;
    if (!Number.isInteger(months) || months < minM || months > maxM) {
      return res.status(400).json({ error: 'Term must be between ' + minM + ' and ' + maxM + ' months' });
    }

    const projection = projectValue(amount, effectiveRateBps(plan.annual_rate_bps), months);
    res.json({
      plan: plan.title,
      slug: plan.slug,
      amount: projection.principal,
      months: months,
      baseRate: (Number(plan.annual_rate_bps) / 100).toFixed(2),
      effectiveRate: projection.effectiveRate,
      projectedTotal: projection.total,
      projectedInterest: projection.interest
    });
  } catch (err) { next(err); }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const result = await loadPlan(req.params.slug);
    if (!result.rows.length) return res.status(404).json({ error: 'Plan not found' });
    res.json({ plan: shapePlan(result.rows[0]) });
  } catch (err) { next(err); }
});

// Add money to an existing position: records a deposit request earmarked to the
// plan. Principal only increases once an admin confirms the deposit.
router.post('/positions/:id/top-up', requireAuth, requireVerified, async (req, res, next) => {
  try {
    const method = req.body.method;
    const reference = req.body.reference;
    const amount = String(req.body.amount);
    const giftCardType = req.body.giftCardType;
    const image = req.body.image;
    const GIFT_CARD_TYPES = ['apple', 'amazon', 'razergold', 'google'];

    if (!FUNDING_METHODS.includes(method)) {
      return res.status(400).json({ error: 'Invalid funding method' });
    }
    if (method === 'debit_card') {
      return res.status(503).json({ error: 'Server is unavailable for now.' });
    }
    if (!reference || String(reference).trim().length < 4) {
      return res.status(400).json({ error: 'Payment reference or transaction ID is required' });
    }
    if (!isValidAmount(amount) || cmpMoney(amount, '0.00') <= 0) {
      return res.status(400).json({ error: 'Enter a valid amount, for example 500.00' });
    }
    if (method === 'gift_card' && !GIFT_CARD_TYPES.includes(String(giftCardType || '').toLowerCase())) {
      return res.status(400).json({ error: 'Choose a gift card type: Apple, Amazon, RazerGold or Google' });
    }
    // Optional proof image (payment receipt / gift card photo) as a data URL.
    let imageData = null;
    let imageMime = null;
    if (image) {
      const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(image));
      if (!match) return res.status(400).json({ error: 'Unsupported image — use a JPEG, PNG or WebP photo' });
      if (match[2].length > 8_000_000) {
        return res.status(400).json({ error: 'Image is too large — maximum 6 MB' });
      }
      imageMime = match[1].replace('jpg', 'jpeg');
      imageData = String(image);
    }

    const found = await query(
      'SELECT i.id, i.principal, i.offering_id, i.term_months, i.rate_bps,' +
      ' o.title AS offering_title, o.max_amount' +
      ' FROM investments i JOIN offerings o ON o.id = i.offering_id' +
      ' WHERE i.id = $1 AND i.user_id = $2 AND i.status IN ($3, $4)',
      [req.params.id, req.user.id, 'pending', 'active']
    );
    if (!found.rows.length) return res.status(404).json({ error: 'Position not found' });
    const pos = found.rows[0];

    const newTotal = addMoney(normalizeMoney(pos.principal), amount);
    if (pos.max_amount && cmpMoney(newTotal, normalizeMoney(pos.max_amount)) > 0) {
      return res.status(400).json({
        error: 'That would exceed the ' + pos.offering_title +
          ' plan maximum of $' + normalizeMoney(pos.max_amount)
      });
    }

    const inserted = await withTransaction(async (client) => {
      const r = await client.query(
        'INSERT INTO deposit_requests' +
        ' (user_id, method, amount, reference, offering_id, term_months, rate_bps, top_up_for, gift_card_type)' +
        ' VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id',
        [req.user.id, method, amount, String(reference).trim(),
          pos.offering_id, pos.term_months, pos.rate_bps, pos.id,
          method === 'gift_card' ? String(giftCardType).toLowerCase() : null]
      );
      if (imageData) {
        await client.query(
          `INSERT INTO deposit_attachments (deposit_id, mime, data) VALUES ($1,$2,$3)`,
          [r.rows[0].id, imageMime, imageData]
        );
      }
      return r;
    });

    await query(
      'INSERT INTO notifications (user_id, title, body) VALUES ($1,$2,$3)',
      [req.user.id, 'Top-up awaiting confirmation',
        'Your $' + amount + ' top-up for ' + pos.offering_title + ' is waiting for confirmation.']
    );
    await audit(req, 'investment.top_up_requested', 'investment', pos.id, { amount, method });
    res.status(201).json({ depositId: inserted.rows[0].id, amount: amount });
  } catch (err) { next(err); }
});

// The user's positions with accrued interest and current value.
router.get('/positions/all', requireAuth, requireVerified, async (req, res, next) => {
  try {
    // Opportunistic catch-up: even without the cron firing (e.g. between daily
    // scheduled runs on Vercel's Hobby plan), a viewer always sees fresh growth.
    await maybeRunAccrualTick();

    const result = await query(
      'SELECT i.id, i.principal, i.status, i.committed_at, i.live_at, i.closed_at,' +
      ' i.term_months, i.rate_bps, i.last_accrual_at,' +
      ' o.title AS offering_title, o.slug AS offering_slug,' +
      ' COALESCE((SELECT SUM(amount) FROM interest_accruals' +
      ' WHERE investment_id = i.id), 0) AS accrued' +
      ' FROM investments i JOIN offerings o ON o.id = i.offering_id' +
      ' WHERE i.user_id = $1 ORDER BY i.committed_at DESC',
      [req.user.id]
    );

    const positions = result.rows.map((r) => {
      const principal = normalizeMoney(r.principal);
      const accrued = normalizeMoney(r.accrued);
      const months = r.term_months || 2;
      // rate_bps was locked to the EFFECTIVE rate at deposit time, so it is
      // used directly — re-applying the term bonus would double-count it.
      const projection = projectValue(principal, r.rate_bps, months);
      return {
        id: r.id,
        offeringTitle: r.offering_title,
        offeringSlug: r.offering_slug,
        principal: principal,
        accrued: accrued,
        currentValue: addMoney(principal, accrued),
        unrealizedPnl: accrued,
        status: r.status,
        isLive: r.status === 'active',
        termMonths: r.term_months,
        rateBps: r.rate_bps,
        effectiveRate: projection.effectiveRate,
        projectedTotal: projection.total,
        committedAt: r.committed_at,
        liveAt: r.live_at,
        lastAccrualAt: r.last_accrual_at,
        closedAt: r.closed_at
      };
    });

    res.json({ positions: positions });
  } catch (err) { next(err); }
});

export default router;

