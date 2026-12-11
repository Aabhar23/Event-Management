import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { query } from '../db/pool.js';
import { forbidden, unauthorized, wrap } from '../lib/errors.js';

const COOKIE = 'token';
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;

export function setAuthCookie(res, payload) {
  const token = jwt.sign(payload, config.jwtSecret, { expiresIn: '7d' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: MAX_AGE,
    path: '/',
  });
}

export const clearAuthCookie = (res) => res.clearCookie(COOKIE, { path: '/' });

function readToken(req) {
  const token = req.cookies?.[COOKIE];
  if (!token) throw unauthorized();
  try {
    return jwt.verify(token, config.jwtSecret);
  } catch {
    throw unauthorized('Your session has expired. Please log in again.');
  }
}

/** Organization auth. Re-checks the DB so deactivated orgs lose access immediately. */
export const requireOrg = wrap(async (req, res, next) => {
  const payload = readToken(req);
  if (payload.role !== 'org') throw forbidden();
  const { rows } = await query(
    'SELECT id, name, email, phone, logo_url, description, is_active, created_at FROM organizations WHERE id = $1',
    [payload.sub],
  );
  const org = rows[0];
  if (!org) throw unauthorized();
  if (!org.is_active) throw forbidden('This organization account has been deactivated.');
  req.org = org;
  next();
});

/** Wrap a guard so "not logged in" yields req[prop] = null instead of an error (used by /me probes). */
const optional = (guard, prop) => (req, res, next) =>
  guard(req, res, (err) => {
    if (err && ![401, 403].includes(err.status)) return next(err);
    if (err) req[prop] = null;
    next();
  });

export const requireAdmin = wrap(async (req, res, next) => {
  const payload = readToken(req);
  if (payload.role !== 'admin') throw forbidden();
  const { rows } = await query('SELECT id, email FROM admins WHERE id = $1', [payload.sub]);
  if (!rows[0]) throw unauthorized();
  req.admin = rows[0];
  next();
});

export const optionalOrg = optional(requireOrg, 'org');
export const optionalAdmin = optional(requireAdmin, 'admin');
