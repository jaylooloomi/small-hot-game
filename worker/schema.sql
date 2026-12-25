-- Cloudflare D1 schema for Don't Look Back (別回頭！) leaderboard & analytics
CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  skin_id TEXT NOT NULL,
  seed INTEGER NOT NULL,
  score INTEGER NOT NULL,
  items_completed INTEGER NOT NULL,
  end_reason TEXT NOT NULL,
  close_calls INTEGER NOT NULL DEFAULT 0,
  country TEXT NOT NULL DEFAULT 'UNKNOWN',
  percentile_mode TEXT NOT NULL DEFAULT 'estimated',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_runs_skin_score ON runs (skin_id, score);
CREATE INDEX IF NOT EXISTS idx_runs_skin_country ON runs (skin_id, country);
