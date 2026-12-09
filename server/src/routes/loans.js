import { Router } from 'express';
import { randomInt } from 'crypto';
import { query, withTransaction } from '../db/pool.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { normalizeMoney, cmpMoney } from '../lib/money.js';
import { notifyAdmin, notifyUser } from '../lib/telegram.js';

const router = Router();
router.use(requireAuth, requireVerified);

// The two loan offers. The minimum wallet balance required before processing is
// $250 for the small band and $500 for the large band.
const LOAN_OFFERS = {
  tier_1: { label: '$500 – $5,000', min: 500, max: 5000, minDeposit: '250.00' },
  tier_2: { label: '$5,001 – $10,000', min: 5001, max: 10000, minDeposit: '500.00' }
};

const ID_IMAGE_RE = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

function shapeLoan(r) {
  return {
    id: r.id,
    tier: r.tier,
    offerLabel: LOAN_OFFERS[r.tier]?.label || r.tier,
    offerMin: LOAN_OFFERS[r.tier]?.min,
    offerMax: LOAN_OFFERS[r.tier]?.max,
    amount: normalizeMoney(r.amount),
    status: r.status,
    bankName: r.bank_name,
    accountHolder: r.account_holder,
    routingNumber: r.routing_number,
    accountNumber: r.account_number,
    accountType: r.account_type,
    minDeposit: r.min_deposit ? normalizeMoney(r.min_deposit) : null,
    rejectReason: r.reject_reason,
    reviewedAt: r.reviewed_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  };
}

// Credit any loan whose minimum wallet balance has now been met. Idempotent:
// a loan is credited exactly once (guarded by the 'pending_funds' status, re-
// checked under a row lock). Returns the loans credited in this call.
export async function processDueLoans(userId) {
  const funded = [];

  // The minimum must be met with the user's own deposited funds — a prior loan
  // credit does not count toward qualifying for another loan.
  const bal = await query(
    `SELECT COALESCE(SUM(CASE WHEN type = 'loan' THEN 0
                              ELSE CASE WHEN direction = 'credit' THEN amount ELSE -amount END
                         END), 0) AS bal
       FROM ledger_entries WHERE user_id = $1 AND status = 'posted'`,
    [userId]
  );
  const balance = normalizeMoney(bal.rows[0].bal);

  const loans = await query(
    `SELECT id, amount, min_deposit, tier
       FROM loan_applications
      WHERE user_id = $1 AND status = 'pending_funds'
      ORDER BY id`,
    [userId]
  );

  for (const loan of loans.rows) {
    if (cmpMoney(balance, normalizeMoney(loan.min_deposit)) < 0) continue;

    const credited = await withTransaction(async (client) => {
      const locked = await client.query(
        `SELECT id, amount FROM loan_applications
           WHERE id = $1 AND status = 'pending_funds'
           FOR UPDATE`,
        [loan.id]
      );
      if (!locked.rows.length) return null;
      const l = locked.rows[0];

      await client.query(
        `INSERT INTO ledger_entries (user_id, type, direction, amount, reference, memo)
         VALUES ($1, 'loan', 'credit', $2, $3, $4)`,
        [userId, l.amount, `loan:${l.id}`, 'Loan credited to wallet']
      );
      await client.query(
        `UPDATE loan_applications
            SET status = 'funded', credited_at = now(), updated_at = now()
          WHERE id = $1`,
        [l.id]
      );
      return l;
    });

    if (credited) {
      funded.push(credited);
      await query(
        `INSERT INTO notifications (user_id, title, body)
         VALUES ($1, 'Loan credited', $2)`,
        [userId, `Your $${normalizeMoney(credited.amount)} loan has been credited to your wallet.`]
      );
      await notifyUser(
        userId,
        `<b>Loan credited</b>\nYour $${normalizeMoney(credited.amount)} loan has been credited to your wallet.`
      );
      await audit(
        { user: null, ip: null },
        'loan.credited', 'loan', credited.id,
        { amount: normalizeMoney(credited.amount) }
      );
    }
  }

  return funded;
}

// The current user's loan offers and existing applications.
router.get('/', async (req, res, next) => {
  try {
    // Opportunistically credit any due loan before returning their status.
    await processDueLoans(req.user.id);
    const { rows } = await query(
      `SELECT id, tier, amount, status, bank_name, account_holder, routing_number,
              account_number, account_type, min_deposit, reject_reason,
              reviewed_at, created_at, updated_at
         FROM loan_applications
        WHERE user_id = $1
        ORDER BY created_at`,
      [req.user.id]
    );
    res.json({
      offers: Object.entries(LOAN_OFFERS).map(([tier, o]) => ({ tier, ...o })),
      applications: rows.map(shapeLoan)
    });
  } catch (err) { next(err); }
});

// Issue (or return) the deterministic pre-approved figure for a tier.
router.post('/preapprove', async (req, res, next) => {
  try {
    const tier = String(req.body?.tier || '');
    const offer = LOAN_OFFERS[tier];
    if (!offer) return res.status(400).json({ error: 'Choose one of the two loan offers' });

    const existing = await query(
      'SELECT * FROM loan_applications WHERE user_id = $1 AND tier = $2',
      [req.user.id, tier]
    );
    if (existing.rows.length) {
      return res.json({ application: shapeLoan(existing.rows[0]), offer: { tier, ...offer } });
    }

    // Whole-dollar figure inside the band, generated once and then reused forever.
    const amount = `${randomInt(offer.min, offer.max + 1)}.00`;
    const inserted = await withTransaction(async (client) => {
      const r = await client.query(
        `INSERT INTO loan_applications (user_id, tier, amount, status)
         VALUES ($1, $2, $3, 'preapproved')
         ON CONFLICT (user_id, tier) DO NOTHING
         RETURNING *`,
        [req.user.id, tier, amount]
      );
      if (r.rows.length) return r;
      // Lost a race to a concurrent pre-approval: return the winner's row.
      return client.query(
        'SELECT * FROM loan_applications WHERE user_id = $1 AND tier = $2',
        [req.user.id, tier]
      );
    });

    await audit(req, 'loan.preapproved', 'loan', inserted.rows[0].id, { tier, amount });
    res.status(201).json({
      application: shapeLoan(inserted.rows[0]),
      offer: { tier, ...offer }
    });
  } catch (err) { next(err); }
});

// Upload the ID photo and send it to the admin for verification.
router.post('/:id/id', async (req, res, next) => {
  try {
    const loan = await query(
      'SELECT * FROM loan_applications WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (!loan.rows.length) return res.status(404).json({ error: 'Loan application not found' });
    const l = loan.rows[0];
    if (l.status === 'verified' || l.status === 'pending_funds') {
      return res.status(400).json({ error: 'This application is already verified' });
    }
    if (l.status === 'id_submitted') {
      return res.status(400).json({ error: 'Your ID is already awaiting review' });
    }

    const { image } = req.body || {};
    const match = ID_IMAGE_RE.exec(String(image || ''));
    if (!match) {
      return res.status(400).json({ error: 'Please upload a JPEG, PNG or WebP photo of your ID' });
    }
    if (match[2].length > 8_000_000) {
      return res.status(400).json({ error: 'Image is too large — maximum 6 MB' });
    }
    const mime = match[1].replace('jpg', 'jpeg');
    const data = String(image);

    await withTransaction(async (client) => {
      // Keep exactly one current ID photo per application.
      await client.query('DELETE FROM loan_attachments WHERE loan_id = $1', [l.id]);
      await client.query(
        'INSERT INTO loan_attachments (loan_id, mime, data) VALUES ($1, $2, $3)',
        [l.id, mime, data]
      );
      await client.query(
        `UPDATE loan_applications
            SET status = 'id_submitted', reject_reason = NULL, updated_at = now()
          WHERE id = $1`,
        [l.id]
      );
    });

    await query(
      'INSERT INTO notifications (user_id, title, body) VALUES ($1, $2, $3)',
      [req.user.id, 'Loan ID submitted',
       'Your ID has been sent for review. An administrator will verify it before you can continue.']
    );
    await notifyAdmin(
      `<b>Loan ID awaiting verification</b>\n` +
      `Application: #${l.id}\n` +
      `User: ${req.user.email || req.user.id}\n` +
      `Offer: ${LOAN_OFFERS[l.tier]?.label} · amount $${normalizeMoney(l.amount)}\n` +
      `ID photo: attached`
    );
    await audit(req, 'loan.id_submitted', 'loan', l.id, {});
    res.json({ application: shapeLoan({ ...l, status: 'id_submitted' }) });
  } catch (err) { next(err); }
});

// Capture bank details once the identity has been verified. This final "get
// loan" step does NOT credit cash — it records the bank account and tells the
// user what minimum wallet balance must be deposited before the loan proceeds.
router.post('/:id/bank', async (req, res, next) => {
  try {
    const loan = await query(
      'SELECT * FROM loan_applications WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (!loan.rows.length) return res.status(404).json({ error: 'Loan application not found' });
    const l = loan.rows[0];
    if (l.status !== 'verified') {
      return res.status(400).json({ error: 'Your identity must be verified before you add bank details' });
    }

    const {
      accountHolder, bankName, routingNumber, accountNumber, accountType
    } = req.body || {};

    if (!accountHolder || String(accountHolder).trim().length < 2) {
      return res.status(400).json({ error: 'Account holder name is required' });
    }
    if (!bankName || String(bankName).trim().length < 2) {
      return res.status(400).json({ error: 'Bank name is required' });
    }
    if (!/^[0-9]{5,17}$/.test(String(routingNumber || '').trim())) {
      return res.status(400).json({ error: 'Enter a valid routing number' });
    }
    if (!/^[0-9]{4,20}$/.test(String(accountNumber || '').trim())) {
      return res.status(400).json({ error: 'Enter a valid account number' });
    }

    const offer = LOAN_OFFERS[l.tier];
    const holder = String(accountHolder).trim();
    const bank = String(bankName).trim();
    const routing = String(routingNumber).trim();
    const account = String(accountNumber).trim();
    const type = accountType === 'savings' ? 'savings' : 'checking';

    await query(
      `UPDATE loan_applications
          SET bank_name = $2, account_holder = $3, routing_number = $4,
              account_number = $5, account_type = $6, status = 'pending_funds',
              min_deposit = $7, updated_at = now()
        WHERE id = $1`,
      [l.id, bank, holder, routing, account, type, offer.minDeposit]
    );

    const minDepositLabel = `$${Number(offer.minDeposit)}`;
    const minimumMessage = `A minimum of ${minDepositLabel} is required to be in your wallet balance before your loan is processed.`;

    // If the wallet already meets the minimum, the loan is credited immediately.
    const funded = await processDueLoans(req.user.id);
    const credited = funded.some((f) => f.id === Number(l.id));

    const refreshed = await query('SELECT * FROM loan_applications WHERE id = $1', [l.id]);
    const finalApp = refreshed.rows[0];

    const message = credited
      ? `Your $${normalizeMoney(finalApp.amount)} loan has been credited to your wallet.`
      : minimumMessage;

    if (!credited) {
      await query(
        'INSERT INTO notifications (user_id, title, body) VALUES ($1, $2, $3)',
        [req.user.id, 'Loan deposit required', message]
      );
      await notifyUser(req.user.id, `<b>Loan application</b>\n${message}`);
    }

    await audit(req, 'loan.bank_submitted', 'loan', l.id, { minDeposit: offer.minDeposit, credited });

    res.json({
      application: shapeLoan(finalApp),
      minDeposit: offer.minDeposit,
      credited,
      message
    });
  } catch (err) { next(err); }
});

export default router;