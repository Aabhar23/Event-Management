import { Router } from 'express';
import { query } from '../db/pool.js';
import { notFound, wrap } from '../lib/errors.js';
import { UUID_RE, loadEventParts } from '../lib/eventView.js';
import { csvCell, slugify } from '../lib/util.js';

// Mounted at /api/events/:id (after requireOrg + id validation in events.js).
const router = Router({ mergeParams: true });

async function ownedEventRow(req) {
  const { rows } = await query('SELECT id, name, slug, max_registrations FROM events WHERE id = $1 AND org_id = $2', [req.params.id, req.org.id]);
  if (!rows[0]) throw notFound('Event not found');
  return rows[0];
}

const likeEscape = (s) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function buildFilter(eventId, q) {
  const where = ['r.event_id = $1'];
  const params = [eventId];
  const add = (sql, value) => {
    params.push(value);
    where.push(sql.replace('?', `$${params.length}`));
  };
  const search = typeof q.search === 'string' ? q.search.trim().slice(0, 100) : '';
  if (search) {
    params.push(`%${likeEscape(search)}%`);
    const p = `$${params.length}`;
    where.push(`(r.name ILIKE ${p} OR r.email ILIKE ${p} OR r.phone ILIKE ${p})`);
  }
  if (typeof q.ticket === 'string' && UUID_RE.test(q.ticket)) add('r.ticket_category_id = ?', q.ticket);
  if (typeof q.from === 'string' && DATE_RE.test(q.from)) add('r.created_at >= ?::date', q.from);
  if (typeof q.to === 'string' && DATE_RE.test(q.to)) add("r.created_at < (?::date + 1)", q.to);
  return { where: where.join(' AND '), params };
}

// ---------- Stats ----------
router.get(
  '/stats',
  wrap(async (req, res) => {
    const event = await ownedEventRow(req);
    const { tickets } = await loadEventParts(event.id);
    const total = tickets.reduce((n, t) => n + t.sold, 0);
    const ticketSeats = tickets.reduce((n, t) => n + t.remaining, 0);
    const remaining = event.max_registrations == null ? ticketSeats : Math.max(0, Math.min(ticketSeats, event.max_registrations - total));
    const { rows: overTime } = await query(
      `SELECT to_char((created_at AT TIME ZONE 'UTC')::date, 'YYYY-MM-DD') AS date, COUNT(*) AS count
         FROM registrations WHERE event_id = $1 GROUP BY 1 ORDER BY 1`,
      [event.id],
    );
    res.json({
      total,
      remaining,
      capacity: event.max_registrations ?? tickets.reduce((n, t) => n + t.quantity, 0),
      perTicket: tickets.map((t) => ({ id: t.id, name: t.name, quantity: t.quantity, sold: t.sold, remaining: t.remaining })),
      overTime,
    });
  }),
);

// ---------- List with search / filter / pagination ----------
router.get(
  '/registrations',
  wrap(async (req, res) => {
    const event = await ownedEventRow(req);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const { where, params } = buildFilter(event.id, req.query);
    const [items, count] = await Promise.all([
      query(
        `SELECT r.id, r.reg_code, r.name, r.email, r.phone, r.created_at, t.name AS ticket_name, r.ticket_category_id
           FROM registrations r JOIN ticket_categories t ON t.id = r.ticket_category_id
          WHERE ${where} ORDER BY r.created_at DESC LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
        params,
      ),
      query(`SELECT COUNT(*) AS total FROM registrations r WHERE ${where}`, params),
    ]);
    res.json({ items: items.rows, total: count.rows[0].total, page, limit });
  }),
);

// ---------- CSV export (declared before /:rid) ----------
router.get(
  '/registrations/export.csv',
  wrap(async (req, res) => {
    const event = await ownedEventRow(req);
    const { where, params } = buildFilter(event.id, req.query);
    const [{ rows }, { fields }] = await Promise.all([
      query(
        `SELECT r.reg_code, r.created_at, t.name AS ticket_name, r.name, r.email, r.phone, r.answers
           FROM registrations r JOIN ticket_categories t ON t.id = r.ticket_category_id
          WHERE ${where} ORDER BY r.created_at ASC LIMIT 50000`,
        params,
      ),
      loadEventParts(event.id),
    ]);

    // Columns: current form fields first, then any answers from fields that were later removed.
    const columns = new Map(fields.filter((f) => !f.system_key).map((f) => [f.key, f.label]));
    for (const r of rows) for (const [k, a] of Object.entries(r.answers)) if (!columns.has(k) && !['full_name', 'email', 'phone'].includes(k)) columns.set(k, a.label);

    const header = ['Registration ID', 'Registered at', 'Ticket', 'Name', 'Email', 'Phone', ...columns.values()];
    const lines = [header.map(csvCell).join(',')];
    for (const r of rows) {
      lines.push(
        [r.reg_code, r.created_at.toISOString(), r.ticket_name, r.name, r.email, r.phone, ...[...columns.keys()].map((k) => r.answers[k]?.value)].map(csvCell).join(','),
      );
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${slugify(event.name)}-participants.csv"`);
    res.send('﻿' + lines.join('\r\n')); // BOM so Excel opens UTF-8 correctly
  }),
);

// ---------- Single participant (full details) ----------
router.get(
  '/registrations/:rid',
  wrap(async (req, res) => {
    const event = await ownedEventRow(req);
    if (!UUID_RE.test(req.params.rid)) throw notFound('Participant not found');
    const { rows } = await query(
      `SELECT r.id, r.reg_code, r.name, r.email, r.phone, r.answers, r.created_at, t.name AS ticket_name
         FROM registrations r JOIN ticket_categories t ON t.id = r.ticket_category_id
        WHERE r.id = $1 AND r.event_id = $2`,
      [req.params.rid, event.id],
    );
    if (!rows[0]) throw notFound('Participant not found');
    res.json({ registration: rows[0] });
  }),
);

export default router;
