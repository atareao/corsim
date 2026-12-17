# Backend spec: theme

## VisualTheme enum

```rust
/// Visual theme for the simulator UI.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum VisualTheme {
    /// Default theme matching the original Mindray colour palette.
    Default,
    /// High‑contrast theme for better visibility.
    HighContrast,
    /// Custom theme configured by the user (stored in DB).
    Custom,
}
```

## API endpoint

**`GET /api/theme`**

- **Summary:** Return the current visual theme configuration.
- **Response (200):**
  ```json
  {
    "theme": "default|high_contrast|custom"
  }
  ```
- **Error (500):** Internal server error if the theme row is missing (fallback to `Default`).

## SQLite persistence

### Migration (idempotent)

```sql
CREATE TABLE IF NOT EXISTS visual_theme (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    theme TEXT NOT NULL DEFAULT 'default',
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
```

### Repository API (pseudo‑code)

```rust
pub struct ThemeRepo;

impl ThemeRepo {
    /// Get the current theme, defaults to `VisualTheme::Default`.
    pub fn get(conn &Connection) -> Result<VisualTheme, SqlError> {
        let row: Option<(String,)> = conn
            .query_row(
                "SELECT theme FROM visual_theme WHERE id = 1",
                [],
                |r| Ok(r.get::<_, String>(0)?),
            )
            .optional()?;
        Ok(row.map_or(VisualTheme::Default, |t| {
            match t.as_str() {
                "default" => VisualTheme::Default,
                "high_contrast" => VisualTheme::HighContrast,
                "custom" => VisualTheme::Custom,
                _ => VisualTheme::Default,
            }
        }))
    }

    /// Upsert the theme, idempotent.
    pub fn set(conn: &Connection, theme: VisualTheme) -> Result<(), SqlError> {
        let s = match theme {
            VisualTheme::Default => "default",
            VisualTheme::HighContrast => "high_contrast",
            VisualTheme::Custom => "custom",
        };
        conn.execute(
            "INSERT INTO visual_theme (id, theme, updated_at) VALUES (1, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) \
             ON CONFLICT(id) DO UPDATE SET theme = excluded.theme, updated_at = excluded.updated_at",
            [&s],
        )?;
        Ok(())
    }
}
```

## Handler (Axum)

```rust
pub async fn get_theme_handler(State(db): State<SqlitePool>) -> Json<serde_json::Value> {
    let theme = ThemeRepo::get(&db).unwrap_or(VisualTheme::Default);
    Json(serde_json::json!({ "theme": format!("{:?}", theme).to_lowercase() }))
}
```

## Tests (TDD RED → GREEN)

- `cargo test -p server theme::get_theme_returns_default`
- `cargo test -p server theme::persist_and_retrieve`
