import { query } from '../db/pool.js';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Load form fields and ticket categories (with sold/remaining) for an event. Accepts a pg client or the pool. */
export async function loadEventParts(eventId, db = { query }) {
  const [fields, tickets] = await Promise.all([
    db.query(
      `SELECT id, key, label, type, required, options, rules, system_key, position
         FROM form_fields WHERE event_id = $1 ORDER BY position`,
      [eventId],
    ),
    db.query(
      `SELECT t.id, t.name, t.description, t.quantity, t.position, COUNT(r.id) AS sold
         FROM ticket_categories t
         LEFT JOIN registrations r ON r.ticket_category_id = t.id
        WHERE t.event_id = $1
        GROUP BY t.id
        ORDER BY t.position`,
      [eventId],
    ),
  ]);
  const ticketRows = tickets.rows.map((t) => ({ ...t, remaining: Math.max(0, t.quantity - t.sold) }));
  return { fields: fields.rows, tickets: ticketRows };
}

/**
 * Work out whether registrations are currently open and why not, plus total seats left.
 * `now` is injectable for testing.
 */
export function registrationState(event, tickets, now = new Date()) {
  const totalSold = tickets.reduce((n, t) => n + t.sold, 0);
  const ticketSeats = tickets.reduce((n, t) => n + t.remaining, 0);
  const remaining = event.max_registrations == null ? ticketSeats : Math.max(0, Math.min(ticketSeats, event.max_registrations - totalSold));

  let reason = null;
  if (event.status === 'cancelled') reason = 'cancelled';
  else if (event.status !== 'published') reason = 'not_published';
  else if (event.registration_closed) reason = 'closed';
  else if (event.reg_start && now < new Date(event.reg_start)) reason = 'not_started';
  else if (event.reg_end && now > new Date(event.reg_end)) reason = 'ended';
  else if (tickets.length === 0 || remaining <= 0) reason = 'sold_out';

  return { open: reason === null, reason, remaining, total_sold: totalSold };
}

const PRIVATE_EVENT_KEYS = ['org_id', 'taken_down', 'taken_down_reason', 'created_at', 'updated_at', 'registration_closed'];

/** What a public visitor is allowed to see. */
export function toPublicEvent(event) {
  const out = { ...event };
  for (const k of PRIVATE_EVENT_KEYS) delete out[k];
  return out;
}

export async function buildBundle(event, db) {
  const { fields, tickets } = await loadEventParts(event.id, db);
  return { event, fields, tickets, registration: registrationState(event, tickets) };
}
