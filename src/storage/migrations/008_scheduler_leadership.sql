-- Single active scheduler per deployment (shared SQLite on /data).
CREATE TABLE IF NOT EXISTS scheduler_leadership (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  holder_id TEXT NOT NULL,
  lease_until TEXT NOT NULL
);