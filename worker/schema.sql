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
