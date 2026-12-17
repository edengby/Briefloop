ALTER TABLE workspace_settings ADD COLUMN monitoring_enabled INTEGER NOT NULL DEFAULT 1;
ALTER TABLE workspace_settings ADD COLUMN monitoring_hour_1 INTEGER NOT NULL DEFAULT 7;
ALTER TABLE workspace_settings ADD COLUMN monitoring_minute_1 INTEGER NOT NULL DEFAULT 0;
ALTER TABLE workspace_settings ADD COLUMN monitoring_hour_2 INTEGER NOT NULL DEFAULT 19;
ALTER TABLE workspace_settings ADD COLUMN monitoring_minute_2 INTEGER NOT NULL DEFAULT 0;
ALTER TABLE workspace_settings ADD COLUMN last_monitoring_run_at TEXT;

CREATE TABLE IF NOT EXISTS monitoring_executions (
  slot_key TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  due_at TEXT NOT NULL,
  completed_at TEXT,
  FOREIGN KEY (run_id) REFERENCES runs(id)
);

CREATE TABLE IF NOT EXISTS pricing_snapshots (
  id TEXT PRIMARY KEY,
  monitoring_run_id TEXT NOT NULL,
  competitor_id TEXT NOT NULL,
  capture_id TEXT,
  source_url TEXT,
  collected_at TEXT NOT NULL,
  collection_status TEXT NOT NULL,
  verification_status TEXT NOT NULL,
  content_hash TEXT,
  pricing_json TEXT NOT NULL DEFAULT '[]',
  promotions_json TEXT NOT NULL DEFAULT '[]',
  evidence_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (monitoring_run_id) REFERENCES runs(id),
  FOREIGN KEY (competitor_id) REFERENCES competitors(id)
);

CREATE INDEX IF NOT EXISTS idx_pricing_snapshots_competitor ON pricing_snapshots(competitor_id, collected_at DESC);
CREATE INDEX IF NOT EXISTS idx_pricing_snapshots_run ON pricing_snapshots(monitoring_run_id);

CREATE TABLE IF NOT EXISTS market_events (
  id TEXT PRIMARY KEY,
  competitor_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  plan_name TEXT,
  promotion_title TEXT,
  description TEXT,
  original_price_text TEXT,
  current_price_text TEXT,
  currency TEXT,
  discount_percent REAL,
  billing_interval TEXT,
  billing_basis TEXT,
  eligibility_restrictions TEXT,
  promotional_code TEXT,
  explicit_start_date TEXT,
  explicit_expiration_date TEXT,
  status TEXT NOT NULL CHECK (status IN ('active', 'expired', 'no_longer_observed', 'verification_unavailable')),
  fingerprint TEXT NOT NULL,
  first_observed_at TEXT NOT NULL,
  last_verified_at TEXT NOT NULL,
  source_url TEXT,
  latest_capture_id TEXT,
  latest_snapshot_id TEXT,
  history_json TEXT NOT NULL DEFAULT '[]',
  UNIQUE (competitor_id, fingerprint)
);

CREATE INDEX IF NOT EXISTS idx_market_events_competitor ON market_events(competitor_id);
CREATE INDEX IF NOT EXISTS idx_market_events_status ON market_events(status);
CREATE INDEX IF NOT EXISTS idx_market_events_observed ON market_events(first_observed_at);

CREATE TABLE IF NOT EXISTS monitoring_run_metrics (
  run_id TEXT PRIMARY KEY,
  firecrawl_requests INTEGER NOT NULL DEFAULT 0,
  openai_requests INTEGER NOT NULL DEFAULT 0,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd REAL,
  collection_latency_ms INTEGER,
  extraction_latency_ms INTEGER,
  FOREIGN KEY (run_id) REFERENCES runs(id)
);

-- Allow monitoring runs on `runs` (SQLite cannot alter CHECK; recreate table).
PRAGMA foreign_keys = OFF;

CREATE TABLE runs_monitoring (
  id TEXT PRIMARY KEY,
  trigger TEXT NOT NULL CHECK (trigger IN ('manual', 'scheduled', 'proof', 'monitoring')),
  mode TEXT NOT NULL CHECK (mode IN ('live', 'replay', 'controlled')),
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'completed', 'failed', 'partial')),
  baseline_run_id TEXT,
  frozen_config_json TEXT,
  result_path TEXT,
  deck_path TEXT,
  error_summary TEXT,
  queued_at TEXT NOT NULL DEFAULT (datetime('now')),
  started_at TEXT,
  completed_at TEXT,
  progress_json TEXT,
  cost_usd REAL,
  scheduled_slot_key TEXT,
  FOREIGN KEY (baseline_run_id) REFERENCES runs_monitoring(id)
);

INSERT INTO runs_monitoring (
  id, trigger, mode, status, baseline_run_id, frozen_config_json, result_path, deck_path,
  error_summary, queued_at, started_at, completed_at, progress_json, cost_usd, scheduled_slot_key
)
SELECT
  id, trigger, mode, status, baseline_run_id, frozen_config_json, result_path, deck_path,
  error_summary, queued_at, started_at, completed_at, progress_json, cost_usd, scheduled_slot_key
FROM runs;

DROP TABLE runs;
ALTER TABLE runs_monitoring RENAME TO runs;

PRAGMA foreign_keys = ON;