CREATE TABLE IF NOT EXISTS paid_draws (
  event_id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  roster_hash TEXT NOT NULL,
  encrypted_results TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS aggregate_events (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  source TEXT NOT NULL,
  total INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(day,event,source)
);