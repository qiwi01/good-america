import { Router } from 'express';
import { query, withTransaction } from '../db/pool.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { isValidAmount, cmpMoney, normalizeMoney, addMoney, subMoney } from '../lib/money.js';

const router = Router();

// Public catalog: published offerings only.
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, slug, category, title, tagline, operator_name, summary, minimum_amount,
              returns_text, risks, sort_order
       FROM offerings WHERE status = 'published' ORDER BY sort_order, id`
    );
    res.json({ offerings: rows.map((r) => ({ ...r, minimum_amount: normalizeMoney(r.minimum_amount) })) });
  } catch (err) { next(err); }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT * FROM offerings WHERE slug = $1 AND status = 'published'`,
      [req.params.slug]
    );
    if (!rows.length) return res.status(404).json({ error: 'Offering not found' });
    const docs = await query(
      `SELECT id, title, kind, created_at FROM site_documents
       WHERE offering_id = $1 ORDER BY id`,
      [rows[0].id]
    );
    res.json({
      offering: { ...rows[0], minimum_amount: normalizeMoney(rows[0].minimum_amount) },
      documents: docs.rows
    });
  } catch (err) { next(err); }
});

// Commit cash from the user's balance to an offering. Two ledger-affecting
// writes happen atomically: debit cash (investment_commitment) + create the
// investment position at the same principal. Cash never moves without a ledger
// entry, and the balance itself is never stored or edited.
router.post('/:slug/commit', requireAuth, requireVerified, async (req, res, next) => {
  try {
    const { amount } = req.body || {};
    if (!isValidAmount(amount) || cmpMoney(amount, '0.00') <= 0) {
      return res.status(400).json({ error: 'Enter a valid investment amount (e.g. 1000.00)' });
    }
    const off = await query(`SELECT * FROM offerings WHERE slug = $1 AND status = 'published'`,
      [req.params.slug]);
    if (!off.rows.length) return res.status(404).json({ error: 'Offering not found' });
    const offering = off.rows[0];
    if (offering.minimum_amount && cmpMoney(amount, normalizeMoney(offering.minimum_amount)) < 0) {
      return res.status(400).json({
        error: `Minimum investment for this offering is $${normalizeMoney(offering.minimum_amount)}`
      });
    }

    const result = await withTransaction(async (client) => {
      const bal = await client.query(
        `SELECT COALESCE(SUM(CASE WHEN direction='credit' THEN amount ELSE -amount END),0) AS bal
         FROM ledger_entries WHERE user_id=$1 AND status='posted'`, [req.user.id]);
      const balance = normalizeMoney(bal.rows[0].bal);
      if (cmpMoney(amount, balance) > 0) {
        throw Object.assign(new Error(`Insufficient available cash ($${balance}). Fund your account first.`),
          { status: 400 });
      }
      const inv = await client.query(
        `INSERT INTO investments (user_id, offering_id, principal)
         VALUES ($1,$2,$3) RETURNING *`,
        [req.user.id, offering.id, amount]
      );
      await client.query(
        `INSERT INTO ledger_entries (user_id, type, direction, amount, reference, memo, created_by)
         VALUES ($1,'investment_commitment','debit',$2,$3,$4,$1)`,
        [req.user.id, amount, `investment:${inv.rows[0].id}`,
         `Investment in ${offering.title}`]
      );
      return inv.rows[0];
    });

    await query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1,'Investment confirmed',$2)`,
      [req.user.id, `Your $${amount} commitment to ${offering.title} has been recorded.`]
    );
    await audit(req, 'investment.commit', 'investment', result.id, { offering: offering.slug, amount });
    res.status(201).json({ investment: { ...result, principal: normalizeMoney(result.principal) } });
  } catch (err) { next(err); }
});

// Positions with latest valuation.
router.get('/positions/all', requireAuth, requireVerified, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT i.id, i.principal, i.status, i.committed_at, i.closed_at,
              o.title AS offering_title, o.slug AS offering_slug,
              o.category,
              COALESCE((SELECT v.value FROM valuations v WHERE v.investment_id = i.id
                        ORDER BY v.valuation_date DESC, v.id DESC LIMIT 1), i.principal) AS latest_value
       FROM investments i JOIN offerings o ON o.id = i.offering_id
       WHERE i.user_id = $1 ORDER BY i.committed_at DESC`,
      [req.user.id]
    );
    res.json({
      positions: rows.map((r) => ({
        ...r,
        principal: normalizeMoney(r.principal),
        latest_value: normalizeMoney(r.latest_value),
        unrealized_pnl: subMoney(normalizeMoney(r.latest_value), normalizeMoney(r.principal))
      }))
    });
  } catch (err) { next(err); }
});

export default router;
