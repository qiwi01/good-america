import { Router } from 'express';
import { query, withTransaction } from '../db/pool.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { isValidAmount, cmpMoney, addMoney, subMoney, normalizeMoney } from '../lib/money.js';
import { supportedCurrencies } from '../lib/fx.js';
import { maybeRunAccrualTick } from '../jobs/interestJob.js';

const router = Router();

// Remember the country/currency the user picks on the website. Amounts stay in
// USD; this only changes how the API writes money into notifications, DMs and
// messages for this account. Declared before the verified-only guard below so
// the preference can be saved as soon as someone signs in.
router.put('/currency', requireAuth, async (req, res, next) => {
  try {
    const requested = String(req.body?.currency || '').toUpperCase();
    if (!supportedCurrencies().includes(requested)) {
      return res.status(400).json({ error: 'Unsupported currency' });
    }
    await query('UPDATE users SET currency = $2, updated_at = now() WHERE id = $1',
      [req.user.id, requested]);
    await audit(req, 'user.currency_changed', 'user', req.user.id, { currency: requested });
    res.json({ currency: requested });
  } catch (err) { next(err); }
});

router.use(requireAuth, requireVerified);

async function cashBalance(userId, client) {
  const q = client ? client.query.bind(client) : query;
  const { rows } = await q(
    `SELECT COALESCE(SUM(CASE WHEN direction = 'credit' THEN amount ELSE -amount END), 0) AS bal
     FROM ledger_entries WHERE user_id = $1 AND status = 'posted'`,
    [userId]
  );
  return normalizeMoney(rows[0].bal);
}

// Portfolio overview: available cash, cost basis, valuations, P&L, counts.
router.get('/summary', async (req, res, next) => {
  try {
    const uid = req.user.id;
    // Same opportunistic accrual catch-up as the investments page.
    await maybeRunAccrualTick();
    const [inv, pending, realized] = await Promise.all([
      query(
        `SELECT i.id, i.principal, i.status,
                o.title AS offering_title, o.slug AS offering_slug,
                COALESCE((SELECT v.value FROM valuations v
                          WHERE v.investment_id = i.id
                          ORDER BY v.valuation_date DESC, v.id DESC LIMIT 1), i.principal)
                  + COALESCE((SELECT SUM(a.amount) FROM interest_accruals a
                          WHERE a.investment_id = i.id), 0) AS latest_value
         FROM investments i JOIN offerings o ON o.id = i.offering_id
         WHERE i.user_id = $1 ORDER BY i.committed_at DESC`,
        [uid]
      ),
      query(
        `SELECT
           (SELECT COUNT(*) FROM deposit_requests WHERE user_id = $1 AND status = 'pending') AS deposits,
           (SELECT COUNT(*) FROM withdrawal_requests WHERE user_id = $1 AND status = 'pending') AS withdrawals,
           (SELECT COUNT(*) FROM support_tickets WHERE user_id = $1 AND status = 'open') AS tickets`,
        [uid]
      ),
      query(
        `SELECT COALESCE(SUM(l.amount) FILTER (WHERE l.direction = 'credit'), 0) -
                COALESCE(SUM(l.amount) FILTER (WHERE l.direction = 'debit' AND l.type = 'investment_commitment'), 0)
                AS gross
         FROM ledger_entries l
         WHERE l.user_id = $1 AND l.status = 'posted'
           AND l.type IN ('investment_commitment')`,
        [uid]
      )
    ]);

    let invested = '0.00';
    let currentValue = '0.00';
    const positions = inv.rows.map((r) => {
      invested = addMoney(invested, normalizeMoney(r.principal));
      currentValue = addMoney(currentValue, normalizeMoney(r.latest_value));
      return {
        id: r.id,
        offeringTitle: r.offering_title,
        offeringSlug: r.offering_slug,
        principal: normalizeMoney(r.principal),
        latestValue: normalizeMoney(r.latest_value),
        unrealizedPnl: subMoney(normalizeMoney(r.latest_value), normalizeMoney(r.principal)),
        status: r.status
      };
    });

    const closed = await query(
      `SELECT COALESCE(SUM(gain), 0) AS gain FROM (
         SELECT (COALESCE((SELECT v.value FROM valuations v
                            WHERE v.investment_id = i.id
                            ORDER BY v.valuation_date DESC, v.id DESC LIMIT 1),
                           i.principal) - i.principal) AS gain
         FROM investments i
         WHERE i.user_id = $1 AND i.status = 'closed'
       ) t`,
      [uid]
    );
    const realizedPnl = normalizeMoney(closed.rows[0].gain);

    res.json({
      cash: await cashBalance(uid),
      amountInvested: invested,
      currentValue,
      unrealizedPnl: subMoney(currentValue, invested),
      realizedPnl,
      pending: {
        deposits: Number(pending.rows[0].deposits),
        withdrawals: Number(pending.rows[0].withdrawals),
        tickets: Number(pending.rows[0].tickets)
      },
      positions
    });
  } catch (err) { next(err); }
});

// Full transaction history — every row is an immutable ledger entry.
router.get('/transactions', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, type, direction, amount, status, reference, memo, created_at
       FROM ledger_entries WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 500`,
      [req.user.id]
    );
    res.json({
      transactions: rows.map((r) => ({
        id: r.id,
        type: r.type,
        direction: r.direction,
        amount: normalizeMoney(r.amount),
        status: r.status,
        reference: r.reference,
        memo: r.memo,
        createdAt: r.created_at
      }))
    });
  } catch (err) { next(err); }
});

router.get('/balance', async (req, res, next) => {
  try {
    res.json({ cash: await cashBalance(req.user.id) });
  } catch (err) { next(err); }
});

// ── Telegram account linking ────────────────────────────────────────────────
// The bot issues a one-time code (/link). The user types that code here on the
// website, which binds their platform account to their Telegram id. One
// Telegram account ↔ one platform user.
router.get('/telegram/link', async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT telegram_id, link_code, linked_at FROM telegram_links WHERE user_id = $1 LIMIT 1',
      [req.user.id]
    );
    if (!rows.length) return res.json({ linked: false, pendingCode: null, telegramId: null });
    const r = rows[0];
    res.json({
      linked: Boolean(r.linked_at),
      pendingCode: r.linked_at ? null : r.link_code,
      telegramId: r.linked_at ? String(r.telegram_id) : null
    });
  } catch (err) { next(err); }
});

// Bind a code (issued by the bot) to the current user.
router.post('/telegram/link', async (req, res, next) => {
  try {
    const code = String(req.body?.code || '').trim().toUpperCase();
    if (code.length < 4) return res.status(400).json({ error: 'Enter the code shown in the Telegram bot' });
    await withTransaction(async (client) => {
      const q = client.query.bind(client);
      // A user can only be linked once; drop any prior link for this user.
      await q('DELETE FROM telegram_links WHERE user_id = $1', [req.user.id]);
      // Claim the outstanding code. Reject codes already used (linked_at set)
      // or codes that don't exist.
      const claimed = await q(
        `UPDATE telegram_links SET user_id = $1, linked_at = now(), link_code = NULL
          WHERE link_code = $2 AND user_id IS NULL RETURNING telegram_id`,
        [req.user.id, code]
      );
      if (!claimed.rows.length) {
        throw Object.assign(new Error('That code is invalid or has already been used'), { status: 400 });
      }
    });
    await audit(req, 'telegram.linked', 'user', req.user.id, {});
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/telegram/unlink', async (req, res, next) => {
  try {
    await query('DELETE FROM telegram_links WHERE user_id = $1', [req.user.id]);
    await audit(req, 'telegram.unlinked', 'user', req.user.id, {});
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
export { cashBalance };

