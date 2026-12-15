UPDATE workspace_settings SET
  timezone = 'Asia/Jerusalem',
  schedule_weekday = 1,
  schedule_hour = 7,
  schedule_minute = 0,
  schedule_enabled = 1,
  updated_at = datetime('now')
WHERE id = 1;

ALTER TABLE runs ADD COLUMN progress_json TEXT;
ALTER TABLE runs ADD COLUMN cost_usd REAL;
ALTER TABLE runs ADD COLUMN scheduled_slot_key TEXT;

CREATE TABLE IF NOT EXISTS run_events (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('info', 'warn', 'error')),
  message TEXT NOT NULL,
  detail_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (run_id) REFERENCES runs(id)
);

CREATE INDEX IF NOT EXISTS idx_run_events_run ON run_events(run_id);

CREATE TABLE IF NOT EXISTS scheduled_executions (
  slot_key TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  due_at TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  FOREIGN KEY (run_id) REFERENCES runs(id)
);