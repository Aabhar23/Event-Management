import { Router } from 'express';
import { query, withTx } from '../db/pool.js';
import { badRequest, conflict, notFound, wrap } from '../lib/errors.js';
import { buildBundle, loadEventParts, registrationState, toPublicEvent } from '../lib/eventView.js';
import { registerSchema, parse } from '../lib/schemas.js';
import { validateAnswers } from '../lib/formValidation.js';
import { sendRegistrationEmail, ticketQrDataUrl } from '../lib/email.js';
import { randomCode } from '../lib/util.js';

const router = Router();

/** Only published/cancelled events of active organizations that were not taken down are public. */
const VISIBLE_SQL = `e.slug = $1 AND e.status IN ('published','cancelled') AND e.taken_down = FALSE AND o.is_active = TRUE`;

router.get(
  '/events/:slug',
  wrap(async (req, res) => {
    const { rows } = await query(`SELECT e.* FROM events e JOIN organizations o ON o.id = e.org_id WHERE ${VISIBLE_SQL}`, [req.params.slug]);
    if (!rows[0]) throw notFound('This event is not available');
    const bundle = await buildBundle(rows[0]);
    res.json({
      ...bundle,
      event: toPublicEvent(bundle.event),
      // Don't leak internal ids of form fields; keys are enough for the public form.
      fields: bundle.fields.map(({ id, position, ...f }) => f),
    });
  }),
);

router.post(
  '/events/:slug/register',
  wrap(async (req, res) => {
    const input = parse(registerSchema, req.body);

    const result = await withTx(async (db) => {
      // Row lock serialises concurrent registrations for the same event, so capacity checks cannot race.
      const { rows } = await db.query(
        `SELECT e.* FROM events e JOIN organizations o ON o.id = e.org_id WHERE ${VISIBLE_SQL} FOR UPDATE OF e`,
        [req.params.slug],
      );
      const event = rows[0];
      if (!event) throw notFound('This event is not available');

      const { fields, tickets } = await loadEventParts(event.id, db);
      const state = registrationState(event, tickets);
      if (!state.open) {
        const messages = {
          cancelled: 'This event has been cancelled.',
          not_published: 'Registrations are not open for this event.',
          closed: 'Registrations are closed for this event.',
          not_started: 'Registrations have not started yet.',
          ended: 'The registration period has ended.',
          sold_out: 'Sorry, this event is sold out.',
        };
        throw conflict(messages[state.reason], { reason: state.reason });
      }

      const ticket = tickets.find((t) => t.id === input.ticketId);
      if (!ticket) throw badRequest('Choose a valid ticket category', { ticketId: 'Choose a valid ticket category' });
      if (ticket.remaining <= 0) throw conflict(`"${ticket.name}" is sold out. Please pick another category.`, { ticketId: 'This category is sold out' });

      const { clean, errors } = validateAnswers(fields, input.answers);
      if (Object.keys(errors).length) throw badRequest('Please fix the highlighted fields', errors);

      const byKey = (sk) => fields.find((f) => f.system_key === sk);
      const name = clean[byKey('name').key];
      const email = clean[byKey('email').key];
      const phoneField = byKey('phone');
      const phone = phoneField ? (clean[phoneField.key] ?? '') : '';

      const answers = {};
      for (const f of fields) if (clean[f.key] !== undefined) answers[f.key] = { label: f.label, value: clean[f.key] };

      let registration;
      try {
        const ins = await db.query(
          `INSERT INTO registrations (reg_code, event_id, ticket_category_id, name, email, phone, answers)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, reg_code, name, email, created_at`,
          [`${event.slug.replace(/[^a-z0-9]/g, '').slice(0, 4).toUpperCase() || 'EVT'}-${randomCode(8)}`, event.id, ticket.id, name, email, phone, JSON.stringify(answers)],
        );
        registration = ins.rows[0];
      } catch (err) {
        if (err.code === '23505' && err.constraint === 'registrations_event_email_uq') {
          throw conflict('This email is already registered for the event', { [byKey('email').key]: 'Already registered with this email' });
        }
        throw err;
      }
      return { event, registration, ticketName: ticket.name };
    });

    // Email is sent after commit and never blocks or fails the registration.
    sendRegistrationEmail(result);
    res.status(201).json({ registration: { reg_code: result.registration.reg_code } });
  }),
);

// Confirmation / ticket page data. The registration code is the (unguessable) access token.
router.get(
  '/registrations/:code',
  wrap(async (req, res) => {
    const code = String(req.params.code).toUpperCase();
    const { rows } = await query(
      `SELECT r.reg_code, r.name, r.email, r.created_at, t.name AS ticket_name,
              e.name AS event_name, e.slug, e.event_date, e.start_time, e.end_time, e.mode, e.venue, e.banner_url, e.organizer_name, e.status
         FROM registrations r
         JOIN events e ON e.id = r.event_id
         JOIN ticket_categories t ON t.id = r.ticket_category_id
        WHERE r.reg_code = $1`,
      [code],
    );
    if (!rows[0]) throw notFound('Registration not found');
    res.json({ registration: rows[0], qr: await ticketQrDataUrl(rows[0].reg_code) });
  }),
);

export default router;
