//! HTTP server library for the BeneHeart D30 training simulator.
//!
//! Scaffold phase: only `GET /health` is exposed. WebSocket rooms and
//! simulation state come in later phases.

use axum::{routing::get, Router};

/// Builds the application router.
pub fn app() -> Router {
    Router::new().route("/health", get(health))
}

/// Liveness probe: always `200 OK` with body `ok` during scaffold.
pub async fn health() -> &'static str {
    "ok"
}

#[cfg(test)]
mod tests {
    use super::app;
    use axum::{
        body::Body,
        http::{Request, StatusCode},
    };
    use tower::ServiceExt;

    #[tokio::test]
    async fn health_returns_200_ok() {
        let response = app()
            .oneshot(
                Request::builder()
                    .uri("/health")
                    .body(Body::empty())
                    .expect("valid request"),
            )
            .await
            .expect("health response");
        assert_eq!(response.status(), StatusCode::OK);
        let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .expect("read body");
        assert_eq!(&bytes[..], b"ok");
    }
}
