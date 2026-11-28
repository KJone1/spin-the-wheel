INSERT INTO app_settings (key, value) VALUES
  ('slice_colors', '["#ffcc00","#0055ff","#ffffff","#00a86b","#ff5500","#f5f0e8"]')
ON CONFLICT(key) DO UPDATE SET value = excluded.value;
