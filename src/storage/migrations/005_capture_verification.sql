ALTER TABLE captures ADD COLUMN content_class TEXT;
ALTER TABLE captures ADD COLUMN pricing_verified INTEGER NOT NULL DEFAULT 0;