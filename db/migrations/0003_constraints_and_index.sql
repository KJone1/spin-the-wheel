CREATE TABLE app_settings_new (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT INTO app_settings_new (key, value)
SELECT key, value FROM app_settings;

DROP TABLE app_settings;
ALTER TABLE app_settings_new RENAME TO app_settings;

CREATE TABLE presets_new (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
  respin_active INTEGER NOT NULL DEFAULT 0 CHECK (respin_active IN (0, 1)),
  respin_replicas INTEGER NOT NULL DEFAULT 1 CHECK (respin_replicas >= 1),
  sort_order INTEGER NOT NULL DEFAULT 0
);

INSERT INTO presets_new (id, slug, title, is_default, respin_active, respin_replicas, sort_order)
SELECT id, slug, title, is_default, respin_active, respin_replicas, sort_order FROM presets;

CREATE TABLE preset_entries_new (
  id TEXT PRIMARY KEY,
  preset_id TEXT NOT NULL REFERENCES presets_new(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  replicas INTEGER NOT NULL DEFAULT 1 CHECK (replicas >= 1),
  color TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

INSERT INTO preset_entries_new (id, preset_id, label, replicas, color, sort_order)
SELECT id, preset_id, label, replicas, color, sort_order FROM preset_entries;

DROP TABLE preset_entries;
DROP TABLE presets;

ALTER TABLE presets_new RENAME TO presets;
ALTER TABLE preset_entries_new RENAME TO preset_entries;

CREATE UNIQUE INDEX IF NOT EXISTS idx_presets_single_default
  ON presets (is_default)
  WHERE is_default = 1;

CREATE INDEX IF NOT EXISTS idx_presets_sort_order
  ON presets (sort_order, id);

CREATE INDEX IF NOT EXISTS idx_preset_entries_preset_order
  ON preset_entries (preset_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_preset_entries_sort_order
  ON preset_entries (sort_order, id);
