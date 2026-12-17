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

// NEW TESTS FOR theme-integration (issue #46)

/// PUT /api/theme with role=instructor and theme=high_contrast should return 200
/// and persist the theme, so a subsequent GET returns high_contrast.
#[tokio::test]
async fn put_theme_returns_success() {
    let pool = connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    let app_state = server::AppState::new(pool);
    let app = server::app(app_state);

    // PUT with instructor role and high_contrast theme
    let response = app
        .clone()
        .oneshot(
            Request::builder()
                .method("PUT")
                .uri("/api/theme")
                .header("Content-Type", "application/json")
                .body(axum::body::Body::from(
                    r#"{"role": "instructor", "theme": "high_contrast"}"#,
                ))
                .expect("valid request"),
        )
        .await
        .expect("put theme response");

    assert_eq!(
        response.status(),
        StatusCode::OK,
        "PUT /api/theme with instructor role should return 200 OK"
    );

    // Extract response body as a string.
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("read body");
    let body = String::from_utf8(bytes.to_vec()).expect("utf8");

    // Should return success and the theme in lowercase
    assert!(
        body.contains(r#""success":true"#) || body.contains(r#""success": true"#),
        "response body should contain success: true, got: {body}"
    );
    assert!(
        body.contains(r#""theme":"high_contrast""#),
        "response body should contain theme: high_contrast, got: {body}"
    );

    // Second GET should return the persisted theme
    let get_response = app
        .oneshot(
            Request::builder()
                .uri("/api/theme")
                .body(Body::empty())
                .expect("valid request"),
        )
        .await
        .expect("get theme response");

    assert_eq!(
        get_response.status(),
        StatusCode::OK,
        "GET /api/theme after PUT should return 200 OK"
    );

    let get_bytes = axum::body::to_bytes(get_response.into_body(), usize::MAX)
        .await
        .expect("read get body");
    let get_body = String::from_utf8(get_bytes.to_vec()).expect("utf8");

    assert!(
        get_body.contains(r#""theme":"high_contrast""#),
        "GET after PUT should return high_contrast, got: {get_body}"
    );
}

/// PUT /api/theme without role or with role=monitor should return 401
/// and the tema should NOT change.
#[tokio::test]
async fn put_theme_unauthorized() {
    let pool = connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    let app_state = server::AppState::new(pool);
    let app = server::app(app_state);

    // PUT with monitor role (unauthorized)
    let response = app
        .clone()
        .oneshot(
            Request::builder()
                .method("PUT")
                .uri("/api/theme")
                .header("Content-Type", "application/json")
                .body(axum::body::Body::from(
                    r#"{"role": "monitor", "theme": "high_contrast"}"#,
                ))
                .expect("valid request"),
        )
        .await
        .expect("put theme response");

    assert_eq!(
        response.status(),
        StatusCode::UNAUTHORIZED,
        "PUT /api/theme with monitor role should return 401 UNAUTHORIZED"
    );

    // PUT sin rol (unauthorized)
    let response_no_role = app
        .clone()
        .oneshot(
            Request::builder()
                .method("PUT")
                .uri("/api/theme")
                .header("Content-Type", "application/json")
                .body(axum::body::Body::from(r#"{"theme": "high_contrast"}"#))
                .expect("valid request"),
        )
        .await
        .expect("put theme response no role");

    assert_eq!(
        response_no_role.status(),
        StatusCode::UNAUTHORIZED,
        "PUT /api/theme without role should return 401 UNAUTHORIZED"
    );

    // Theme should NOT have changed - still default
    let get_response = app
        .oneshot(
            Request::builder()
                .uri("/api/theme")
                .body(Body::empty())
                .expect("valid request"),
        )
        .await
        .expect("get theme response");

    assert_eq!(
        get_response.status(),
        StatusCode::OK,
        "GET after unauthorized PUT should still return 200"
    );

    let get_bytes = axum::body::to_bytes(get_response.into_body(), usize::MAX)
        .await
        .expect("read get body");
    let get_body = String::from_utf8(get_bytes.to_vec()).expect("utf8");

    // Should still be default, not high_contrast
    assert!(
        get_body.contains(r#""theme":"default""#) || get_body.contains(r#""theme":"Default""#),
        "Theme should remain default after unauthorized PUT, got: {get_body}"
    );
}

/// PUT /api/theme with role=instructor and theme="neón" (invalid) should return 400.
#[tokio::test]
async fn put_theme_invalid_theme() {
    let pool = connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    let app_state = server::AppState::new(pool);
    let app = server::app(app_state);

    // PUT with invalid theme "neón"
    let response = app
        .oneshot(
            Request::builder()
                .method("PUT")
                .uri("/api/theme")
                .header("Content-Type", "application/json")
                .body(axum::body::Body::from(
                    r#"{"role": "instructor", "theme": "neón"}"#,
                ))
                .expect("valid request"),
        )
        .await
        .expect("put theme response");

    assert_eq!(
        response.status(),
        StatusCode::BAD_REQUEST,
        "PUT /api/theme with invalid theme should return 400 BAD_REQUEST"
    );
}

/// GET /api/theme?forceRefresh=true should return 200 with the habitual body.
/// Este test verifica el contrato de compatibilidad: el parámetro forceRefresh
/// se acepta sin romper la respuesta. Axum toleraba params desconocidos antes,
/// y con el extractor `Query<ThemeQuery>` (Option<String> con serde rename)
/// cualquier valor presente es aceptado y responde 200 con el body habitual
/// (hoy es funcionalmente no-op porque ThemeRepo::get lee siempre de SQLite sin
/// caché intermedia).
#[tokio::test]
async fn get_force_refresh_param_accepted() {
    let pool = connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    let app_state = server::AppState::new(pool);
    let app = server::app(app_state);

    // GET with forceRefresh=true query param
    let response = app
        .oneshot(
            Request::builder()
                .uri("/api/theme?forceRefresh=true")
                .body(Body::empty())
                .expect("valid request"),
        )
        .await
        .expect("get theme response");

    assert_eq!(
        response.status(),
        StatusCode::OK,
        "GET /api/theme?forceRefresh=true should return 200 OK"
    );

    // Extract response body as a string.
    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("read body");
    let body = String::from_utf8(bytes.to_vec()).expect("utf8");

    // Should contain the theme (default since no PUT was made)
    assert!(
        body.contains(r#""theme":"default""#) || body.contains(r#""theme":"Default""#),
        "theme response body should contain default, got: {body}"
    );
}

/// GET /api/theme?forceRefresh=no_booleano también debe aceptar el parámetro
/// y responder 200 con el body habitual, coherente con el tipo `Option<String>`
/// y la semántica no-op documentada (cualquier valor presente es aceptado).
#[tokio::test]
async fn get_force_refresh_non_boolean_accepted() {
    let pool = connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    let app_state = server::AppState::new(pool);
    let app = server::app(app_state);

    // GET with forceRefresh=no_booleano (valor no booleano, pero aceptado por Option<String>)
    let response = app
        .oneshot(
            Request::builder()
                .uri("/api/theme?forceRefresh=no_booleano")
                .body(Body::empty())
                .expect("valid request"),
        )
        .await
        .expect("get theme response");

    assert_eq!(
        response.status(),
        StatusCode::OK,
        "GET /api/theme?forceRefresh=no_booleano should return 200 OK"
    );

    let bytes = axum::body::to_bytes(response.into_body(), usize::MAX)
        .await
        .expect("read body");
    let body = String::from_utf8(bytes.to_vec()).expect("utf8");

    assert!(
        body.contains(r#""theme":"default""#) || body.contains(r#""theme":"Default""#),
        "theme response body should contain default, got: {body}"
    );
}

/// PUT /api/theme con body JSON malformado → 400.
#[tokio::test]
async fn put_theme_malformed_json_body() {
    let pool = connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    let app_state = server::AppState::new(pool);
    let app = server::app(app_state);

    // Body JSON malformado (texto plano)
    let response = app
        .clone()
        .oneshot(
            Request::builder()
                .method("PUT")
                .uri("/api/theme")
                .header("Content-Type", "application/json")
                .body(axum::body::Body::from("this is not json"))
                .expect("valid request"),
        )
        .await
        .expect("put theme response");

    assert_eq!(
        response.status(),
        StatusCode::BAD_REQUEST,
        "PUT /api/theme con body JSON malformado debería devolver 400"
    );
}

/// PUT /api/theme sin campo theme → 400.
#[tokio::test]
async fn put_theme_missing_theme() {
    let pool = connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    let app_state = server::AppState::new(pool);
    let app = server::app(app_state);

    // Body sin field theme: solo role
    let response = app
        .clone()
        .oneshot(
            Request::builder()
                .method("PUT")
                .uri("/api/theme")
                .header("Content-Type", "application/json")
                .body(axum::body::Body::from(r#"{"role": "instructor"}"#))
                .expect("valid request"),
        )
        .await
        .expect("put theme response");

    assert_eq!(
        response.status(),
        StatusCode::BAD_REQUEST,
        "PUT /api/theme sin field theme debería devolver 400"
    );
}

/// PUT /api/theme con role desconocido → 401 y tema no persistido.
#[tokio::test]
async fn put_theme_unknown_role() {
    let pool = connect_memory().await.expect("memory pool");
    run_migrations(&pool).await.expect("migrations");

    let app_state = server::AppState::new(pool);
    let app = server::app(app_state);

    // Body con role admin (rol no reconocido, debería ser 401)
    let response = app
        .clone()
        .oneshot(
            Request::builder()
                .method("PUT")
                .uri("/api/theme")
                .header("Content-Type", "application/json")
                .body(axum::body::Body::from(
                    r#"{"role": "admin", "theme": "default"}"#,
                ))
                .expect("valid request"),
        )
        .await
        .expect("put theme response");

    assert_eq!(
        response.status(),
        StatusCode::UNAUTHORIZED,
        "PUT /api/theme con role admin debería devolver 401"
    );

    // Theme should NOT have changed - still default (use cloned app for GET)
    let get_response = app
        .clone()
        .oneshot(
            Request::builder()
                .uri("/api/theme")
                .body(Body::empty())
                .expect("valid request"),
        )
        .await
        .expect("get theme response");

    assert_eq!(
        get_response.status(),
        StatusCode::OK,
        "GET after unauthorized PUT should still return 200"
    );

    let get_bytes = axum::body::to_bytes(get_response.into_body(), usize::MAX)
        .await
        .expect("read get body");
    let get_body = String::from_utf8(get_bytes.to_vec()).expect("utf8");

    // Should still be default, not the requested theme
    assert!(
        get_body.contains(r#""theme":"default""#) || get_body.contains(r#""theme":"Default""#),
        "Theme should remain default after unknown role PUT, got: {get_body}"
    );
}
