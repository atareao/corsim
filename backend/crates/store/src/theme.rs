use crate::StoreError;
use sim_core::theme::VisualTheme;
use sqlx::SqlitePool;

/// Repositorio de temas sobre SQLite usando sqlx.
/// Cumple la especificación del OpenSpec: migración idempotente, get y set.
pub struct ThemeRepo;

impl ThemeRepo {
    /// Obtiene el tema actual, devolviendo `VisualTheme::Default` si la tabla está vacía.
    pub async fn get(pool: &SqlitePool) -> Result<VisualTheme, StoreError> {
        let row: Option<(String,)> = sqlx::query_as("SELECT theme FROM visual_theme WHERE id = 1")
            .fetch_optional(pool)
            .await?;
        Ok(row
            .map(|t| match t.0.as_str() {
                "default" => VisualTheme::Default,
                "high_contrast" => VisualTheme::HighContrast,
                "custom" => VisualTheme::Custom,
                _ => VisualTheme::Default,
            })
            .unwrap_or(VisualTheme::Default))
    }

    /// Inserta o actualiza el tema (operación idempotente).
    /// El `id` siempre es 1; usa `ON CONFLICT DO UPDATE`.
    pub async fn set(pool: &SqlitePool, theme: VisualTheme) -> Result<(), StoreError> {
        let s = match theme {
            VisualTheme::Default => "default",
            VisualTheme::HighContrast => "high_contrast",
            VisualTheme::Custom => "custom",
            _ => "default",
        };
        sqlx::query(
            "INSERT INTO visual_theme (id, theme, updated_at)
             VALUES (1, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
             ON CONFLICT(id) DO UPDATE SET theme = excluded.theme, updated_at = excluded.updated_at"
        )
        .bind(s)
        .execute(pool)
        .await?;
        Ok(())
    }

    /// Asegura que la tabla existe y tiene fila por defecto.
    /// En sqlx las migraciones se ejecutan aparte, pero esta función
    /// asegura la fila por defecto.
    pub async fn ensure_default_row(pool: &SqlitePool) -> Result<(), StoreError> {
        let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM visual_theme")
            .fetch_one(pool)
            .await?;
        if count == 0 {
            Self::set(pool, VisualTheme::Default).await?;
        }
        Ok(())
    }
}
