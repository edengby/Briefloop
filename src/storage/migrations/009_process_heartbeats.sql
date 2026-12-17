CREATE TABLE IF NOT EXISTS process_heartbeats (
  name TEXT PRIMARY KEY,
  last_seen TEXT NOT NULL
);