//! Entry point of the corsim HTTP server.

use anyhow::Context as _;
use server::AppState;
use std::path::PathBuf;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt::init();

    let db_path = std::env::var("CORSIM_DB").unwrap_or_else(|_| "corsim.db".to_string());
    let pool = store::connect_file(&PathBuf::from(&db_path))
        .await
        .with_context(|| format!("failed to open sqlite db {db_path}"))?;
    store::run_migrations(&pool)
        .await
        .context("failed to run migrations")?;

    let static_dir = std::env::var("STATIC_DIR").unwrap_or_else(|_| "frontend/dist".to_string());
    let state = AppState::new(pool);
    let app = server::app_with_static(state, PathBuf::from(static_dir));

    let port = std::env::var("PORT").unwrap_or_else(|_| "3000".to_string());
    let addr = format!("127.0.0.1:{port}");
    let listener = tokio::net::TcpListener::bind(&addr)
        .await
        .with_context(|| format!("failed to bind {addr}"))?;

    tracing::info!("listening on http://{addr} (GET /health)");
    axum::serve(listener, app).await?;
    Ok(())
}
