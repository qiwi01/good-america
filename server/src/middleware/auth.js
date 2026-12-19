import jwt from 'jsonwebtoken';
import { query } from '../db/pool.js';

const COOKIE_NAME = 'gal_session';

export function issueSession(res, user) {
  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '12h' }
  );
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 12 * 60 * 60 * 1000,
    path: '/'
  });
}

export function clearSession(res) {
  res.clearCookie(COOKIE_NAME, { path: '/' });
}

export function getSession(req) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
}

export async function requireAuth(req, res, next) {
  const session = getSession(req);
  if (!session) return res.status(401).json({ error: 'Authentication required' });
  const { rows } = await query(
    'SELECT id, email, first_name, last_name, role, email_verified_at, mfa_enabled, phone, status, currency, created_at FROM users WHERE id = $1',
    [session.sub]
  );
  const user = rows[0];
  if (!user || user.status !== 'active') {
    return res.status(401).json({ error: 'Account unavailable' });
  }
  req.user = user;
  next();
}

export function requireVerified(req, res, next) {
  if (!req.user?.email_verified_at) {
    return res.status(403).json({ error: 'Email verification required' });
  }
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

// The full operations console belongs to super admins (role 'admin') and
// compliance officers. A 'mini_admin' is allowed into the console but is scoped
// to the single user they searched for, so every global listing and every
// account-level change is gated behind this guard.
export const SUPER_ADMIN_ROLES = ['admin', 'compliance'];

export function isSuperAdmin(user) {
  return Boolean(user) && SUPER_ADMIN_ROLES.includes(user.role);
}

export function requireSuperAdmin(req, res, next) {
  if (!isSuperAdmin(req.user)) {
    return res.status(403).json({ error: 'Super admin access required' });
  }
  next();
}
