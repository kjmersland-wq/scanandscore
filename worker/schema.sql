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
