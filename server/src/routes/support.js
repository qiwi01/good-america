import { Router } from 'express';
import { query } from '../db/pool.js';
import { requireAuth, requireVerified } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { normalizeCurrency, localizeMoneyText, refreshRates } from '../lib/fx.js';

const router = Router();
router.use(requireAuth, requireVerified);

router.get('/notifications', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, title, body, read_at, created_at FROM notifications
       WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`, [req.user.id]);
    // Bodies are stored with USD amounts; show them in the account's currency.
    const currency = normalizeCurrency(req.user.currency);
    if (currency !== 'USD') await refreshRates();
    res.json({
      notifications: rows.map((n) => ({
        ...n,
        body: localizeMoneyText(n.body, currency)
      }))
    });
  } catch (err) { next(err); }
});

router.post('/notifications/read', async (req, res, next) => {
  try {
    await query(`UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL`,
      [req.user.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.get('/tickets', async (req, res, next) => {
  try {
    const tickets = await query(
      `SELECT * FROM support_tickets WHERE user_id = $1 ORDER BY created_at DESC`,
      [req.user.id]);
    const replies = await query(
      `SELECT r.* FROM ticket_replies r JOIN support_tickets t ON t.id = r.ticket_id
       WHERE t.user_id = $1 ORDER BY r.created_at`, [req.user.id]);
    res.json({ tickets: tickets.rows, replies: replies.rows });
  } catch (err) { next(err); }
});

router.post('/tickets', async (req, res, next) => {
  try {
    const { subject, message } = req.body || {};
    if (!subject || !message) return res.status(400).json({ error: 'Subject and message are required' });
    const { rows } = await query(
      `INSERT INTO support_tickets (user_id, subject, message) VALUES ($1,$2,$3) RETURNING *`,
      [req.user.id, String(subject).slice(0, 300), String(message)]);
    await audit(req, 'ticket.created', 'ticket', rows[0].id);
    res.status(201).json({ ticket: rows[0] });
  } catch (err) { next(err); }
});

router.post('/tickets/:id/replies', async (req, res, next) => {
  try {
    const { message } = req.body || {};
    if (!message) return res.status(400).json({ error: 'Message is required' });
    const t = await query(`SELECT * FROM support_tickets WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]);
    if (!t.rows.length) return res.status(404).json({ error: 'Ticket not found' });
    const { rows } = await query(
      `INSERT INTO ticket_replies (ticket_id, user_id, message) VALUES ($1,$2,$3) RETURNING *`,
      [t.rows[0].id, req.user.id, String(message)]);
    await query(`UPDATE support_tickets SET status='open', updated_at=now() WHERE id = $1`,
      [t.rows[0].id]);
    res.status(201).json({ reply: rows[0] });
  } catch (err) { next(err); }
});

export default router;
