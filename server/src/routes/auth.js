import { Router } from 'express';
import bcrypt from 'bcryptjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { query } from '../db/pool.js';
import { badRequest, forbidden, unauthorized, wrap } from '../lib/errors.js';
import { loginSchema, orgRegisterSchema, parse } from '../lib/schemas.js';
import { imageUpload, fileUrl, UPLOAD_DIR } from '../lib/upload.js';
import { clearAuthCookie, optionalOrg, setAuthCookie } from '../middleware/auth.js';

const router = Router();

const publicOrg = (o) => ({ id: o.id, name: o.name, email: o.email, phone: o.phone, logo_url: o.logo_url, description: o.description });

// Used to equalise timing when the email does not exist (avoids user enumeration by response time).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

router.post(
  '/register',
  imageUpload.single('logo'),
  wrap(async (req, res) => {
    try {
      const data = parse(orgRegisterSchema, req.body);
      const hash = await bcrypt.hash(data.password, 10);
      const { rows } = await query(
        `INSERT INTO organizations (name, email, phone, password_hash, logo_url, description)
         VALUES ($1,$2,$3,$4,$5,$6)
         RETURNING id, name, email, phone, logo_url, description`,
        [data.name, data.email, data.phone, hash, fileUrl(req.file), data.description],
      );
      setAuthCookie(res, { sub: rows[0].id, role: 'org' });
      res.status(201).json({ organization: publicOrg(rows[0]) });
    } catch (err) {
      // Don't leave an orphaned logo behind if sign-up failed.
      if (req.file) await fs.unlink(path.join(UPLOAD_DIR, req.file.filename)).catch(() => {});
      if (err.code === '23505') throw badRequest('An account with this email already exists', { email: 'Email already registered' });
      throw err;
    }
  }),
);

router.post(
  '/login',
  wrap(async (req, res) => {
    const { email, password } = parse(loginSchema, req.body);
    const { rows } = await query('SELECT * FROM organizations WHERE lower(email) = $1', [email]);
    const org = rows[0];
    const ok = await bcrypt.compare(password, org ? org.password_hash : DUMMY_HASH);
    if (!org || !ok) throw unauthorized('Incorrect email or password');
    if (!org.is_active) throw forbidden('This organization account has been deactivated. Contact support.');
    setAuthCookie(res, { sub: org.id, role: 'org' });
    res.json({ organization: publicOrg(org) });
  }),
);

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

// Session probe: 200 with null when logged out, so anonymous page loads don't log 401 errors.
router.get('/me', optionalOrg, (req, res) => res.json({ organization: req.org ? publicOrg(req.org) : null }));

export default router;
