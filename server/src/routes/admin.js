import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../db/pool.js';
import { notFound, unauthorized, wrap } from '../lib/errors.js';
import { UUID_RE } from '../lib/eventView.js';
import { loginSchema, parse } from '../lib/schemas.js';
import { clearAuthCookie, optionalAdmin, requireAdmin, setAuthCookie } from '../middleware/auth.js';

const router = Router();
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

router.post(
  '/auth/login',
  wrap(async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const { rows } = await query('SELECT * FROM admins WHERE lower(email) = $1', [email]);
    const admin = rows[0];
    const ok = await bcrypt.compare(password, admin ? admin.password_hash : DUMMY_HASH);
    if (!admin || !ok) throw unauthorized('Incorrect email or password');
    setAuthCookie(res, { sub: admin.id, role: 'admin' });
    res.json({ admin: { id: admin.id, email: admin.email } });
  }),
);
router.post('/auth/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});
router.get('/auth/me', optionalAdmin, (req, res) => res.json({ admin: req.admin ?? null }));

router.use(requireAdmin);

router.get(
  '/overview',
  wrap(async (req, res) => {
    const { rows } = await query(
      `SELECT (SELECT COUNT(*) FROM organizations) AS organizations,
              (SELECT COUNT(*) FROM organizations WHERE is_active) AS active_organizations,
              (SELECT COUNT(*) FROM events) AS events,
              (SELECT COUNT(*) FROM events WHERE status = 'published' AND taken_down = FALSE) AS published_events,
              (SELECT COUNT(*) FROM registrations) AS registrations`,
    );
    res.json(rows[0]);
  }),
);

router.get(
  '/organizations',
  wrap(async (req, res) => {
    const { rows } = await query(
      `SELECT o.id, o.name, o.email, o.phone, o.logo_url, o.is_active, o.created_at,
              (SELECT COUNT(*) FROM events e WHERE e.org_id = o.id) AS events,
              (SELECT COUNT(*) FROM registrations r JOIN events e ON e.id = r.event_id WHERE e.org_id = o.id) AS registrations
         FROM organizations o ORDER BY o.created_at DESC LIMIT 500`,
    );
    res.json({ organizations: rows });
  }),
);

router.patch(
  '/organizations/:id/active',
  wrap(async (req, res) => {
    const { is_active } = parse(z.object({ is_active: z.boolean() }), req.body);
    if (!UUID_RE.test(req.params.id)) throw notFound('Organization not found');
    const { rows } = await query('UPDATE organizations SET is_active = $2 WHERE id = $1 RETURNING id, is_active', [req.params.id, is_active]);
    if (!rows[0]) throw notFound('Organization not found');
    res.json(rows[0]);
  }),
);

router.get(
  '/events',
  wrap(async (req, res) => {
    const { rows } = await query(
      `SELECT e.id, e.name, e.slug, e.status, e.event_date, e.taken_down, e.taken_down_reason, e.created_at,
              o.name AS organization_name, o.id AS org_id,
              (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) AS registrations
         FROM events e JOIN organizations o ON o.id = e.org_id ORDER BY e.created_at DESC LIMIT 500`,
    );
    res.json({ events: rows });
  }),
);

router.patch(
  '/events/:id/takedown',
  wrap(async (req, res) => {
    const { taken_down, reason } = parse(z.object({ taken_down: z.boolean(), reason: z.string().trim().max(500).default('') }), req.body);
    if (!UUID_RE.test(req.params.id)) throw notFound('Event not found');
    const { rows } = await query(
      `UPDATE events SET taken_down = $2, taken_down_reason = $3, updated_at = now() WHERE id = $1 RETURNING id, taken_down, taken_down_reason`,
      [req.params.id, taken_down, taken_down ? reason : null],
    );
    if (!rows[0]) throw notFound('Event not found');
    res.json(rows[0]);
  }),
);

export default router;
