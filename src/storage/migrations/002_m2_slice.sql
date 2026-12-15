CREATE TABLE IF NOT EXISTS captures (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  competitor_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('home', 'pricing')),
  requested_url TEXT NOT NULL,
  final_url TEXT,
  status TEXT NOT NULL,
  screenshot_path TEXT,
  html_path TEXT,
  failure_code TEXT,
  collected_at TEXT,
  FOREIGN KEY (run_id) REFERENCES runs(id),
  FOREIGN KEY (competitor_id) REFERENCES competitors(id)
);

INSERT OR IGNORE INTO competitors (
  id, name, homepage_url, pricing_url, active
) VALUES (
  'bolt',
  'Bolt',
  'https://bolt.new/',
  'https://bolt.new/pricing',
  1
);