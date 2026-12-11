# Eventify: Event Management & Registration Platform

**Live demo:** https://event-platform-2ep0.onrender.com (free hosting, the first load after idle can take about a minute)

Organizations sign up, create events, design a public landing page with a no-code builder, define a custom registration form and ticket categories, publish a shareable link, and manage participants from a dashboard. All registrations are free.

## Tech stack and why

| Layer | Choice | Reason |
|---|---|---|
| Frontend | React 19 + Vite + React Router + Tailwind CSS v4 | Fast dev loop, small bundle (routes are code-split), utility CSS keeps the UI consistent and responsive. |
| Backend | Node.js 24 + Express 5 | Simple, widely understood; Express 5 forwards async errors automatically. |
| Database | **PostgreSQL on Neon** (raw SQL via `pg`) | The data is relational (org > events > tickets/fields > registrations) and needs constraints, transactions and row locks for capacity. JSONB covers the flexible parts (landing page layout, dynamic answers). Neon gives a free serverless Postgres. |
| Validation | Zod (server), mirrored rules on the client | One schema per payload; the server is always authoritative. |
| Auth | bcrypt (cost 10) + JWT in an `httpOnly`, `SameSite=Lax` cookie | Passwords hashed, token not readable by JavaScript. |
| Email | Nodemailer over SMTP | Works with any provider (Resend, Gmail app password, Mailtrap, SendGrid). Falls back to console logging when SMTP is not configured. |
| Files | Local disk (`server/uploads`) | Simple for local/demo use. See "Known issues" for hosting notes. |
| QR codes | `qrcode` | Rendered in the ticket page and attached inline to the confirmation email. |

## Run it locally

Requirements: Node 22+ (developed on Node 24) and a Neon (or any Postgres) database.

```powershell
npm run setup                     # installs root, server and client dependencies (run `npm i` once at the root first)
copy server\.env.example server\.env   # then fill in DATABASE_URL and JWT_SECRET
npm run migrate                   # creates the tables
npm run seed                      # admin account + demo organization with sample events
npm run dev                       # API on :4000, web app on http://localhost:5173
```

Run the automated API tests (server must be running, against a migrated and seeded DB):

```powershell
npm test
```

Production style (single server, no CORS): `npm run build` then `npm start`. Express serves `client/dist` and `/uploads`. Set `NODE_ENV=production` and `APP_URL` to your public URL.

### Environment variables (`server/.env.example`)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon connection string (`...?sslmode=require`) |
| `JWT_SECRET` | Long random string used to sign login cookies |
| `APP_URL` | Public URL of the app (links in emails). Dev: `http://localhost:5173` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Email provider. Leave `SMTP_HOST` empty to log emails instead of sending |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Credentials created by `npm run seed` for the platform admin |
| `PORT`, `NODE_ENV` | Server port and mode |

No secrets are committed: `.env` is git-ignored.

## Test credentials (created by `npm run seed`)

| Role | Login | Where |
|---|---|---|
| Organization | `demo@example.com` / `Demo@12345` | `/login` |
| Platform admin | `admin@example.com` / `Admin@12345` (override with `ADMIN_EMAIL`/`ADMIN_PASSWORD`) | `/admin/login` |

The seed also creates the public event `/event/techfest-2027` with 3 ticket categories and 5 registrations. Change the admin password before deploying publicly.

## Database schema

```mermaid
erDiagram
    ORGANIZATIONS ||--o{ EVENTS : owns
    EVENTS ||--o{ FORM_FIELDS : defines
    EVENTS ||--o{ TICKET_CATEGORIES : offers
    EVENTS ||--o{ REGISTRATIONS : receives
    TICKET_CATEGORIES ||--o{ REGISTRATIONS : "chosen in"
    ADMINS { uuid id PK
             text email UK
             text password_hash }
    ORGANIZATIONS { uuid id PK
                    text name
                    text email UK
                    text phone
                    text password_hash
                    text logo_url
                    text description
                    bool is_active }
    EVENTS { uuid id PK
             uuid org_id FK
             text slug UK
             text name
             date event_date
             time start_time
             time end_time
             text mode
             text status
             bool registration_closed
             int max_registrations
             timestamptz reg_start
             timestamptz reg_end
             bool taken_down
             jsonb page }
    FORM_FIELDS { uuid id PK
                  uuid event_id FK
                  text key
                  text label
                  text type
                  bool required
                  jsonb options
                  jsonb rules
                  text system_key
                  int position }
    TICKET_CATEGORIES { uuid id PK
                        uuid event_id FK
                        text name
                        int quantity
                        int position }
    REGISTRATIONS { uuid id PK
                    text reg_code UK
                    uuid event_id FK
                    uuid ticket_category_id FK
                    text name
                    text email
                    text phone
                    jsonb answers
                    timestamptz created_at }
```

Full DDL: [`server/src/db/schema.sql`](server/src/db/schema.sql).

Design notes:

- **Landing page** is stored as JSONB on the event: `{ template, theme, headline, ..., sections: [{ id, type, title, enabled, data }] }`. Section order is the array order, so reordering needs no extra table. The server validates it with a strict Zod schema (hex colours, font allow-list, only `http(s)` or `/uploads/` URLs).
- **Dynamic form** fields are rows in `form_fields`. Each registration stores answers as `{ fieldKey: { label, value } }`, so editing or deleting a field later never corrupts old registrations, and the CSV export still shows removed fields.
- `name`, `email`, `phone` answers are also copied into real columns for fast search/filter; `registrations_event_email_uq` enforces one registration per email per event.
- Indexes cover the hot paths: events by org/date, registrations by event/time and by ticket.

## Security and correctness

- Passwords hashed with bcrypt; login timing is equalised for unknown emails and the error message is identical.
- **Access control is enforced on the server**: every event query is scoped by `org_id` of the logged-in organization (foreign ids return 404). Covered by tests.
- Deactivated organizations lose access immediately (the guard re-checks the DB) and their events disappear from public view.
- All SQL is parameterised. Inputs are validated with Zod on every route; the registration form is validated server-side against the event's own field definitions.
- **Capacity cannot be oversold**: registration runs in a transaction that locks the event row, then checks per-ticket and per-event limits. A test fires 5 concurrent requests for the last seat and asserts exactly one wins.
- Helmet (CSP, nosniff...), rate limits on login, sign-up, registration and public uploads, upload type/size allow-list with random file names, CSV formula-injection guard.
- Public API never returns organization ids or internal fields.

## Features

**Completed (all Core modules 1 to 9)**

1. Organization sign-up (name, email, phone, password, logo, description), login, logout, per-organization dashboard.
2. Dashboard: total/active events, total registrations, upcoming and past events, recent registrations, quick "new event".
3. Event creation as a 3-step wizard (basics, date and place, organizer and media). Banner, logo, promo video link.
4. Landing page builder: 2 templates, headline/sub-headline/CTA text, colours and fonts, 8 section types (About, Schedule, Speakers, Sponsors, Venue, FAQs, Contact, Gallery and video), add/remove/hide/reorder with up/down buttons, image uploads, live preview before publishing.
5. Dynamic form builder: 10 field types (including file upload), mandatory/optional, custom options, min/max length and number range rules, quick-add common fields, live preview. Renders and validates on the public page.
6. Ticket categories with seats, overall registration limit, registration start/end, remaining seats on the public page, automatic stop when sold out or the end date passes.
7. Readable public URL (`/event/<slug>`), publish, unpublish, close/reopen registrations, cancel.
8. Participant registration with unique ID, stored answers, confirmation page and confirmation email.
9. Event dashboard: stats, per-ticket breakdown, participants table with details, search (name/email/phone), filter (ticket, date range), pagination, CSV export, edit details/page/tickets, delete or cancel.

**Bonus delivered**: admin panel (list organizations and events, platform totals, activate/deactivate organizations, take down events), downloadable ticket with QR code (print/save QR, also in the email), second template, registrations-over-time chart, file-upload field, custom validation rules, multiple gallery images and video, automated API tests (21 cases).

**Skipped**: drag-and-drop section reordering (up/down buttons used, as allowed), cloud file storage, participant cancellation, password reset flow, email verification.

## Known issues and limitations

- Uploaded files are stored on local disk. Hosts with ephemeral disks (Render/Railway free tiers) lose them on redeploy; use a persistent volume or switch `server/src/lib/upload.js` to Cloudinary/S3 for production.
- Without SMTP credentials emails are only logged to the server console.
- The mobile preview is the real page at your browser width (resize the window to test mobile); there is no device-frame toggle.
- No password reset or email verification.
- Dates and times are treated as the event's local time; "upcoming/past" on the dashboard uses the database server's date (UTC).

## Assumptions

- A registration is for one attendee and one ticket; one registration per email per event.
- Full name and email are always collected (and always mandatory) because the confirmation email and participant search depend on them. Phone is optional and removable.
- A new event starts as a Draft with a default "General" ticket (100 seats), a starter landing page and a default form, so it can be published quickly.
- "Active event" = published, not taken down, and not yet in the past.
- The slug is generated from the event name at creation and then stays stable (links never break when the name changes).
- A cancelled event keeps its public page with a "cancelled" banner and no form. Deleting is permanent.
- Admin accounts are created by the seed script (no public admin sign-up).
- Registration end defaults to "no end" and start to "open immediately" when left blank.

## Project structure

```
server/
  src/
    index.js            app wiring, security middleware, static serving
    config.js           env validation
    db/                 pool + transactions, schema.sql, migrate, seed
    middleware/         auth guards, error handler
    routes/             auth, dashboard, events, participants, public, admin, uploads
    lib/                zod schemas, dynamic-form validation, event state, email, uploads, helpers
  test/api.test.js      end-to-end API tests
client/
  src/
    pages/              public pages, org pages, event/* tabs, admin/*
    components/         ui kit, landing page renderer, registration form, builders' shared parts
    lib/                api helpers, hooks, formatting, client validation
```

## Deploy (Render free web service + Neon)

The Express server serves the built React app, so one web service hosts everything.

1. Create a free Neon project and copy its connection string (`?sslmode=require`).
2. In Render choose **New, Blueprint**, select this repository and apply `render.yaml`.
3. Fill in the prompted environment variables:
   - `DATABASE_URL`: the Neon connection string
   - `JWT_SECRET`: a long random string
   - `APP_URL`: optional on Render, it defaults to the service URL Render provides
   - `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`: Mailtrap sandbox credentials (emails are captured, not delivered)
   - `ADMIN_PASSWORD`: the admin panel password
4. Deploy. On every start the service runs the idempotent migration and ensures the admin account exists. No demo data is added on the live site, so create your own organization from the sign-up page. (`npm run seed` adds demo data locally only.)

Notes for the demo deployment: free web services sleep after about 15 minutes idle (the first request can take around a minute), and uploaded images are stored on local disk, so they are lost on redeploy.
