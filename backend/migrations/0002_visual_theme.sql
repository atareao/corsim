-- 0002_visual_theme.sql — tabla para persistencia del tema visual

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS visual_theme (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    theme TEXT NOT NULL DEFAULT 'default',
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Insertar fila por defecto si la tabla está vacía
INSERT OR IGNORE INTO visual_theme (id, theme, updated_at)
VALUES (1, 'default', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
