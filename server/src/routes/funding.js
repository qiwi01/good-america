import { Router } from 'express';
import { query, withTransaction } from '../db/pool.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { isValidAmount, cmpMoney, normalizeMoney } from '../lib/money.js';
import { cashBalance } from './account.js';

const router = Router();
router.use(requireAuth, requireVerified);

const METHODS = ['crypto', 'zelle', 'venmo', 'debit_card'];

// Funding instructions come from configuration, never hardcoded personal accounts.
const FUNDING_CONFIG = {
  crypto: {
    label: 'Cryptocurrency',
    instruction: 'Transfer the exact amount to the platform deposit address shown after you submit your request. Include your reference code in the transfer memo when the network supports it. Deposits are credited after network confirmation and administrator review.'
  },
  zelle: {
    label: 'Zelle',
    instruction: 'Send the exact amount to the firm business Zelle recipient shown after you submit your request, including your reference code in the memo. Do not send funds to any personal account.'
  },
  venmo: {
    label: 'Venmo',
    instruction: 'Send the exact amount to the firm business Venmo handle shown after you submit your request, including your reference code in the note. Do not send funds to any personal account.'
  },
  debit_card: {
    label: 'Debit card',
    instruction: 'Enter your reference code with your card payment through the firm payment page. Card payments are credited after the payment provider confirms settlement and administrator review.'
  }
};

router.get('/methods', (req, res) => {
  res.json({
    methods: Object.entries(FUNDING_CONFIG).map(([key, m]) => ({ key, ...m })),
    note: 'Deposits are credited to your account only after funds are received and confirmed by an authorized administrator. Gift cards are not accepted for investment funding.'
  });
});

router.post('/deposits', async (req, res, next) => {
  try {
    const { method, amount, reference } = req.body || {};
    if (!METHODS.includes(method)) return res.status(400).json({ error: 'Invalid funding method' });
    if (!isValidAmount(amount) || cmpMoney(amount, '0.00') <= 0) {
      return res.status(400).json({ error: 'Enter a valid amount (e.g. 500.00)' });
    }
    if (!reference || String(reference).trim().length < 4) {
      return res.status(400).json({ error: 'Payment reference or transaction ID is required' });
    }
    const { rows } = await query(
      `INSERT INTO deposit_requests (user_id, method, amount, reference, instructions)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [req.user.id, method, amount, String(reference).trim(), FUNDING_CONFIG[method].instruction]
    );
    await query(
      `INSERT INTO notifications (user_id, title, body)
       VALUES ($1, 'Deposit request received', $2)`,
      [req.user.id, `Your ${FUNDING_CONFIG[method].label} deposit request for $${amount} is pending review.`]
    );
    await audit(req, 'deposit.requested', 'deposit', rows[0].id, { method, amount });
    res.status(201).json({ deposit: { ...rows[0], amount: normalizeMoney(rows[0].amount) } });
  } catch (err) { next(err); }
});

router.get('/deposits', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT d.id, d.method, d.amount, d.reference, d.status, d.reject_reason, d.created_at, d.reviewed_at
       FROM deposit_requests d WHERE d.user_id = $1 ORDER BY d.created_at DESC`,
      [req.user.id]
    );
    res.json({ deposits: rows.map((r) => ({ ...r, amount: normalizeMoney(r.amount) })) });
  } catch (err) { next(err); }
});

router.post('/withdrawals', async (req, res, next) => {
  try {
    const { amount, destination } = req.body || {};
    if (!isValidAmount(amount) || cmpMoney(amount, '0.00') <= 0) {
      return res.status(400).json({ error: 'Enter a valid amount (e.g. 500.00)' });
    }
    if (!destination || String(destination).trim().length < 5) {
      return res.status(400).json({ error: 'A withdrawal destination (bank, wallet, or handle) is required' });
    }
    const balance = await cashBalance(req.user.id);
    if (cmpMoney(amount, balance) > 0) {
      return res.status(400).json({ error: `Amount exceeds available cash balance of $${balance}` });
    }
    const { rows } = await withTransaction(async (client) => {
      // Re-check balance inside the transaction to prevent concurrent over-withdrawal.
      const bal = await client.query(
        `SELECT COALESCE(SUM(CASE WHEN direction='credit' THEN amount ELSE -amount END),0) AS bal
         FROM ledger_entries WHERE user_id=$1 AND status='posted'`, [req.user.id]);
      if (cmpMoney(amount, normalizeMoney(bal.rows[0].bal)) > 0) {
        throw Object.assign(new Error('Amount exceeds available cash balance'), { status: 400 });
      }
      const r = await client.query(
        `INSERT INTO withdrawal_requests (user_id, amount, destination)
         VALUES ($1,$2,$3) RETURNING *`,
        [req.user.id, amount, String(destination).trim()]
      );
      return r;
    });
    await query(
      `INSERT INTO notifications (user_id, title, body)
       VALUES ($1, 'Withdrawal request received', $2)`,
      [req.user.id, `Your withdrawal request for $${amount} is pending review.`]
    );
    await audit(req, 'withdrawal.requested', 'withdrawal', rows[0].id, { amount });
    res.status(201).json({ withdrawal: { ...rows[0], amount: normalizeMoney(rows[0].amount) } });
  } catch (err) { next(err); }
});

router.get('/withdrawals', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, amount, destination, status, reject_reason, created_at, reviewed_at
       FROM withdrawal_requests WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.id]
    );
    res.json({ withdrawals: rows.map((r) => ({ ...r, amount: normalizeMoney(r.amount) })) });
  } catch (err) { next(err); }
});

export default router;
