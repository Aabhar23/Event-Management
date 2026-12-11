import { Router } from 'express';
import { query } from '../db/pool.js';
import { wrap } from '../lib/errors.js';
import { requireOrg } from '../middleware/auth.js';

const router = Router();
router.use(requireOrg);

// "Active" = published, not cancelled/taken down, and not yet finished. "Upcoming"/"past" use the event date (DB server date, UTC).
router.get(
  '/',
  wrap(async (req, res) => {
    const orgId = req.org.id;
    const eventCols = `e.id, e.name, e.slug, e.event_date, e.start_time, e.status, e.banner_url, e.taken_down,
                       (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) AS registrations`;
    const [totals, upcoming, past, recent] = await Promise.all([
      query(
        `SELECT
           (SELECT COUNT(*) FROM events WHERE org_id = $1) AS total_events,
           (SELECT COUNT(*) FROM events WHERE org_id = $1 AND status = 'published' AND taken_down = FALSE AND event_date >= CURRENT_DATE) AS active_events,
           (SELECT COUNT(*) FROM registrations r JOIN events e ON e.id = r.event_id WHERE e.org_id = $1) AS total_registrations`,
        [orgId],
      ),
      query(`SELECT ${eventCols} FROM events e WHERE e.org_id = $1 AND e.event_date >= CURRENT_DATE AND e.status <> 'cancelled' ORDER BY e.event_date ASC, e.start_time ASC LIMIT 5`, [orgId]),
      query(`SELECT ${eventCols} FROM events e WHERE e.org_id = $1 AND (e.event_date < CURRENT_DATE OR e.status = 'cancelled') ORDER BY e.event_date DESC LIMIT 5`, [orgId]),
      query(
        `SELECT r.id, r.reg_code, r.name, r.email, r.created_at, e.id AS event_id, e.name AS event_name, t.name AS ticket_name
           FROM registrations r
           JOIN events e ON e.id = r.event_id
           JOIN ticket_categories t ON t.id = r.ticket_category_id
          WHERE e.org_id = $1 ORDER BY r.created_at DESC LIMIT 8`,
        [orgId],
      ),
    ]);
    res.json({ totals: totals.rows[0], upcoming: upcoming.rows, past: past.rows, recent: recent.rows });
  }),
);

export default router;
