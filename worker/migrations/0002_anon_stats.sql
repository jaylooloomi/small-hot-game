-- Migration for a database created from the first schema.sql (before anonymous stats).
-- Apply once with: npx wrangler d1 execute <DB_NAME> --remote --file=worker/migrations/0002_anon_stats.sql
-- The old runs.percentile_mode column (if present) is harmless: inserts no longer write it.
ALTER TABLE runs ADD COLUMN anon_id TEXT;
CREATE INDEX IF NOT EXISTS idx_runs_anon ON runs (anon_id);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  anon_id TEXT NOT NULL,
  skin_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_events_name ON events (name);
