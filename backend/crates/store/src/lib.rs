//! Persistence layer (SQLite via sqlx).
//!
//! Scaffold phase: no schema or migrations yet. This crate only fixes
//! the connection type and the location where migrations will live,
//! so the rest of the workspace can depend on a stable surface.

/// SQLite connection pool type used by the server.
pub type SqlitePool = sqlx::Pool<sqlx::Sqlite>;

/// Directory, relative to this crate, that will hold sqlx migrations.
/// Created in a later phase when the first schema lands.
#[must_use]
pub const fn migrations_dir() -> &'static str {
    "migrations"
}

#[cfg(test)]
mod tests {
    use super::migrations_dir;

    #[test]
    fn migrations_dir_is_expected_placeholder() {
        assert_eq!(migrations_dir(), "migrations");
        assert!(!migrations_dir().is_empty());
    }

    #[test]
    fn pool_type_is_sqlite() {
        // Compile-time proof that the alias links against sqlx::Sqlite;
        // the runtime check documents intent without needing a database.
        assert!(std::any::type_name::<super::SqlitePool>().contains("Sqlite"));
    }
}
