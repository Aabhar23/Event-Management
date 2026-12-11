import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { defaultFormFields, defaultPage } from '../lib/defaults.js';
import { pool, withTx } from './pool.js';

const DEMO = { name: 'Demo Organization', email: 'demo@example.com', password: 'Demo@12345', phone: '+91 9876543210' };

await withTx(async (db) => {
  // Admin
  await db.query(
    `INSERT INTO admins (email, password_hash) VALUES ($1,$2)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [config.admin.email.toLowerCase(), await bcrypt.hash(config.admin.password, 10)],
  );

  // Demo organization (skipped if it exists)
  const existing = await db.query('SELECT id FROM organizations WHERE lower(email) = $1', [DEMO.email]);
  if (existing.rowCount) return console.log('Demo organization already exists; skipping demo data.');

  const org = (
    await db.query(
      `INSERT INTO organizations (name, email, phone, password_hash, description) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [DEMO.name, DEMO.email, DEMO.phone, await bcrypt.hash(DEMO.password, 10), 'A demo organization with sample events.'],
    )
  ).rows[0];

  const makeEvent = async ({ name, slug, daysFromNow, status }) => {
    const date = new Date(Date.now() + daysFromNow * 86_400_000).toISOString().slice(0, 10);
    const base = {
      name, description: `Join us for ${name}: talks, workshops and networking.`, venue: 'Convention Centre, Bengaluru',
      contact_email: DEMO.email, contact_phone: DEMO.phone,
    };
    const { rows } = await db.query(
      `INSERT INTO events (org_id, name, slug, description, category, event_date, start_time, end_time, mode, venue, organizer_name,
                           contact_email, contact_phone, status, page)
       VALUES ($1,$2,$3,$4,'Conference',$5,'10:00','17:00','offline',$6,$7,$8,$9,$10,$11) RETURNING id`,
      [org.id, name, slug, base.description, date, base.venue, DEMO.name, base.contact_email, base.contact_phone, status, JSON.stringify(defaultPage(base))],
    );
    const id = rows[0].id;
    for (const [i, f] of defaultFormFields().entries()) {
      await db.query(
        `INSERT INTO form_fields (event_id, key, label, type, required, options, rules, system_key, position) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [id, f.key, f.label, f.type, f.required, '[]', '{}', f.system_key, i],
      );
    }
    const tickets = [];
    for (const [i, [tname, qty]] of [['General', 100], ['Student Pass', 50], ['VIP', 10]].entries()) {
      const t = await db.query(`INSERT INTO ticket_categories (event_id, name, quantity, position) VALUES ($1,$2,$3,$4) RETURNING id`, [id, tname, qty, i]);
      tickets.push(t.rows[0].id);
    }
    return { id, tickets };
  };

  const upcoming = await makeEvent({ name: 'TechFest 2027', slug: 'techfest-2027', daysFromNow: 45, status: 'published' });
  await makeEvent({ name: 'Startup Pitch Night', slug: 'startup-pitch-night', daysFromNow: 10, status: 'draft' });
  await makeEvent({ name: 'DevOps Meetup 2026', slug: 'devops-meetup-2026', daysFromNow: -30, status: 'published' });

  const people = ['Asha Verma', 'Rohan Mehta', 'Priya Nair', 'Kabir Singh', 'Meera Iyer'];
  for (const [i, p] of people.entries()) {
    const email = `${p.split(' ')[0].toLowerCase()}@example.com`;
    await db.query(
      `INSERT INTO registrations (reg_code, event_id, ticket_category_id, name, email, phone, answers, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7, now() - ($8 || ' days')::interval)`,
      [
        `TECH-SEED${i}ABC`, upcoming.id, upcoming.tickets[i % 3], p, email, `+91 98765000${i}0`,
        JSON.stringify({ full_name: { label: 'Full name', value: p }, email: { label: 'Email address', value: email } }),
        String(i),
      ],
    );
  }
  console.log('Seeded demo organization, 3 events and 5 registrations.');
});

console.log(`Admin ready: ${config.admin.email}`);
console.log(`Demo org:    ${DEMO.email} / ${DEMO.password}`);
await pool.end();
