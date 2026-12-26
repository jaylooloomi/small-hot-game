-- Cloudflare D1 schema for Don't Look Back (別回頭！) leaderboard & anonymous stats.
-- Fresh install: apply this file. Existing database: apply worker/migrations/0002_anon_stats.sql instead.
CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  skin_id TEXT NOT NULL,
  seed INTEGER NOT NULL,
  score INTEGER NOT NULL,
  items_completed INTEGER NOT NULL,
  end_reason TEXT NOT NULL,
  close_calls INTEGER NOT NULL DEFAULT 0,
  country TEXT NOT NULL DEFAULT 'UNKNOWN',
  -- Random client-generated ID (no account, email or IP). NULL when the client did not send one.
  anon_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_runs_skin_score ON runs (skin_id, score);
CREATE INDEX IF NOT EXISTS idx_runs_skin_country ON runs (skin_id, country);
CREATE INDEX IF NOT EXISTS idx_runs_anon ON runs (anon_id);

-- Anonymous usage events (share counts etc.). Only the event name, random anon ID and skin ID are stored.
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  anon_id TEXT NOT NULL,
  skin_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_events_name ON events (name);
