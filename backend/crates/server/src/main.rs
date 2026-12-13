//! Entry point of the corsim HTTP server.

use anyhow::Context as _;
use server::AppState;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt::init();

    let db_path = std::env::var("CORSIM_DB").unwrap_or_else(|_| "corsim.db".to_string());
    let pool = store::connect_file(std::path::Path::new(&db_path))
        .await
        .with_context(|| format!("failed to open sqlite db {db_path}"))?;
    store::run_migrations(&pool)
        .await
        .context("failed to run migrations")?;

    // STATIC_DIR sigue gobernando la resolución runtime de assets
    // (`server::app` → `resolve_assets()`); ya no se fija por defecto aquí.
    let state = AppState::new(pool);
    let app = server::app(state);

    let port = std::env::var("PORT").unwrap_or_else(|_| "3000".to_string());
    let addr = format!("127.0.0.1:{port}");
    let listener = tokio::net::TcpListener::bind(&addr)
        .await
        .with_context(|| format!("failed to bind {addr}"))?;

    tracing::info!("listening on http://{addr} (GET /health)");
    axum::serve(listener, app).await?;
    Ok(())
}
