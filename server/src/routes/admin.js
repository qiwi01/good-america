import { Router } from 'express';
import { query, withTransaction } from '../db/pool.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { normalizeMoney, cmpMoney } from '../lib/money.js';

const router = Router();
router.use(requireAuth, requireRole('admin', 'compliance'));

// Confirming a deposit is the ONLY way cash is credited: it writes a
// 'deposit' credit ledger entry inside the same transaction that marks the
// request confirmed. Balances are never edited directly.
router.post('/deposits/:id/confirm', async (req, res, next) => {
  try {
    const deposit = await query('SELECT * FROM deposit_requests WHERE id = $1', [req.params.id]);
    if (!deposit.rows.length) return res.status(404).json({ error: 'Deposit not found' });
    if (deposit.rows[0].status !== 'pending') return res.status(400).json({ error: 'Deposit already reviewed' });
    const d = deposit.rows[0];

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE deposit_requests SET status='confirmed', reviewed_by=$2, reviewed_at=now() WHERE id=$1`,
        [d.id, req.user.id]
      );
      await client.query(
        `INSERT INTO ledger_entries (user_id, type, direction, amount, reference, memo, created_by)
         VALUES ($1,'deposit','credit',$2,$3,$4,$5)`,
        [d.user_id, d.amount, `deposit:${d.id}`, `Deposit confirmed (${d.method})`, req.user.id]
      );
    });
    await query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1,'Deposit confirmed',$2)`,
      [d.user_id, `Your $${normalizeMoney(d.amount)} ${d.method} deposit has been confirmed and is available to invest.`]
    );
    await audit(req, 'deposit.confirmed', 'deposit', d.id, { amount: normalizeMoney(d.amount), method: d.method });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/deposits/:id/reject', async (req, res, next) => {
  try {
    const deposit = await query('SELECT * FROM deposit_requests WHERE id = $1', [req.params.id]);
    if (!deposit.rows.length) return res.status(404).json({ error: 'Deposit not found' });
    if (deposit.rows[0].status !== 'pending') return res.status(400).json({ error: 'Deposit already reviewed' });
    const reason = String(req.body?.reason || 'Could not verify the payment').slice(0, 500);
    await query(
      `UPDATE deposit_requests SET status='rejected', reject_reason=$2, reviewed_by=$3, reviewed_at=now()
       WHERE id=$1`, [deposit.rows[0].id, reason, req.user.id]
    );
    await query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1,'Deposit not confirmed',$2)`,
      [deposit.rows[0].user_id, `Your deposit request was not confirmed: ${reason}`]
    );
    await audit(req, 'deposit.rejected', 'deposit', deposit.rows[0].id, { reason });
    res.json({ ok: true });
  } catch (err) { next(err); }
});


// Approving a withdrawal debits cash (ledger) atomically with approval.
router.post('/withdrawals/:id/approve', async (req, res, next) => {
  try {
    const w = await query('SELECT * FROM withdrawal_requests WHERE id = $1', [req.params.id]);
    if (!w.rows.length) return res.status(404).json({ error: 'Withdrawal not found' });
    if (w.rows[0].status !== 'pending') return res.status(400).json({ error: 'Withdrawal already reviewed' });
    const row = w.rows[0];

    await withTransaction(async (client) => {
      const bal = await client.query(
        `SELECT COALESCE(SUM(CASE WHEN direction='credit' THEN amount ELSE -amount END),0) AS bal
         FROM ledger_entries WHERE user_id=$1 AND status='posted'`, [row.user_id]);
      if (cmpMoney(normalizeMoney(row.amount), normalizeMoney(bal.rows[0].bal)) > 0) {
        throw Object.assign(new Error('Insufficient balance to approve this withdrawal'), { status: 400 });
      }
      await client.query(
        `UPDATE withdrawal_requests SET status='approved', reviewed_by=$2, reviewed_at=now() WHERE id=$1`,
        [row.id, req.user.id]
      );
      await client.query(
        `INSERT INTO ledger_entries (user_id, type, direction, amount, reference, memo, created_by)
         VALUES ($1,'withdrawal','debit',$2,$3,$4,$5)`,
        [row.user_id, row.amount, `withdrawal:${row.id}`, `Withdrawal to ${row.destination}`, req.user.id]
      );
    });
    await query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1,'Withdrawal approved',$2)`,
      [row.user_id, `Your $${normalizeMoney(row.amount)} withdrawal has been approved for payment.`]
    );
    await audit(req, 'withdrawal.approved', 'withdrawal', row.id, { amount: normalizeMoney(row.amount) });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/withdrawals/:id/reject', async (req, res, next) => {
  try {
    const w = await query('SELECT * FROM withdrawal_requests WHERE id = $1', [req.params.id]);
    if (!w.rows.length) return res.status(404).json({ error: 'Withdrawal not found' });
    if (w.rows[0].status !== 'pending') return res.status(400).json({ error: 'Withdrawal already reviewed' });
    const reason = String(req.body?.reason || 'Unable to process at this time').slice(0, 500);
    await query(
      `UPDATE withdrawal_requests SET status='rejected', reject_reason=$2, reviewed_by=$3, reviewed_at=now()
       WHERE id=$1`, [w.rows[0].id, reason, req.user.id]
    );
    await query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1,'Withdrawal not approved',$2)`,
      [w.rows[0].user_id, `Your withdrawal was not approved: ${reason}`]
    );
    await audit(req, 'withdrawal.rejected', 'withdrawal', w.rows[0].id, { reason });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.get('/queues', async (req, res, next) => {
  try {
    const [deposits, withdrawals] = await Promise.all([
      query(
        `SELECT d.*, u.email, u.first_name, u.last_name FROM deposit_requests d
         JOIN users u ON u.id = d.user_id
         WHERE d.status = 'pending' ORDER BY d.created_at`
      ),
      query(
        `SELECT w.*, u.email, u.first_name, u.last_name FROM withdrawal_requests w
         JOIN users u ON u.id = w.user_id
         WHERE w.status = 'pending' ORDER BY w.created_at`
      )
    ]);
    res.json({
      deposits: deposits.rows.map((r) => ({ ...r, amount: normalizeMoney(r.amount) })),
      withdrawals: withdrawals.rows.map((r) => ({ ...r, amount: normalizeMoney(r.amount) }))
    });
  } catch (err) { next(err); }
});


// --- Offerings management ---
router.post('/offerings', async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.title || !b.category) return res.status(400).json({ error: 'Title and category are required' });
    const slug = String(b.slug || b.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const { rows } = await query(
      `INSERT INTO offerings (slug, category, title, tagline, operator_name, summary, strategy,
        minimum_amount, fees, returns_text, risks, term_text, withdrawal_text, eligibility_text,
        status, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
      [slug, b.category, b.title, b.tagline || null, b.operator_name || null, b.summary || null,
       b.strategy || null, b.minimum_amount || null, b.fees || null, b.returns_text || null,
       b.risks || null, b.term_text || null, b.withdrawal_text || null, b.eligibility_text || null,
       b.status || 'draft', b.sort_order ?? 0]
    );
    await audit(req, 'offering.created', 'offering', rows[0].id, { title: b.title });
    res.status(201).json({ offering: rows[0] });
  } catch (err) { next(err); }
});

router.put('/offerings/:id', async (req, res, next) => {
  try {
    const b = req.body || {};
    const fields = ['tagline','operator_name','summary','strategy','fees','returns_text','risks',
      'term_text','withdrawal_text','eligibility_text','status','sort_order','minimum_amount','title'];
    const sets = []; const vals = []; let i = 1;
    for (const f of fields) {
      if (b[f] !== undefined) { sets.push(`${f} = $${i++}`); vals.push(b[f]); }
    }
    if (!sets.length) return res.status(400).json({ error: 'No fields to update' });
    vals.push(req.params.id);
    const { rows } = await query(
      `UPDATE offerings SET ${sets.join(', ')}, updated_at = now() WHERE id = $${i} RETURNING *`, vals);
    if (!rows.length) return res.status(404).json({ error: 'Offering not found' });
    await audit(req, 'offering.updated', 'offering', rows[0].id, { fields: Object.keys(b) });
    res.json({ offering: rows[0] });
  } catch (err) { next(err); }
});


// --- Valuations (drive unrealized P&L display; never move cash) ---
router.post('/investments/:id/valuation', async (req, res, next) => {
  try {
    const { value, note } = req.body || {};
    if (!/^\d+(\.\d{1,2})?$/.test(String(value))) {
      return res.status(400).json({ error: 'Enter a valid valuation (e.g. 1050.00)' });
    }
    const inv = await query('SELECT * FROM investments WHERE id = $1', [req.params.id]);
    if (!inv.rows.length) return res.status(404).json({ error: 'Investment not found' });
    const { rows } = await query(
      `INSERT INTO valuations (investment_id, value, note, created_by)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [inv.rows[0].id, value, note || null, req.user.id]
    );
    await audit(req, 'valuation.recorded', 'investment', inv.rows[0].id, { value });
    res.status(201).json({ valuation: rows[0] });
  } catch (err) { next(err); }
});

// Closing an investment: record final valuation, credit proceeds back to cash.
router.post('/investments/:id/close', async (req, res, next) => {
  try {
    const { value } = req.body || {};
    if (!/^\d+(\.\d{1,2})?$/.test(String(value))) {
      return res.status(400).json({ error: 'Enter a valid closing value (e.g. 1050.00)' });
    }
    const inv = await query('SELECT * FROM investments WHERE id = $1', [req.params.id]);
    if (!inv.rows.length) return res.status(404).json({ error: 'Investment not found' });
    if (inv.rows[0].status !== 'active') return res.status(400).json({ error: 'Investment already closed' });
    const row = inv.rows[0];

    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO valuations (investment_id, value, note, created_by) VALUES ($1,$2,$3,$4)`,
        [row.id, value, 'Closing valuation', req.user.id]
      );
      await client.query(`UPDATE investments SET status='closed', closed_at=now() WHERE id=$1`, [row.id]);
      await client.query(
        `INSERT INTO ledger_entries (user_id, type, direction, amount, reference, memo, created_by)
         VALUES ($1,'investment_maturity','credit',$2,$3,$4,$5)`,
        [row.user_id, value, `investment:${row.id}`,
         'Investment closed — proceeds returned to cash', req.user.id]
      );
    });
    await query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1,'Investment closed',$2)`,
      [row.user_id, `Your investment #${row.id} was closed. Proceeds of $${value} are now in your cash balance.`]
    );
    await audit(req, 'investment.closed', 'investment', row.id, { value });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.get('/offerings', async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM offerings ORDER BY sort_order, id');
    res.json({ offerings: rows });
  } catch (err) { next(err); }
});


// --- Users ---
router.get('/users', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.status, u.email_verified_at,
              u.created_at,
              (SELECT COALESCE(SUM(CASE WHEN direction='credit' THEN amount ELSE -amount END),0)
               FROM ledger_entries l WHERE l.user_id = u.id AND l.status='posted') AS cash_balance
       FROM users u ORDER BY u.created_at DESC`
    );
    res.json({ users: rows.map((r) => ({ ...r, cash_balance: normalizeMoney(r.cash_balance) })) });
  } catch (err) { next(err); }
});

router.post('/users/:id/status', async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['active','suspended'].includes(status)) return res.status(400).json({ error: 'Invalid status' });
    if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'You cannot change your own status' });
    const { rows } = await query(
      `UPDATE users SET status = $2, updated_at = now() WHERE id = $1 RETURNING id, status`,
      [req.params.id, status]);
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    await audit(req, 'user.status_changed', 'user', req.params.id, { status });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// --- All investments (admin view) ---
router.get('/investments', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT i.id, i.principal, i.status, i.committed_at, i.closed_at,
              u.email, u.first_name, u.last_name,
              o.title AS offering_title, o.category,
              COALESCE((SELECT v.value FROM valuations v WHERE v.investment_id = i.id
                        ORDER BY v.valuation_date DESC, v.id DESC LIMIT 1), i.principal) AS latest_value
       FROM investments i
       JOIN users u ON u.id = i.user_id
       JOIN offerings o ON o.id = i.offering_id
       ORDER BY i.committed_at DESC`
    );
    res.json({ investments: rows.map((r) => ({ ...r, principal: normalizeMoney(r.principal), latest_value: normalizeMoney(r.latest_value) })) });
  } catch (err) { next(err); }
});

// --- Reconciliation: aggregate ledger totals ---
router.get('/reconciliation', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT type, direction,
              COALESCE(SUM(amount),0) AS total,
              COUNT(*) AS count
       FROM ledger_entries WHERE status='posted'
       GROUP BY type, direction ORDER BY type, direction`
    );
    const balances = await query(
      `SELECT COALESCE(SUM(CASE WHEN direction='credit' THEN amount ELSE -amount END),0) AS total_cash
       FROM ledger_entries WHERE status='posted'`
    );
    res.json({
      byType: rows.map((r) => ({ type: r.type, direction: r.direction, total: normalizeMoney(r.total), count: Number(r.count) })),
      totalUserCash: normalizeMoney(balances.rows[0].total_cash)
    });
  } catch (err) { next(err); }
});

// --- Audit log ---
router.get('/audit', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.*, u.email AS actor_email
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
       ORDER BY a.id DESC LIMIT 300`
    );
    res.json({ logs: rows });
  } catch (err) { next(err); }
});

// --- All ledger entries (admin) ---
router.get('/ledger', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT l.*, u.email FROM ledger_entries l
       JOIN users u ON u.id = l.user_id
       ORDER BY l.id DESC LIMIT 500`
    );
    res.json({ entries: rows.map((r) => ({ ...r, amount: normalizeMoney(r.amount) })) });
  } catch (err) { next(err); }
});

export default router;
