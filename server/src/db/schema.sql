CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS admins (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organizations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL,
  phone         TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  logo_url      TEXT,
  description   TEXT NOT NULL DEFAULT '',
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS organizations_email_uq ON organizations (lower(email));

CREATE TABLE IF NOT EXISTS events (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id              UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name                TEXT NOT NULL,
  slug                TEXT NOT NULL UNIQUE,
  description         TEXT NOT NULL DEFAULT '',
  category            TEXT NOT NULL DEFAULT 'Other',
  event_date          DATE NOT NULL,
  start_time          TIME NOT NULL,
  end_time            TIME NOT NULL,
  mode                TEXT NOT NULL DEFAULT 'offline' CHECK (mode IN ('online','offline')),
  venue               TEXT NOT NULL DEFAULT '',
  organizer_name      TEXT NOT NULL DEFAULT '',
  contact_email       TEXT NOT NULL DEFAULT '',
  contact_phone       TEXT NOT NULL DEFAULT '',
  banner_url          TEXT,
  logo_url            TEXT,
  promo_video_url     TEXT,
  -- draft -> published <-> unpublished ; cancelled is terminal
  status              TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','unpublished','cancelled')),
  registration_closed BOOLEAN NOT NULL DEFAULT FALSE,
  max_registrations   INTEGER CHECK (max_registrations IS NULL OR max_registrations > 0),
  reg_start           TIMESTAMPTZ,
  reg_end             TIMESTAMPTZ,
  taken_down          BOOLEAN NOT NULL DEFAULT FALSE,
  taken_down_reason   TEXT,
  -- landing page: { template, theme, headline, subheadline, ctaText, sections: [...] }
  page                JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS events_org_idx ON events (org_id, event_date);

CREATE TABLE IF NOT EXISTS form_fields (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id   UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  key        TEXT NOT NULL,
  label      TEXT NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('text','textarea','email','phone','number','dropdown','radio','checkbox','date','file')),
  required   BOOLEAN NOT NULL DEFAULT FALSE,
  options    JSONB NOT NULL DEFAULT '[]'::jsonb,
  rules      JSONB NOT NULL DEFAULT '{}'::jsonb,
  system_key TEXT CHECK (system_key IN ('name','email','phone')),
  position   INTEGER NOT NULL DEFAULT 0,
  UNIQUE (event_id, key)
);

CREATE TABLE IF NOT EXISTS ticket_categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id    UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  quantity    INTEGER NOT NULL CHECK (quantity >= 0),
  position    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ticket_categories_event_idx ON ticket_categories (event_id);

CREATE TABLE IF NOT EXISTS registrations (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reg_code           TEXT NOT NULL UNIQUE,
  event_id           UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  ticket_category_id UUID NOT NULL REFERENCES ticket_categories(id) ON DELETE RESTRICT,
  name               TEXT NOT NULL,
  email              TEXT NOT NULL,
  phone              TEXT NOT NULL DEFAULT '',
  answers            JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS registrations_event_idx ON registrations (event_id, created_at DESC);
CREATE INDEX IF NOT EXISTS registrations_ticket_idx ON registrations (ticket_category_id);
-- One registration per email per event.
CREATE UNIQUE INDEX IF NOT EXISTS registrations_event_email_uq ON registrations (event_id, lower(email));
