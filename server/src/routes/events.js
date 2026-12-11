import { Router } from 'express';
import { query, withTx } from '../db/pool.js';
import { badRequest, conflict, forbidden, notFound, wrap } from '../lib/errors.js';
import { buildBundle, loadEventParts, UUID_RE } from '../lib/eventView.js';
import { defaultFormFields, defaultPage } from '../lib/defaults.js';
import { eventDetailsSchema, formSchema, pageSchema, parse, ticketsSchema } from '../lib/schemas.js';
import { randomCode, slugify } from '../lib/util.js';
import { requireOrg } from '../middleware/auth.js';
import participants from './participants.js';

const router = Router();
router.use(requireOrg);

const DETAIL_COLS = [
  'name', 'description', 'category', 'event_date', 'start_time', 'end_time', 'mode', 'venue',
  'organizer_name', 'contact_email', 'contact_phone', 'banner_url', 'logo_url', 'promo_video_url',
];

/**
 * Authorization boundary: every event lookup is scoped to the logged-in organization.
 * A foreign or malformed id is indistinguishable from a missing one (404).
 */
async function ownedEvent(req, db = { query }, { lock = false } = {}) {
  const id = req.params.id;
  if (!UUID_RE.test(id)) throw notFound('Event not found');
  const { rows } = await db.query(`SELECT * FROM events WHERE id = $1 AND org_id = $2 ${lock ? 'FOR UPDATE' : ''}`, [id, req.org.id]);
  if (!rows[0]) throw notFound('Event not found');
  return rows[0];
}

async function uniqueSlug(db, name) {
  const base = slugify(name);
  for (let i = 0; i < 6; i++) {
    const candidate = i === 0 ? base : `${base}-${randomCode(4).toLowerCase()}`;
    const { rowCount } = await db.query('SELECT 1 FROM events WHERE slug = $1', [candidate]);
    if (!rowCount) return candidate;
  }
  return `${base}-${randomCode(8).toLowerCase()}`;
}

// ---------- List / create ----------
router.get(
  '/',
  wrap(async (req, res) => {
    const { rows } = await query(
      `SELECT e.id, e.name, e.slug, e.category, e.event_date, e.start_time, e.end_time, e.mode, e.venue, e.banner_url,
              e.status, e.registration_closed, e.taken_down, e.created_at,
              (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) AS registrations
         FROM events e WHERE e.org_id = $1 ORDER BY e.event_date DESC, e.created_at DESC`,
      [req.org.id],
    );
    res.json({ events: rows });
  }),
);

router.post(
  '/',
  wrap(async (req, res) => {
    const data = parse(eventDetailsSchema, req.body);
    const event = await withTx(async (db) => {
      const slug = await uniqueSlug(db, data.name);
      const page = defaultPage(data);
      const cols = ['org_id', 'slug', 'page', ...DETAIL_COLS];
      const vals = [req.org.id, slug, JSON.stringify(page), ...DETAIL_COLS.map((c) => data[c])];
      const { rows } = await db.query(
        `INSERT INTO events (${cols.join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`,
        vals,
      );
      const ev = rows[0];
      for (const [i, f] of defaultFormFields().entries()) {
        await db.query(
          `INSERT INTO form_fields (event_id, key, label, type, required, options, rules, system_key, position)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [ev.id, f.key, f.label, f.type, f.required, JSON.stringify(f.options), JSON.stringify(f.rules), f.system_key, i],
        );
      }
      await db.query(`INSERT INTO ticket_categories (event_id, name, description, quantity, position) VALUES ($1,'General','General admission',100,0)`, [ev.id]);
      return ev;
    });
    res.status(201).json({ event });
  }),
);

// Participant routes live in their own module, nested under /:id.
router.use('/:id', (req, res, next) => (UUID_RE.test(req.params.id) ? next() : next(notFound('Event not found'))));
router.use('/:id', participants);

// ---------- Read ----------
router.get(
  '/:id',
  wrap(async (req, res) => {
    const event = await ownedEvent(req);
    res.json(await buildBundle(event));
  }),
);

// ---------- Update details ----------
router.put(
  '/:id',
  wrap(async (req, res) => {
    const event = await ownedEvent(req);
    const data = parse(eventDetailsSchema, req.body);
    const sets = DETAIL_COLS.map((c, i) => `${c} = $${i + 3}`).join(', ');
    const { rows } = await query(`UPDATE events SET ${sets}, updated_at = now() WHERE id = $1 AND org_id = $2 RETURNING *`, [
      event.id,
      req.org.id,
      ...DETAIL_COLS.map((c) => data[c]),
    ]);
    res.json({ event: rows[0] });
  }),
);

// ---------- Landing page ----------
router.put(
  '/:id/page',
  wrap(async (req, res) => {
    const event = await ownedEvent(req);
    const page = parse(pageSchema, req.body);
    const { rows } = await query('UPDATE events SET page = $3, updated_at = now() WHERE id = $1 AND org_id = $2 RETURNING page', [
      event.id,
      req.org.id,
      JSON.stringify(page),
    ]);
    res.json({ page: rows[0].page });
  }),
);

// ---------- Registration form (replace-all, answers are keyed by stable field key) ----------
router.put(
  '/:id/form',
  wrap(async (req, res) => {
    const { fields } = parse(formSchema, req.body);
    await withTx(async (db) => {
      await ownedEvent(req, db, { lock: true });
      const id = req.params.id;
      await db.query('DELETE FROM form_fields WHERE event_id = $1', [id]);
      for (const [i, f] of fields.entries()) {
        await db.query(
          `INSERT INTO form_fields (event_id, key, label, type, required, options, rules, system_key, position)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [id, f.key, f.label, f.type, f.required, JSON.stringify(f.options), JSON.stringify(f.rules), f.system_key, i],
        );
      }
    });
    const { fields: saved } = await loadEventParts(req.params.id);
    res.json({ fields: saved });
  }),
);

// ---------- Tickets & registration window ----------
router.put(
  '/:id/tickets',
  wrap(async (req, res) => {
    const input = parse(ticketsSchema, req.body);
    await withTx(async (db) => {
      const event = await ownedEvent(req, db, { lock: true });
      const { tickets: existing } = await loadEventParts(event.id, db);
      const existingById = new Map(existing.map((t) => [t.id, t]));
      const keepIds = new Set(input.tickets.filter((t) => t.id).map((t) => t.id));

      for (const t of input.tickets) {
        if (t.id && !existingById.has(t.id)) throw badRequest('Unknown ticket category');
        if (t.id && t.quantity < existingById.get(t.id).sold) {
          throw conflict(`"${t.name}" already has ${existingById.get(t.id).sold} registrations; quantity cannot go below that`);
        }
      }
      for (const t of existing) {
        if (!keepIds.has(t.id)) {
          if (t.sold > 0) throw conflict(`"${t.name}" has registrations and cannot be removed`);
          await db.query('DELETE FROM ticket_categories WHERE id = $1 AND event_id = $2', [t.id, event.id]);
        }
      }
      const totalSold = existing.reduce((n, t) => n + t.sold, 0);
      if (input.max_registrations != null && input.max_registrations < totalSold) {
        throw conflict(`The event already has ${totalSold} registrations; the limit cannot be lower`);
      }
      for (const [i, t] of input.tickets.entries()) {
        if (t.id) {
          await db.query('UPDATE ticket_categories SET name=$3, description=$4, quantity=$5, position=$6 WHERE id=$1 AND event_id=$2', [t.id, event.id, t.name, t.description, t.quantity, i]);
        } else {
          await db.query('INSERT INTO ticket_categories (event_id, name, description, quantity, position) VALUES ($1,$2,$3,$4,$5)', [event.id, t.name, t.description, t.quantity, i]);
        }
      }
      await db.query('UPDATE events SET max_registrations=$2, reg_start=$3, reg_end=$4, updated_at=now() WHERE id=$1', [
        event.id,
        input.max_registrations,
        input.reg_start,
        input.reg_end,
      ]);
    });
    const event = await ownedEvent(req);
    res.json(await buildBundle(event));
  }),
);

// ---------- Status actions ----------
async function setStatus(req, res, { allowedFrom, apply, error }) {
  const event = await ownedEvent(req);
  if (event.taken_down && apply.status === 'published') throw forbidden('This event was taken down by the platform admin and cannot be published.');
  if (!allowedFrom.includes(event.status)) throw conflict(error);
  const sets = Object.keys(apply).map((k, i) => `${k} = $${i + 3}`);
  const { rows } = await query(`UPDATE events SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 AND org_id = $2 RETURNING *`, [
    event.id,
    req.org.id,
    ...Object.values(apply),
  ]);
  res.json(await buildBundle(rows[0]));
}

router.post(
  '/:id/publish',
  wrap(async (req, res) => {
    const event = await ownedEvent(req);
    const { tickets } = await loadEventParts(event.id);
    if (tickets.length === 0) throw badRequest('Add at least one ticket category before publishing');
    if (!event.page?.sections) throw badRequest('Build your landing page before publishing');
    return setStatus(req, res, { allowedFrom: ['draft', 'unpublished'], apply: { status: 'published' }, error: 'Only draft or unpublished events can be published' });
  }),
);
router.post('/:id/unpublish', wrap((req, res) => setStatus(req, res, { allowedFrom: ['published'], apply: { status: 'unpublished' }, error: 'Only published events can be unpublished' })));
router.post('/:id/close-registration', wrap((req, res) => setStatus(req, res, { allowedFrom: ['draft', 'published', 'unpublished'], apply: { registration_closed: true }, error: 'Registrations cannot be changed for a cancelled event' })));
router.post('/:id/reopen-registration', wrap((req, res) => setStatus(req, res, { allowedFrom: ['draft', 'published', 'unpublished'], apply: { registration_closed: false }, error: 'Registrations cannot be changed for a cancelled event' })));
router.post('/:id/cancel', wrap((req, res) => setStatus(req, res, { allowedFrom: ['published', 'unpublished'], apply: { status: 'cancelled', registration_closed: true }, error: 'Only published or unpublished events can be cancelled. Delete a draft instead.' })));

router.delete(
  '/:id',
  wrap(async (req, res) => {
    const event = await ownedEvent(req);
    await query('DELETE FROM events WHERE id = $1 AND org_id = $2', [event.id, req.org.id]);
    res.json({ ok: true });
  }),
);

export default router;
