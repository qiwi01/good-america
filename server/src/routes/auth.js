import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { query, withTransaction } from '../db/pool.js';
import { issueSession, clearSession, requireAuth } from '../middleware/auth.js';
import { audit } from '../middleware/audit.js';
import { verifyToken, generateSecret, otpauthUrl } from '../lib/totp.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts, please try again later' }
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sendVerification(user) {
  // Email delivery is environment-specific. In non-production the link is
  // returned to the client and logged so the flow is testable end to end.
  const url = `${process.env.PUBLIC_URL || 'https://goodamericalawfirm.com'}/verify-email?token=${user.email_token}`;
  console.log(`[email] verification link for ${user.email}: ${url}`);
  return process.env.NODE_ENV === 'production' ? undefined : url;
}

router.post('/register', authLimiter, async (req, res, next) => {
  try {
    const { email, password, firstName, lastName, phone } = req.body || {};
    if (!email || !EMAIL_RE.test(String(email).toLowerCase())) {
      return res.status(400).json({ error: 'A valid email address is required' });
    }
    if (!password || String(password).length < 10) {
      return res.status(400).json({ error: 'Password must be at least 10 characters' });
    }
    if (!firstName || !lastName) {
      return res.status(400).json({ error: 'First and last name are required' });
    }
    const existing = await query('SELECT id FROM users WHERE email = $1', [String(email).toLowerCase()]);
    if (existing.rows.length) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }
    const hash = await bcrypt.hash(String(password), 12);
    const token = crypto.randomBytes(32).toString('hex');
    const { rows } = await query(
      `INSERT INTO users (email, password_hash, first_name, last_name, phone, email_token, email_verified_at)
       VALUES ($1,$2,$3,$4,$5,$6, now())
       RETURNING id, email, first_name, last_name, role, email_verified_at, created_at`,
      [String(email).toLowerCase(), hash, String(firstName).trim(), String(lastName).trim(),
       phone ? String(phone).trim() : null, token]
    );
    const user = rows[0];
    const verificationUrl = sendVerification({ ...user, email_token: token });
    await audit({ user, ip: req.ip }, 'user.register', 'user', user.id);
    res.status(201).json({ user, verificationUrl });
  } catch (err) { next(err); }
});

router.post('/verify-email', authLimiter, async (req, res, next) => {
  try {
    const { token } = req.body || {};
    if (!token) return res.status(400).json({ error: 'Verification token is required' });
    const { rows } = await query(
      `UPDATE users SET email_verified_at = now(), email_token = NULL
       WHERE email_token = $1 AND email_verified_at IS NULL
       RETURNING id, email, first_name, last_name, role, email_verified_at`,
      [String(token)]
    );
    if (!rows.length) return res.status(400).json({ error: 'Invalid or already-used verification link' });
    await audit({ user: rows[0], ip: req.ip }, 'user.verify_email', 'user', rows[0].id);
    res.json({ user: rows[0] });
  } catch (err) { next(err); }
});

router.post('/resend-verification', authLimiter, async (req, res, next) => {
  try {
    const { email } = req.body || {};
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [String(email || '').toLowerCase()]);
    if (rows.length && !rows[0].email_verified_at) {
      const token = crypto.randomBytes(32).toString('hex');
      await query('UPDATE users SET email_token = $2 WHERE id = $1', [rows[0].id, token]);
      sendVerification({ ...rows[0], email_token: token });
    }
    // Same response whether or not the account exists (no account enumeration).
    res.json({ ok: true });
  } catch (err) { next(err); }
});


router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const { email, password, mfaCode } = req.body || {};
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [String(email || '').toLowerCase()]);
    const user = rows[0];
    const ok = user && (await bcrypt.compare(String(password || ''), user.password_hash));
    if (!ok || user.status !== 'active') {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    if (user.mfa_enabled) {
      if (!mfaCode) return res.status(401).json({ error: 'MFA_CODE_REQUIRED' });
      if (!verifyToken(user.mfa_secret, String(mfaCode))) {
        return res.status(401).json({ error: 'Invalid authentication code' });
      }
    }
    const sessionToken = issueSession(res, user);
    await audit({ user, ip: req.ip }, 'user.login', 'user', user.id);
    res.json({
      user: {
        id: user.id, email: user.email, first_name: user.first_name,
        last_name: user.last_name, role: user.role,
        email_verified_at: user.email_verified_at, mfa_enabled: user.mfa_enabled,
        currency: user.currency || 'USD'
      },
      // Stored per tab by the client so separate tabs can hold separate
      // sessions (client in one, staff console in another).
      token: sessionToken
    });
  } catch (err) { next(err); }
});

router.post('/logout', (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});


router.post('/forgot-password', authLimiter, async (req, res, next) => {
  try {
    const { email } = req.body || {};
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [String(email || '').toLowerCase()]);
    if (rows.length) {
      const token = crypto.randomBytes(32).toString('hex');
      await query(
        `INSERT INTO password_resets (user_id, token, expires_at)
         VALUES ($1,$2, now() + interval '1 hour')`,
        [rows[0].id, token]
      );
      const url = `${process.env.PUBLIC_URL || 'https://goodamericalawfirm.com'}/reset-password?token=${token}`;
      console.log(`[email] password reset link for ${rows[0].email}: ${url}`);
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/reset-password', authLimiter, async (req, res, next) => {
  try {
    const { token, password } = req.body || {};
    if (!password || String(password).length < 10) {
      return res.status(400).json({ error: 'Password must be at least 10 characters' });
    }
    const { rows } = await query(
      `SELECT * FROM password_resets
       WHERE token = $1 AND used_at IS NULL AND expires_at > now()`,
      [String(token || '')]
    );
    if (!rows.length) return res.status(400).json({ error: 'Invalid or expired reset link' });
    const hash = await bcrypt.hash(String(password), 12);
    await withTransaction(async (client) => {
      await client.query('UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1',
        [rows[0].user_id, hash]);
      await client.query('UPDATE password_resets SET used_at = now() WHERE id = $1', [rows[0].id]);
    });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// --- MFA (TOTP) ---
router.post('/mfa/setup', requireAuth, async (req, res, next) => {
  try {
    const secret = generateSecret();
    await query('UPDATE users SET mfa_secret = $2, mfa_enabled = FALSE WHERE id = $1',
      [req.user.id, secret]);
    await audit(req, 'user.mfa_setup_initiated', 'user', req.user.id);
    res.json({ secret, otpauthUrl: otpauthUrl(secret, req.user.email) });
  } catch (err) { next(err); }
});

router.post('/mfa/enable', requireAuth, async (req, res, next) => {
  try {
    const { code } = req.body || {};
    const { rows } = await query('SELECT mfa_secret FROM users WHERE id = $1', [req.user.id]);
    const secret = rows[0]?.mfa_secret;
    if (!secret || !verifyToken(secret, String(code || ''))) {
      return res.status(400).json({ error: 'Invalid authentication code' });
    }
    await query('UPDATE users SET mfa_enabled = TRUE, updated_at = now() WHERE id = $1', [req.user.id]);
    await audit(req, 'user.mfa_enabled', 'user', req.user.id);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/mfa/disable', requireAuth, async (req, res, next) => {
  try {
    const { code, password } = req.body || {};
    const { rows } = await query('SELECT mfa_secret, password_hash FROM users WHERE id = $1', [req.user.id]);
    const user = rows[0];
    const pwOk = user && (await bcrypt.compare(String(password || ''), user.password_hash));
    const codeOk = user?.mfa_secret && verifyToken(user.mfa_secret, String(code || ''));
    if (!pwOk || !codeOk) {
      return res.status(400).json({ error: 'Password and current authentication code are required' });
    }
    await query('UPDATE users SET mfa_enabled = FALSE, mfa_secret = NULL, updated_at = now() WHERE id = $1',
      [req.user.id]);
    await audit(req, 'user.mfa_disabled', 'user', req.user.id);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

export default router;
