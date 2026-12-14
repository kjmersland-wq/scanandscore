-- One row per call to Open Food Facts in the last minute, shared by every Worker instance.
CREATE TABLE IF NOT EXISTS off_calls (
  at INTEGER NOT NULL
);
