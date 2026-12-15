-- One row per successful scoring. Product data only: nothing about the visitor or the device.
-- The worker creates the table itself on first use; this file documents it.
CREATE TABLE IF NOT EXISTS scans (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ean        TEXT NOT NULL,
  score      INTEGER NOT NULL,
  goal       TEXT NOT NULL,
  lang       TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  raw_data   JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS scans_ean_created_at ON scans (ean, created_at DESC);

-- Products added by visitors for barcodes that Open Food Facts does not have.
-- raw_data has the same shape as an Open Food Facts product, so the scoring engine reads it as is.
-- image is the small front photo (JPEG). Nothing identifies the contributor.
-- source: "user-contributed", or "verified-family" when the device proved the family login.
-- status: "preliminary" until someone reviews it. score: the API's score when it was saved
-- (goal "clean"), for reference: scores are always recomputed when a product is read.
CREATE TABLE IF NOT EXISTS contributed_products (
  ean        TEXT PRIMARY KEY,
  lang       TEXT NOT NULL,
  raw_data   JSONB NOT NULL,
  image      BYTEA,
  source     TEXT NOT NULL DEFAULT 'user-contributed',
  status     TEXT NOT NULL DEFAULT 'preliminary',
  score      INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- "Pro for contributions": which device added a product (a random id the browser makes; no account,
-- nothing else about the visitor), and the free Pro time a device has claimed for it.
-- tier is the number of products the reward needs (5, 15 or 50); each tier is claimed once per device.
ALTER TABLE contributed_products ADD COLUMN IF NOT EXISTS device_id TEXT;
CREATE INDEX IF NOT EXISTS contributed_products_device ON contributed_products (device_id);
CREATE TABLE IF NOT EXISTS contribution_rewards (
  device_id  TEXT NOT NULL,
  tier       INTEGER NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (device_id, tier)
);

-- Open Food Facts products we have looked up, shared by every instance and every visitor.
-- Same shape as an Open Food Facts product (what extract_raw keeps). Refreshed after 30 days;
-- an old row is still used when Open Food Facts is down or rate limiting us.
CREATE TABLE IF NOT EXISTS off_products (
  ean        TEXT PRIMARY KEY,
  raw_data   JSONB NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
