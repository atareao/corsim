/// Integration tests for the visual theme API endpoint.
/// These tests will FAIL until the `/api/theme` handler is implemented
/// (TDD RED phase).
use axum::{
    body::Body,
    http::{Request, StatusCode},
};
use tower::ServiceExt;

use store::{connect_memory, run_migrations};

#[tokio::test]
async fn theme_endpoint_returns_200() {
    let pool = connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    let app_state = server::AppState::new(pool);
    let app = server::app(app_state);

    let response = app
        .oneshot(
            Request::builder()
                .uri("/api/theme")
                .body(Body::empty())
                .expect("valid request"),
        )
        .await
        .expect("theme response");

    assert_eq!(
        response.status(),
        StatusCode::OK,
        "theme endpoint should return 200 OK"
    );
}

#[tokio::test]
async fn theme_endpoint_returns_default_theme_body() {
    let pool = connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    let app_state = server::AppState::new(pool);
    let app = server::app(app_state);

    let response = app
        .oneshot(
            Request::builder()
                .uri("/api/theme")
                .body(Body::empty())
                .expect("valid request"),
        )
        .await
        .expect("theme response");

    assert_eq!(
        response.status(),
        StatusCode::OK,
        "theme endpoint should return 200 OK"
    );

    // Extract response body as a string.
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("read body");
    let body = String::from_utf8(bytes.to_vec()).expect("utf8");

    // Assert the response body contains the theme set to "default".
    // This will FAIL until the handler is implemented.
    assert!(
        body.contains(r#""theme":"default""#) || body.contains(r#""theme":"Default""#),
        "theme response body should contain \"theme\": \"default\", got: {body}"
    );
}
