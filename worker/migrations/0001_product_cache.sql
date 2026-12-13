-- Raw Open Food Facts fields per barcode. Scores are never stored: they are computed on
-- every request, so a change in the scoring rules applies at once.
CREATE TABLE IF NOT EXISTS product_cache (
  ean        TEXT PRIMARY KEY,
  body       TEXT NOT NULL,
  fetched_at INTEGER NOT NULL
);
