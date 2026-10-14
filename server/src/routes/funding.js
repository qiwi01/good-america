import { Router } from 'express';
import { query, withTransaction } from '../db/pool.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { isValidAmount, cmpMoney, normalizeMoney } from '../lib/money.js';
import { effectiveRateBps } from '../lib/rates.js';
import { notifyAdmin } from '../lib/telegram.js';
import { cashBalance } from './account.js';

const router = Router();
router.use(requireAuth, requireVerified);

// Accepted methods. 'zelle' remains valid for legacy rows but is no longer offered.
const METHODS = ['venmo', 'crypto', 'gift_card', 'debit_card', 'zelle'];
const GIFT_CARD_TYPES = ['apple', 'amazon', 'razergold', 'google'];

// Funding instructions come from configuration, never hardcoded personal accounts.
// Venmo/crypto display details are env-configured (see server/.env.example).
const FUNDING_CONFIG = {
  venmo: {
    label: 'Venmo',
    details: [
      { label: 'Venmo details', value: 'Contact support@goodamericalawfirm.com for the current Venmo payment details' },
      { label: 'Include in note', value: 'your payment reference code' }
    ],
    instruction: 'Email support@goodamericalawfirm.com to request the Venmo payment details for your deposit. Do not send funds to any personal account.'
  },
  crypto: {
    label: 'Cryptocurrency',
    details: [
      { label: 'Network', value: 'Choose a network below' }
    ],
    networks: [
      { id: 'bitcoin', label: 'Bitcoin', network: 'Bitcoin', address: process.env.CRYPTO_BTC_ADDRESS || '1N43mXw49SSYKSjuyfPsZmLg738QzkzhFm' },
      { id: 'usdt_erc20', label: 'USDT (ERC-20)', network: 'Ethereum (ERC-20)', address: process.env.CRYPTO_USDT_ADDRESS || '0xa99c57accf1fbe123d4b9a1667ce64af8c9b21bd' },
      { id: 'eth_erc20', label: 'Ethereum (ERC-20)', network: 'Ethereum (ERC-20)', address: process.env.CRYPTO_ETH_ADDRESS || '0xa99c57accf1fbe123d4b9a1667ce64af8c9b21bd' }
    ],
    instruction: 'Choose your cryptocurrency network, then transfer the exact amount to the address shown. Include your reference code in the transfer memo when the network supports it.'
  },
  gift_card: {
    label: 'Gift card',
    details: [
      { label: 'Accepted types', value: 'Apple, Amazon, RazerGold, Google' },
      { label: 'What to send', value: 'the gift card code and a photo of the card' }
    ],
    instruction: 'Choose your gift card type, enter the card code, and attach a photo of the card. The card code and photo are sent to an administrator for review.'
  },
  debit_card: {
    label: 'Debit & credit card',
    available: false,
    details: [],
    instruction: 'Server is unavailable for now.'
  }
};

router.get('/methods', (req, res) => {
  res.json({
    methods: Object.entries(FUNDING_CONFIG).map(([key, m]) => ({ key, ...m })),
    note: 'Deposits are credited to your account only after funds are received and confirmed by an authorized administrator.'
  });
});


router.post('/deposits', async (req, res, next) => {
  try {
    const { method, amount, reference, slug, termMonths, giftCardType, image } = req.body || {};
    if (!METHODS.includes(method)) return res.status(400).json({ error: 'Invalid funding method' });
    if (method === 'debit_card') {
      return res.status(503).json({ error: 'Server is unavailable for now.' });
    }
    if (!isValidAmount(amount) || cmpMoney(amount, '0.00') <= 0) {
      return res.status(400).json({ error: 'Enter a valid amount (e.g. 500.00)' });
    }
    if (!reference || String(reference).trim().length < 4) {
      return res.status(400).json({ error: 'Payment reference or transaction ID is required' });
    }

    if (method === 'gift_card') {
      if (!GIFT_CARD_TYPES.includes(String(giftCardType || '').toLowerCase())) {
        return res.status(400).json({ error: 'Choose a gift card type: Apple, Amazon, RazerGold or Google' });
      }
    }

    // Proof image (payment receipt / gift card photo): an optional data URL.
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

    // A deposit may fund a specific plan (the investments page always sends one)
    // or be a plain cash deposit from the portal (no slug).
    let p = null;
    let months = null;
    let rateBps = null;
    if (slug) {
      // Lock the plan's amount band, term and rate onto the request now, so an
      // admin confirming the deposit later always applies the same terms.
      const plan = await query(
        `SELECT id, title, minimum_amount, max_amount, annual_rate_bps,
                min_term_months, max_term_months
           FROM offerings WHERE slug = $1 AND status = 'published'`,
        [String(slug)]
      );
      if (!plan.rows.length) return res.status(404).json({ error: 'Plan not found' });
      p = plan.rows[0];

      const min = normalizeMoney(p.minimum_amount);
      const max = p.max_amount ? normalizeMoney(p.max_amount) : null;
      if (cmpMoney(amount, min) < 0) {
        return res.status(400).json({ error: `Minimum for the ${p.title} plan is $${min}` });
      }
      if (max && cmpMoney(amount, max) > 0) {
        return res.status(400).json({ error: `Maximum for the ${p.title} plan is $${max}` });
      }

      months = Number(termMonths);
      const minM = p.min_term_months ?? 2;
      const maxM = p.max_term_months ?? 60;
      if (!Number.isInteger(months) || months < minM || months > maxM) {
        return res.status(400).json({ error: `Term must be between ${minM} and ${maxM} months` });
      }
      rateBps = effectiveRateBps(p.annual_rate_bps);
    }

    const cfg = FUNDING_CONFIG[method];
    const { rows } = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO deposit_requests
           (user_id, method, amount, reference, instructions, offering_id, term_months, rate_bps, gift_card_type)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [req.user.id, method, amount, String(reference).trim(),
         cfg.instruction, p ? p.id : null, months, rateBps,
         method === 'gift_card' ? String(giftCardType).toLowerCase() : null]
      );
      if (imageData) {
        await client.query(
          `INSERT INTO deposit_attachments (deposit_id, mime, data) VALUES ($1,$2,$3)`,
          [inserted.rows[0].id, imageMime, imageData]
        );
      }
      return inserted;
    });
    await query(
      `INSERT INTO notifications (user_id, title, body)
       VALUES ($1, 'Deposit request received', $2)`,
      [req.user.id, `Your ${cfg.label} deposit of $${amount}${p ? ` for the ${p.title} plan` : ''} is pending review.`]
    );
    // Alert the admin on Telegram that a deposit is awaiting review.
    await notifyAdmin(
      `<b>Deposit awaiting review</b>\n` +
      `Amount: $${amount}\n` +
      `Method: ${cfg.label}${method === 'gift_card' ? ` (${String(giftCardType).toLowerCase()})` : ''}\n` +
      `Reference: ${String(reference).trim()}\n` +
      (p ? `Plan: ${p.title} · ${months} mo\n` : '') +
      (imageData ? 'Photo: attached\n' : '') +
      `User: ${req.user.email || req.user.id}`
    );
    await audit(req, 'deposit.requested', 'deposit', rows[0].id, {
      method, amount, plan: p ? p.title : null, giftCardType: method === 'gift_card' ? giftCardType : null, hasImage: Boolean(imageData)
    });
    res.status(201).json({
      deposit: { ...rows[0], amount: normalizeMoney(rows[0].amount) },
      plan: p ? { title: p.title, months, rateBps } : null
    });
  } catch (err) { next(err); }
});

router.get('/deposits', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT d.id, d.method, d.amount, d.reference, d.status, d.reject_reason,
              d.created_at, d.reviewed_at, d.term_months, d.rate_bps,
              o.title AS plan_title, o.slug AS plan_slug,
              (SELECT i.id FROM investments i
                WHERE i.user_id = d.user_id AND i.offering_id = d.offering_id
                  AND i.principal = d.amount AND i.term_months = d.term_months
                ORDER BY i.committed_at DESC LIMIT 1) AS investment_id
         FROM deposit_requests d
         LEFT JOIN offerings o ON o.id = d.offering_id
        WHERE d.user_id = $1
        ORDER BY d.created_at DESC`,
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
