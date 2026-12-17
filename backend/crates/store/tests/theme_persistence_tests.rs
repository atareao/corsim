// Integration tests for the visual theme persistence layer.
// These tests will FAIL until `ThemeRepo::get`, `ThemeRepo::set`, and the
// `visual_theme` migration are implemented (TDD RED phase).

use store::{run_migrations, ThemeRepo, VisualTheme};

#[tokio::test]
async fn theme_repo_get_returns_default() {
    let pool = store::connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    // ThemeRepo::get should return the default visual theme.
    let theme = ThemeRepo::get(&pool).await.expect("theme repo get");
    assert_eq!(
        theme,
        VisualTheme::Default,
        "ThemeRepo::get() should return VisualTheme::Default initially"
    );
}

#[tokio::test]
async fn theme_repo_set_and_get_persists_value() {
    let pool = store::connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    // Set the theme to HighContrast.
    ThemeRepo::set(&pool, VisualTheme::HighContrast)
        .await
        .expect("theme repo set HighContrast");

    // Get should now return HighContrast.
    let theme = ThemeRepo::get(&pool)
        .await
        .expect("theme repo get after set");
    assert_eq!(
        theme,
        VisualTheme::HighContrast,
        "ThemeRepo::get() should return VisualTheme::HighContrast after set"
    );
}

#[tokio::test]
async fn theme_repo_migration_creates_table_idempotently() {
    let pool = store::connect_memory().await.expect("memory pool");

    // Run migration twice; it should be idempotent.
    run_migrations(&pool).await.expect("first migration");
    run_migrations(&pool).await.expect("second migration");

    // The visual_theme table should still exist and have the default row.
    let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM visual_theme")
        .fetch_one(&pool)
        .await
        .expect("count visual_theme rows after idempotent migration");

    assert_eq!(
        count, 1,
        "visual_theme table should have one row after running migration twice"
    );
}
