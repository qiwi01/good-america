import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { query, withTransaction } from '../db/pool.js';
import { requireAuth, requireRole, requireSuperAdmin } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { isValidAmount, normalizeMoney, cmpMoney, addMoney } from '../lib/money.js';
import { notifyUser } from '../lib/telegram.js';
import { runAccrualTick } from '../jobs/interestJob.js';
import { processDueLoans } from './loans.js';

const router = Router();
// Mini admins are allowed in, but every global listing below is wrapped in
// requireSuperAdmin — they only ever see the user they searched for.
router.use(requireAuth, requireRole('admin', 'compliance', 'mini_admin'));

// Searching is the mini admin's only entry point, so it is rate limited to stop
// someone enumerating the user table a query at a time.
const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many searches — wait a moment and try again' }
});

// Confirming a deposit is the ONLY way cash is credited: it writes a
// 'deposit' credit ledger entry inside the same transaction that marks the
// request confirmed. Balances are never edited directly.
//
// When the deposit was submitted for a plan, the same transaction also debits
// the commitment and creates the position in 'pending' state. The net cash
// effect is zero — the money is in the plan, not withdrawable. The position
// stays pending until an admin marks it live, which is what starts interest.
router.post('/deposits/:id/confirm', async (req, res, next) => {
  try {
    const deposit = await query('SELECT * FROM deposit_requests WHERE id = $1', [req.params.id]);
    if (!deposit.rows.length) return res.status(404).json({ error: 'Deposit not found' });
    if (deposit.rows[0].status !== 'pending') return res.status(400).json({ error: 'Deposit already reviewed' });
    const d = deposit.rows[0];

    let investmentId = null;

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

      if (!d.offering_id) return;

      // Earmarked for a specific existing position (a top-up): add to that one.
      // Without top_up_for, fall back to the newest open position on this plan.
      const target = d.top_up_for
        ? { rows: [{ id: d.top_up_for }] }
        : await client.query(
            `SELECT id FROM investments
               WHERE user_id = $1 AND offering_id = $2 AND status IN ('pending','active')
               ORDER BY committed_at DESC LIMIT 1`,
            [d.user_id, d.offering_id]
          );

      if (target.rows.length) {
        await client.query(
          `UPDATE investments SET principal = principal + $2 WHERE id = $1`,
          [target.rows[0].id, d.amount]
        );
        await client.query(
          `INSERT INTO ledger_entries (user_id, type, direction, amount, reference, memo, created_by)
           VALUES ($1,'investment_commitment','debit',$2,$3,$4,$5)`,
          [d.user_id, d.amount, `investment:${target.rows[0].id}`,
           'Added funds to investment plan', req.user.id]
        );
        investmentId = target.rows[0].id;
        return;
      }

      // New position: debit the commitment and create it, still pending.
      const inv = await client.query(
        `INSERT INTO investments (user_id, offering_id, principal, term_months, rate_bps, status)
         VALUES ($1,$2,$3,$4,$5,'pending') RETURNING id`,
        [d.user_id, d.offering_id, d.amount, d.term_months, d.rate_bps]
      );
      await client.query(
        `INSERT INTO ledger_entries (user_id, type, direction, amount, reference, memo, created_by)
         VALUES ($1,'investment_commitment','debit',$2,$3,$4,$5)`,
        [d.user_id, d.amount, `investment:${inv.rows[0].id}`,
         'Investment committed', req.user.id]
      );
      investmentId = inv.rows[0].id;
    });

    await query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1,'Deposit completed',$2)`,
      [d.user_id, investmentId
        ? `Your $${normalizeMoney(d.amount)} deposit is completed and your investment is recorded. It will start earning once it is activated.`
        : `Your $${normalizeMoney(d.amount)} ${d.method} deposit has been confirmed.`]
    );
    await notifyUser(d.user_id,
      `<b>Deposit confirmed</b>\n` +
      `Your $${normalizeMoney(d.amount)} ${d.method} deposit was confirmed` +
      (investmentId ? ' and recorded as an investment. It starts earning once activated.' : ' and credited to your cash balance.')
    );
    // If a loan is waiting on a minimum wallet balance, this deposit may now
    // satisfy it — credit any due loan in response.
    await processDueLoans(d.user_id);
    await audit(req, 'deposit.confirmed', 'deposit', d.id,
      { amount: normalizeMoney(d.amount), method: d.method, investmentId });
    res.json({ ok: true, investmentId });
  } catch (err) { next(err); }
});

// Mark a pending position live. This is the switch that starts hourly interest —
// accrual only runs for positions with status='active' and live_at set.
router.post('/investments/:id/go-live', async (req, res, next) => {
  try {
    const inv = await query(
      `SELECT i.*, o.title AS offering_title FROM investments i
        JOIN offerings o ON o.id = i.offering_id WHERE i.id = $1`,
      [req.params.id]
    );
    if (!inv.rows.length) return res.status(404).json({ error: 'Investment not found' });
    const row = inv.rows[0];
    if (row.status !== 'pending') return res.status(400).json({ error: 'Investment is not pending' });
    if (!row.live_at) {
      await query(
        `UPDATE investments SET status='active', live_at = now(), last_accrual_at = now()
          WHERE id = $1`,
        [row.id]
      );
    } else {
      await query(`UPDATE investments SET status='active' WHERE id = $1`, [row.id]);
    }
    await query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1,'Investment is now live',$2)`,
      [row.user_id, `Your $${normalizeMoney(row.principal)} ${row.offering_title} investment is now earning.`]
    );
    await notifyUser(row.user_id,
      `<b>Investment is now live</b>\n` +
      `Your $${normalizeMoney(row.principal)} ${row.offering_title} investment is now earning interest.`
    );
    await audit(req, 'investment.go_live', 'investment', row.id,
      { principal: normalizeMoney(row.principal) });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// Run one hourly accrual pass. The scheduled job calls the same function; this
// endpoint exists for manual runs and for a serverless cron to invoke.
router.post('/interest/tick', requireSuperAdmin, async (req, res, next) => {
  try {
    const written = await runAccrualTick();
    await audit(req, 'interest.tick', 'system', null, { rowsWritten: written });
    res.json({ ok: true, rowsWritten: written });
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
      [deposit.rows[0].user_id, `Your deposit was not confirmed: ${reason}`]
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
    await notifyUser(row.user_id,
      `<b>Withdrawal approved</b>\n` +
      `Your $${normalizeMoney(row.amount)} withdrawal has been approved for payment.`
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

router.get('/queues', requireSuperAdmin, async (req, res, next) => {
  try {
    const [deposits, withdrawals] = await Promise.all([
      query(
        `SELECT d.*, u.email, u.first_name, u.last_name,
                o.title AS plan_title, o.slug AS plan_slug,
                (SELECT COUNT(*) FROM deposit_attachments a
                  WHERE a.deposit_id = d.id) AS attachment_count
           FROM deposit_requests d
           JOIN users u ON u.id = d.user_id
           LEFT JOIN offerings o ON o.id = d.offering_id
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
router.post('/offerings', requireSuperAdmin, async (req, res, next) => {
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

router.put('/offerings/:id', requireSuperAdmin, async (req, res, next) => {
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
// Closing an investment: credits principal plus everything accrued so far back
// to the user's cash balance. The proceeds figure is derived from the append-only
// accrual record — an admin never types in a closing value.
router.post('/investments/:id/close', async (req, res, next) => {
  try {
    const inv = await query('SELECT * FROM investments WHERE id = $1', [req.params.id]);
    if (!inv.rows.length) return res.status(404).json({ error: 'Investment not found' });
    if (inv.rows[0].status === 'closed') return res.status(400).json({ error: 'Investment already closed' });
    const row = inv.rows[0];

    const acc = await query(
      `SELECT COALESCE(SUM(amount),0) AS accrued FROM interest_accruals WHERE investment_id = $1`,
      [row.id]
    );
    const proceeds = addMoney(normalizeMoney(row.principal), normalizeMoney(acc.rows[0].accrued));

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE investments SET status='closed', closed_at=now() WHERE id=$1`, [row.id]
      );
      await client.query(
        `INSERT INTO ledger_entries (user_id, type, direction, amount, reference, memo, created_by)
         VALUES ($1,'investment_maturity','credit',$2,$3,$4,$5)`,
        [row.user_id, proceeds, `investment:${row.id}`,
         'Investment closed — proceeds returned to cash', req.user.id]
      );
    });
    await query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1,'Investment closed',$2)`,
      [row.user_id, `Your investment #${row.id} was closed. Proceeds of $${proceeds} are now in your cash balance.`]
    );
    await audit(req, 'investment.closed', 'investment', row.id, { proceeds });
    res.json({ ok: true, proceeds });
  } catch (err) { next(err); }
});
// --- Valuations (drive unrealized P&L display; never move cash) ---
// Recording a valuation is the only way the displayed value of a position
// changes short of closing it. Available to mini admins for the user they are
// working on (they open the position from that user's overview).
router.post('/investments/:id/valuation', async (req, res, next) => {
  try {
    const value = String(req.body?.value ?? '').trim();
    if (!isValidAmount(value)) {
      return res.status(400).json({ error: 'Enter a valid valuation, for example 1050.00' });
    }
    const inv = await query('SELECT id, user_id, status FROM investments WHERE id = $1', [req.params.id]);
    if (!inv.rows.length) return res.status(404).json({ error: 'Investment not found' });
    if (inv.rows[0].status === 'closed') {
      return res.status(400).json({ error: 'This investment is closed' });
    }
    await query(
      'INSERT INTO valuations (investment_id, value, created_by) VALUES ($1,$2,$3)',
      [inv.rows[0].id, value, req.user.id]
    );
    await audit(req, 'investment.valuation', 'investment', inv.rows[0].id, { value });
    res.json({ ok: true, value: normalizeMoney(value) });
  } catch (err) { next(err); }
});



// Proof images submitted with a deposit (payment receipt / gift card photo).
// Base64 data URLs, returned only to admins reviewing the queue.
router.get('/deposits/:id/attachments', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT a.id, a.mime, a.data, a.created_at
         FROM deposit_attachments a
        WHERE a.deposit_id = $1
        ORDER BY a.id`,
      [req.params.id]
    );
    res.json({ attachments: rows });
  } catch (err) { next(err); }
});

router.get('/offerings', requireSuperAdmin, async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM offerings ORDER BY sort_order, id');
    res.json({ offerings: rows });
  } catch (err) { next(err); }
});


// --- Users ---
router.get('/users', requireSuperAdmin, async (req, res, next) => {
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

router.post('/users/:id/status', requireSuperAdmin, async (req, res, next) => {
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

// --- Scoped user access (mini admin + super admin) ---
//
// A mini admin has no listing: they must search for one user, and the search is
// deliberately narrow (at least 3 characters, at most 10 rows, rate limited).
// Opening the result gives them that user's full history and every review action
// for it — but nothing global, and no way to delete history (there is no delete
// path for the ledger or deposit records anywhere in the API).
router.get('/users/search', searchLimiter, async (req, res, next) => {
  try {
    const raw = String(req.query.q || '').trim();
    const isId = /^#?\d+$/.test(raw);
    // A full user ID is an exact match, so short numeric queries are fine;
    // anything else needs 3 characters to avoid one-letter fishing.
    if (!isId && raw.length < 3) {
      return res.status(400).json({ error: 'Enter at least 3 characters of the email or name, or a full user ID' });
    }
    const id = isId ? Number(raw.replace('#', '')) : null;
    const like = `%${raw.replace(/[\\%_]/g, (m) => '\\' + m)}%`;

    const { rows } = await query(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.role, u.status,
              u.email_verified_at, u.created_at,
              (SELECT COALESCE(SUM(CASE WHEN l.direction = 'credit' THEN l.amount ELSE -l.amount END), 0)
                 FROM ledger_entries l WHERE l.user_id = u.id AND l.status = 'posted') AS cash_balance
         FROM users u
        WHERE ($1::int IS NOT NULL AND u.id = $1)
           OR u.email ILIKE $2
           OR (u.first_name || ' ' || u.last_name) ILIKE $2
        ORDER BY (u.id = $1) DESC NULLS LAST, u.email
        LIMIT 10`,
      [id, like]
    );

    res.json({
      users: rows.map((r) => ({ ...r, cash_balance: normalizeMoney(r.cash_balance) }))
    });
  } catch (err) { next(err); }
});

// Everything about one user, for the scoped console: profile, balances, every
// deposit, withdrawal, position and loan (with review state) and the
// append-only ledger history.
router.get('/users/:id/overview', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Enter a valid user ID' });
    }

    const user = await query(
      `SELECT id, email, first_name, last_name, role, status, phone, email_verified_at,
              mfa_enabled, currency, created_at
         FROM users WHERE id = $1`,
      [id]
    );
    if (!user.rows.length) return res.status(404).json({ error: 'User not found' });

    const [balance, ledger, deposits, withdrawals, positions, loans, tickets] = await Promise.all([
      query(
        `SELECT COALESCE(SUM(CASE WHEN direction = 'credit' THEN amount ELSE -amount END), 0) AS cash
           FROM ledger_entries WHERE user_id = $1 AND status = 'posted'`,
        [id]
      ),
      query(
        `SELECT id, type, direction, amount, status, reference, memo, created_at
           FROM ledger_entries WHERE user_id = $1
          ORDER BY created_at DESC, id DESC LIMIT 200`,
        [id]
      ),
      query(
        `SELECT d.id, d.method, d.amount, d.status, d.reference, d.reject_reason,
                d.gift_card_type, d.term_months, d.created_at, d.reviewed_at,
                o.title AS plan_title, o.slug AS plan_slug,
                (SELECT COUNT(*) FROM deposit_attachments a WHERE a.deposit_id = d.id) AS attachment_count
           FROM deposit_requests d
           LEFT JOIN offerings o ON o.id = d.offering_id
          WHERE d.user_id = $1
          ORDER BY d.created_at DESC LIMIT 100`,
        [id]
      ),
      query(
        `SELECT id, amount, destination, status, reject_reason, created_at, reviewed_at
           FROM withdrawal_requests
          WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
        [id]
      ),
      query(
        `SELECT i.id, i.principal, i.status, i.term_months, i.rate_bps,
                i.committed_at, i.live_at, i.closed_at,
                o.title AS offering_title,
                COALESCE((SELECT SUM(a.amount) FROM interest_accruals a
                           WHERE a.investment_id = i.id), 0) AS accrued,
                COALESCE((SELECT v.value FROM valuations v
                           WHERE v.investment_id = i.id
                           ORDER BY v.valuation_date DESC, v.id DESC LIMIT 1), i.principal) AS latest_value
           FROM investments i JOIN offerings o ON o.id = i.offering_id
          WHERE i.user_id = $1 ORDER BY i.committed_at DESC`,
        [id]
      ),
      query(
        `SELECT l.*, (SELECT COUNT(*) FROM loan_attachments a WHERE a.loan_id = l.id) AS attachment_count
           FROM loan_applications l WHERE l.user_id = $1 ORDER BY l.created_at DESC`,
        [id]
      ),
      query(
        `SELECT COUNT(*) AS open FROM support_tickets WHERE user_id = $1 AND status <> 'closed'`,
        [id]
      )
    ]);

    const shaped = positions.rows.map((r) => {
      const principal = normalizeMoney(r.principal);
      const accrued = normalizeMoney(r.accrued);
      return {
        ...r,
        principal,
        accrued,
        currentValue: addMoney(principal, accrued),
        latestValue: normalizeMoney(addMoney(normalizeMoney(r.latest_value), accrued))
      };
    });

    res.json({
      user: user.rows[0],
      cash: normalizeMoney(balance.rows[0].cash),
      amountInvested: shaped.reduce(
        (sum, r) => (r.status === 'closed' ? sum : addMoney(sum, r.principal)), '0.00'),
      currentValue: shaped.reduce(
        (sum, r) => (r.status === 'closed' ? sum : addMoney(sum, r.currentValue)), '0.00'),
      openTickets: Number(tickets.rows[0].open),
      transactions: ledger.rows.map((r) => ({ ...r, amount: normalizeMoney(r.amount) })),
      deposits: deposits.rows.map((r) => ({
        ...r,
        amount: normalizeMoney(r.amount),
        attachment_count: Number(r.attachment_count)
      })),
      withdrawals: withdrawals.rows.map((r) => ({ ...r, amount: normalizeMoney(r.amount) })),
      positions: shaped,
      loans: loans.rows.map((r) => ({ ...mapLoan(r), attachment_count: Number(r.attachment_count) }))
    });
  } catch (err) { next(err); }
});

// Super admins only: promote/demote an account (e.g. create a mini admin).
router.post('/users/:id/role', requireSuperAdmin, async (req, res, next) => {
  try {
    const role = String(req.body?.role || '');
    if (!['investor', 'mini_admin', 'compliance', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    if (Number(req.params.id) === req.user.id) {
      return res.status(400).json({ error: 'You cannot change your own role' });
    }
    const { rows } = await query(
      'UPDATE users SET role = $2, updated_at = now() WHERE id = $1 RETURNING id, role',
      [req.params.id, role]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    await audit(req, 'user.role_changed', 'user', req.params.id, { role });
    res.json({ ok: true, user: rows[0] });
  } catch (err) { next(err); }
});



// --- All investments (admin view) ---
router.get('/investments', requireSuperAdmin, async (req, res, next) => {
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
router.get('/reconciliation', requireSuperAdmin, async (req, res, next) => {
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
router.get('/audit', requireSuperAdmin, async (req, res, next) => {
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
router.get('/ledger', requireSuperAdmin, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT l.*, u.email FROM ledger_entries l
       JOIN users u ON u.id = l.user_id
       ORDER BY l.id DESC LIMIT 500`
    );
    res.json({ entries: rows.map((r) => ({ ...r, amount: normalizeMoney(r.amount) })) });
  } catch (err) { next(err); }
});

// --- Loans (customer loan applications) ---
// Admin reviews ID photos submitted with a loan application. Verify flips the
// application to 'verified' so the user can add bank details; reject sends the
// user a reason and lets them re-submit their ID.

const mapLoan = (r) => ({
  id: r.id,
  user_id: r.user_id,
  email: r.email,
  first_name: r.first_name,
  last_name: r.last_name,
  tier: r.tier,
  amount: normalizeMoney(r.amount),
  status: r.status,
  bank_name: r.bank_name,
  account_holder: r.account_holder,
  routing_number: r.routing_number,
  account_number: r.account_number,
  account_type: r.account_type,
  min_deposit: r.min_deposit ? normalizeMoney(r.min_deposit) : null,
  reject_reason: r.reject_reason,
  reviewed_at: r.reviewed_at,
  created_at: r.created_at,
  attachment_count: Number(r.attachment_count)
});

router.get('/loans', requireSuperAdmin, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT l.*, u.email, u.first_name, u.last_name,
              (SELECT COUNT(*) FROM loan_attachments a WHERE a.loan_id = l.id) AS attachment_count
         FROM loan_applications l
         JOIN users u ON u.id = l.user_id
        ORDER BY
          CASE l.status WHEN 'id_submitted' THEN 0 ELSE 1 END,
          l.created_at DESC`
    );
    res.json({ loans: rows.map(mapLoan) });
  } catch (err) { next(err); }
});

router.get('/loans/:id/attachments', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, mime, data, created_at
         FROM loan_attachments
        WHERE loan_id = $1
        ORDER BY id`,
      [req.params.id]
    );
    res.json({ attachments: rows });
  } catch (err) { next(err); }
});

router.post('/loans/:id/verify', async (req, res, next) => {
  try {
    const loan = await query('SELECT * FROM loan_applications WHERE id = $1', [req.params.id]);
    if (!loan.rows.length) return res.status(404).json({ error: 'Loan application not found' });
    const l = loan.rows[0];
    if (l.status !== 'id_submitted') {
      return res.status(400).json({ error: 'No ID is awaiting verification on this application' });
    }
    await query(
      `UPDATE loan_applications
          SET status = 'verified', reviewed_by = $2, reviewed_at = now(), updated_at = now()
        WHERE id = $1`,
      [l.id, req.user.id]
    );
    await query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1, $2, $3)`,
      [l.user_id, 'Identity verified',
       'Your ID has been verified. You can now add your bank details to continue your loan application.']
    );
    await notifyUser(l.user_id,
      '<b>Identity verified</b>\n' +
      'Your ID has been verified. Log in to continue your loan application.'
    );
    await audit(req, 'loan.verified', 'loan', l.id, {});
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/loans/:id/reject', async (req, res, next) => {
  try {
    const loan = await query('SELECT * FROM loan_applications WHERE id = $1', [req.params.id]);
    if (!loan.rows.length) return res.status(404).json({ error: 'Loan application not found' });
    const l = loan.rows[0];
    if (l.status !== 'id_submitted') {
      return res.status(400).json({ error: 'No ID is awaiting verification on this application' });
    }
    const reason = String(req.body?.reason || 'Your ID could not be verified').slice(0, 500);
    await query(
      `UPDATE loan_applications
          SET status = 'rejected', reject_reason = $2, reviewed_by = $3,
              reviewed_at = now(), updated_at = now()
        WHERE id = $1`,
      [l.id, reason, req.user.id]
    );
    await query(
      `INSERT INTO notifications (user_id, title, body) VALUES ($1, $2, $3)`,
      [l.user_id, 'Loan ID not verified', `Your ID could not be verified: ${reason}`]
    );
    await notifyUser(l.user_id, `<b>Loan ID not verified</b>\n${reason}`);
    await audit(req, 'loan.rejected', 'loan', l.id, { reason });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
