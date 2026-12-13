//! HTTP server for the BeneHeart D30 training simulator.
//!
//! Exposes REST + SSE endpoints. The server is authoritative: clients send
//! commands and render the streamed state.

use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::{
        sse::{Event, KeepAlive, Sse},
        IntoResponse, Response,
    },
    routing::{get, post},
    Json, Router,
};
use dashmap::DashMap;
use futures::StreamExt as _;
use protocol::{
    Accessory, ChargeState, ClientCommand, Energy, LogEntry, Rhythm, Role, RoomState, ServerEvent,
};
use serde::{Deserialize, Serialize};
use sim_core::{Accessory as CoreAccessory, Rhythm as CoreRhythm, ShockRequest, SimEngine};
use store::{SessionId, SqlitePool};
use tokio::sync::{broadcast, mpsc, oneshot};
use tokio_stream::wrappers::BroadcastStream;
use tower_http::services::{ServeDir, ServeFile};

const TICK_MS: u64 = 40;
const TICK_SAMPLES: usize = 4; // 4 samples per 40ms at 100 Hz
const SAMPLE_RATE_HZ: u16 = 100;
const BROADCAST_CAPACITY: usize = 256;
const COMMAND_BUFFER: usize = 64;

/// Shared application state.
#[derive(Clone)]
pub struct AppState {
    pub pool: SqlitePool,
    pub rooms: Arc<DashMap<SessionId, RoomHandle>>,
}

impl AppState {
    /// Creates a new state wrapping the given pool.
    #[must_use]
    pub fn new(pool: SqlitePool) -> Self {
        Self {
            pool,
            rooms: Arc::new(DashMap::new()),
        }
    }
}

/// Handle to a running room actor.
#[derive(Clone)]
pub struct RoomHandle {
    cmd_tx: mpsc::Sender<RoomCommand>,
    event_tx: broadcast::Sender<ServerEvent>,
}

impl RoomHandle {
    /// Subscribes to room events.
    #[must_use]
    pub fn subscribe(&self) -> broadcast::Receiver<ServerEvent> {
        self.event_tx.subscribe()
    }

    /// Sends a command to the room actor and awaits the resulting event.
    pub async fn send_command(&self, role: Role, command: ClientCommand) -> ServerEvent {
        let (reply_tx, reply_rx) = oneshot::channel();
        let msg = RoomCommand {
            role,
            command,
            reply: reply_tx,
        };
        if self.cmd_tx.send(msg).await.is_err() {
            return ServerEvent::Error {
                message: "room actor unavailable".to_string(),
            };
        }
        reply_rx.await.unwrap_or_else(|_| ServerEvent::Error {
            message: "room actor dropped response".to_string(),
        })
    }
}

struct RoomCommand {
    role: Role,
    command: ClientCommand,
    reply: oneshot::Sender<ServerEvent>,
}

fn room_state(engine: &SimEngine, accessory: CoreAccessory) -> RoomState {
    let vitals = engine.vitals();
    RoomState {
        rhythm: Rhythm::from(engine.rhythm()),
        accessory: Accessory::from(accessory),
        energy: Energy {
            joules: engine.energy_j(),
        },
        charge_state: ChargeState::from(engine.charge_state()),
        time_ticks: engine.time_ticks(),
        hr_ppm: engine.rhythm().nominal_rate_ppm(),
        spo2_percent: vitals.spo2_percent,
        resp_rpm: vitals.resp_rpm,
    }
}

fn make_state_event(engine: &SimEngine, accessory: CoreAccessory) -> ServerEvent {
    ServerEvent::State {
        state: room_state(engine, accessory),
    }
}

fn spawn_room(pool: SqlitePool, session_id: String) -> RoomHandle {
    let (cmd_tx, mut cmd_rx) = mpsc::channel::<RoomCommand>(COMMAND_BUFFER);
    let (event_tx, _event_rx) = broadcast::channel::<ServerEvent>(BROADCAST_CAPACITY);
    let tx = event_tx.clone();
    let actor_tx = event_tx.clone();

    tokio::spawn(async move {
        let tx = actor_tx;
        let mut engine = SimEngine::new();
        let mut accessory = CoreAccessory::Elect;
        let mut ticker = tokio::time::interval(Duration::from_millis(TICK_MS));
        ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);

        // No initial event here: the tick emits State/WaveChunk immediately and
        // late joiners observe the next tick (keep-alive keeps the SSE open).

        loop {
            tokio::select! {
                _ = ticker.tick() => {
                    let start_tick = engine.time_ticks();
                    let ecg = engine.ecg_buffer(TICK_SAMPLES);
                    let pleth = engine.pleth_buffer(TICK_SAMPLES);
                    let resp = engine.resp_buffer(TICK_SAMPLES);
                    engine.tick_n(TICK_SAMPLES as u64);
                    let _ = tx.send(ServerEvent::WaveChunk {
                        ecg,
                        pleth,
                        resp,
                        start_tick,
                        sample_rate_hz: SAMPLE_RATE_HZ,
                    });
                    let _ = tx.send(make_state_event(&engine, accessory));
                }
                maybe_cmd = cmd_rx.recv() => {
                    let Some(cmd) = maybe_cmd else {
                        break;
                    };
                    let response = handle_command(&pool, &session_id, &mut engine, &mut accessory, cmd.role, cmd.command).await;
                    // Broadcast state-changing outcomes / log / errors as appropriate.
                    match &response {
                        ServerEvent::State { .. } => {
                            let _ = tx.send(response.clone());
                        }
                        ServerEvent::LogAppended { .. } => {
                            let _ = tx.send(response.clone());
                        }
                        ServerEvent::Error { .. } => {
                            // Broadcast error too so observers see it; also reply to caller.
                            let _ = tx.send(response.clone());
                        }
                        ServerEvent::WaveChunk { .. } => {}
                    }
                    let _ = cmd.reply.send(response);
                }
            }
        }
    });

    RoomHandle {
        cmd_tx,
        event_tx: tx,
    }
}

async fn handle_command(
    pool: &SqlitePool,
    session_id: &str,
    engine: &mut SimEngine,
    accessory: &mut CoreAccessory,
    role: Role,
    command: ClientCommand,
) -> ServerEvent {
    match command {
        ClientCommand::SetEnergy { joules } => match Energy::new(joules) {
            Ok(_) => match engine.set_energy_j(joules) {
                Ok(()) => make_state_event(engine, *accessory),
                Err(e) => ServerEvent::Error {
                    message: format!("invalid energy: {}", e.value),
                },
            },
            Err(e) => ServerEvent::Error {
                message: format!("invalid energy: {}", e.value),
            },
        },
        ClientCommand::SetRhythm { rhythm } => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can change rhythm".to_string(),
                };
            }
            engine.set_rhythm(CoreRhythm::from(rhythm));
            make_state_event(engine, *accessory)
        }
        ClientCommand::SetAccessory {
            accessory: new_accessory,
        } => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can change accessory".to_string(),
                };
            }
            *accessory = CoreAccessory::from(new_accessory);
            make_state_event(engine, *accessory)
        }
        ClientCommand::Charge => {
            engine.start_charge();
            make_state_event(engine, *accessory)
        }
        ClientCommand::Shock {
            source,
            front_button,
            left_paddle,
            right_paddle,
        } => {
            let req = ShockRequest {
                source: CoreAccessory::from(source),
                front_button,
                paddles: sim_core::PaddleButtons {
                    left: left_paddle,
                    right: right_paddle,
                },
            };
            match engine.apply_shock(req) {
                Ok(outcome) => {
                    // Persist shock event (best effort for the response; log error in message on failure).
                    let payload = serde_json::json!({
                        "joules": outcome.energy_j,
                        "mode": format!("{:?}", source),
                    });
                    let sid = SessionId::from(session_id);
                    let payload_str = payload.to_string();
                    let _ = store::append_event(pool, &sid, "Shock", &payload_str).await;
                    make_state_event(engine, *accessory)
                }
                Err(err) => ServerEvent::Error {
                    message: format!("shock rejected: {err:?}"),
                },
            }
        }
        ClientCommand::LogEvent { kind, payload } => {
            let sid = SessionId::from(session_id);
            let payload_str = payload
                .as_ref()
                .map(|v| v.to_string())
                .unwrap_or_else(|| "{}".to_string());
            match store::append_event(pool, &sid, &kind, &payload_str).await {
                Ok(id) => {
                    let at = chrono_now_rfc3339();
                    ServerEvent::LogAppended {
                        entry: LogEntry {
                            id,
                            kind,
                            at,
                            payload,
                        },
                    }
                }
                Err(err) => ServerEvent::Error {
                    message: format!("log failed: {err}"),
                },
            }
        }
    }
}

fn chrono_now_rfc3339() -> String {
    // Avoid adding chrono dep to server; reuse a simple UTC format via std time.
    // store uses chrono internally; for the broadcast payload we return a best-effort timestamp.
    // Use the store's own style by delegating is not available, so format manually.
    use std::time::SystemTime;
    let now = SystemTime::now()
        .duration_since(SystemTime::UNIX_EPOCH)
        .unwrap_or_default();
    let secs = now.as_secs();
    // Simple UTC ISO-8601-ish without pulling chrono into server.
    // Format: seconds since epoch is unambiguous for logs; but better to be ISO.
    // We'll compute a basic ISO8601 UTC.
    format_epoch_utc(secs)
}

fn format_epoch_utc(secs: u64) -> String {
    // Civil date from days since epoch (algorithm from Howard Hinnant, public domain).
    let days = (secs / 86_400) as i64;
    let sod = secs % 86_400;
    let h = sod / 3_600;
    let m = (sod % 3_600) / 60;
    let s = sod % 60;

    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let mon = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if mon <= 2 { y + 1 } else { y };
    format!("{year:04}-{mon:02}-{d:02}T{h:02}:{m:02}:{s:02}+00:00")
}

async fn get_or_create_room(state: &AppState, id: &str) -> Result<RoomHandle, Response> {
    let sid_key = SessionId::from(id);
    if let Some(handle) = state.rooms.get(&sid_key) {
        return Ok(handle.clone());
    }
    // Ensure session exists before creating room.
    let sid = SessionId::from(id);
    match store::get_session(&state.pool, &sid).await {
        Ok(_) => {}
        Err(store::StoreError::SessionNotFound(_)) => {
            return Err((
                StatusCode::NOT_FOUND,
                Json(ErrorBody {
                    error: "session not found".to_string(),
                }),
            )
                .into_response());
        }
        Err(err) => {
            return Err((
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorBody {
                    error: err.to_string(),
                }),
            )
                .into_response());
        }
    }
    let handle = spawn_room(state.pool.clone(), id.to_string());
    state.rooms.insert(SessionId::from(id), handle.clone());
    Ok(handle)
}

#[derive(Debug, Deserialize)]
pub struct StreamQuery {
    pub role: Option<String>,
}

impl StreamQuery {
    fn parsed_role(&self) -> Result<Role, String> {
        match self.role.as_deref() {
            Some("instructor") => Ok(Role::Instructor),
            Some("monitor") | None => Ok(Role::Monitor),
            Some(other) => Err(format!("invalid role: {other}")),
        }
    }
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandBody {
    pub role: Role,
    pub command: ClientCommand,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct CreateSessionResponse {
    pub id: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ErrorBody {
    pub error: String,
}

/// Builds the application router with state and static SPA serving.
pub fn app(state: AppState) -> Router {
    app_with_static(state, static_dir())
}

fn static_dir() -> PathBuf {
    std::env::var("STATIC_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| PathBuf::from("frontend/dist"))
}

/// Builds the router, serving static files from `static_dir` with SPA fallback.
pub fn app_with_static(state: AppState, static_dir: PathBuf) -> Router {
    let index = static_dir.join("index.html");
    let serve_dir = ServeDir::new(&static_dir).fallback(ServeFile::new(index));

    Router::new()
        .route("/health", get(health))
        .route("/api/sessions", post(create_session))
        .route("/api/session/{id}/stream", get(stream_session))
        .route("/api/session/{id}/command", post(post_command))
        .route("/api/sessions/{id}/summary", get(get_summary))
        .fallback_service(serve_dir)
        .with_state(state)
}

/// Liveness probe.
pub async fn health() -> &'static str {
    "ok"
}

async fn create_session(State(state): State<AppState>) -> Response {
    match store::create_session(&state.pool, "Adulto").await {
        Ok(id) => (
            StatusCode::OK,
            Json(CreateSessionResponse { id: id.to_string() }),
        )
            .into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorBody {
                error: err.to_string(),
            }),
        )
            .into_response(),
    }
}

async fn stream_session(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Query(query): Query<StreamQuery>,
) -> Response {
    let _role = match query.parsed_role() {
        Ok(r) => r,
        Err(e) => return (StatusCode::BAD_REQUEST, Json(ErrorBody { error: e })).into_response(),
    };
    let handle = match get_or_create_room(&state, &id).await {
        Ok(h) => h,
        Err(resp) => return resp,
    };
    let rx = handle.subscribe();
    // Build stream filtering lagged errors so subscribers never get disconnected due to slow consumption.
    let stream = BroadcastStream::new(rx).filter_map(|res| async move {
        match res {
            Ok(event) => {
                let data = serde_json::to_string(&event).ok()?;
                Some(Ok::<Event, std::convert::Infallible>(
                    Event::default().event(event.event_name()).data(data),
                ))
            }
            Err(tokio_stream::wrappers::errors::BroadcastStreamRecvError::Lagged(_)) => None,
        }
    });
    Sse::new(stream)
        .keep_alive(
            KeepAlive::new()
                .interval(Duration::from_secs(15))
                .text("keep-alive"),
        )
        .into_response()
}

async fn post_command(
    State(state): State<AppState>,
    Path(id): Path<String>,
    Json(body): Json<CommandBody>,
) -> Response {
    let handle = match get_or_create_room(&state, &id).await {
        Ok(h) => h,
        Err(resp) => return resp,
    };
    let event = handle.send_command(body.role, body.command).await;
    // Map error events for invalid commands to HTTP 200 with error payload?
    // Spec says invalid commands produce Error result; return 200 with the event so clients can parse.
    // However shutdown/unavailable handled inside send_command as Error; we keep 200 for actor errors.
    // For energy out of range etc., actor returns Error event -> 200.
    (StatusCode::OK, Json(event)).into_response()
}

async fn get_summary(State(state): State<AppState>, Path(id): Path<String>) -> Response {
    let sid = SessionId::from(id.as_str());
    match store::get_session(&state.pool, &sid).await {
        Err(store::StoreError::SessionNotFound(_)) => {
            return (
                StatusCode::NOT_FOUND,
                Json(ErrorBody {
                    error: "session not found".to_string(),
                }),
            )
                .into_response();
        }
        Err(err) => {
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorBody {
                    error: err.to_string(),
                }),
            )
                .into_response();
        }
        Ok(_) => {}
    }
    match store::export_session(&state.pool, &sid).await {
        Ok(summary) => (StatusCode::OK, Json(summary)).into_response(),
        Err(store::StoreError::SessionNotFound(_)) => (
            StatusCode::NOT_FOUND,
            Json(ErrorBody {
                error: "session not found".to_string(),
            }),
        )
            .into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorBody {
                error: err.to_string(),
            }),
        )
            .into_response(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::Body,
        http::{Request, StatusCode},
    };
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    async fn test_state() -> AppState {
        let pool = store::connect_memory().await.expect("memory pool");
        store::run_migrations(&pool).await.expect("migrations");
        AppState::new(pool)
    }

    async fn body_string(response: Response) -> String {
        let bytes = response
            .into_body()
            .collect()
            .await
            .expect("body")
            .to_bytes();
        String::from_utf8(bytes.to_vec()).expect("utf8")
    }

    #[tokio::test]
    async fn health_returns_200_ok() {
        let state = test_state().await;
        let response = app(state)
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

    #[tokio::test]
    async fn spa_fallback_serves_index_for_unknown_route() {
        let dir = tempfile::tempdir().expect("tmp");
        std::fs::write(dir.path().join("index.html"), "<h1>corsim</h1>").expect("write index");
        let state = test_state().await;
        let response = app_with_static(state, dir.path().to_path_buf())
            .oneshot(
                Request::builder()
                    .uri("/instructor")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK);
        let body = body_string(response).await;
        assert!(body.contains("corsim"), "body: {body}");
    }

    #[tokio::test]
    async fn create_session_returns_id_and_persists() {
        let state = test_state().await;
        let response = app(state.clone())
            .oneshot(
                Request::builder()
                    .method("POST")
                    .uri("/api/sessions")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK);
        let body = body_string(response).await;
        let parsed: serde_json::Value = serde_json::from_str(&body).expect("json");
        let id = parsed["id"].as_str().expect("id string");
        assert!(!id.is_empty());
        let sid = store::SessionId::from(id);
        let session = store::get_session(&state.pool, &sid)
            .await
            .expect("session persisted");
        assert_eq!(session.id.as_str(), id);
    }
    async fn oneshot_request(state: AppState, req: Request<Body>) -> Response {
        app(state).oneshot(req).await.expect("response")
    }

    async fn create_session_id(state: &AppState) -> String {
        let resp = oneshot_request(
            state.clone(),
            Request::builder()
                .method("POST")
                .uri("/api/sessions")
                .body(Body::empty())
                .expect("request"),
        )
        .await;
        assert_eq!(resp.status(), StatusCode::OK);
        let body = body_string(resp).await;
        let parsed: serde_json::Value = serde_json::from_str(&body).expect("json");
        parsed["id"].as_str().expect("id").to_string()
    }

    async fn post_command(
        state: &AppState,
        session_id: &str,
        role: &str,
        command: serde_json::Value,
    ) -> (StatusCode, serde_json::Value) {
        let body = serde_json::json!({"role": role, "command": command}).to_string();
        let resp = oneshot_request(
            state.clone(),
            Request::builder()
                .method("POST")
                .uri(format!("/api/session/{session_id}/command"))
                .header("content-type", "application/json")
                .body(Body::from(body))
                .expect("request"),
        )
        .await;
        let status = resp.status();
        let text = body_string(resp).await;
        let value: serde_json::Value =
            serde_json::from_str(&text).unwrap_or(serde_json::Value::Null);
        (status, value)
    }

    #[tokio::test]
    async fn stream_unknown_session_404_without_room() {
        let state = test_state().await;
        let resp = oneshot_request(
            state.clone(),
            Request::builder()
                .uri("/api/session/nope/stream?role=monitor")
                .body(Body::empty())
                .expect("request"),
        )
        .await;
        assert_eq!(resp.status(), StatusCode::NOT_FOUND);
        assert!(state.rooms.is_empty(), "room must not be created");
    }

    #[tokio::test]
    async fn command_unknown_session_404_without_room() {
        let state = test_state().await;
        let (status, _) = post_command(
            &state,
            "missing",
            "monitor",
            serde_json::json!({"type": "setEnergy", "joules": 100}),
        )
        .await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        assert!(state.rooms.is_empty());
    }

    #[tokio::test]
    async fn stream_existing_session_is_event_stream() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let resp = oneshot_request(
            state.clone(),
            Request::builder()
                .uri(format!("/api/session/{sid}/stream?role=monitor"))
                .body(Body::empty())
                .expect("request"),
        )
        .await;
        assert_eq!(resp.status(), StatusCode::OK);
        let ct = resp
            .headers()
            .get("content-type")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        assert!(ct.contains("text/event-stream"), "content-type: {ct}");
        assert_eq!(state.rooms.len(), 1);
        // drop body without reading (infinite stream)
    }

    #[tokio::test]
    async fn set_energy_valid_changes_state_invalid_errors() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let (status, value) = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "setEnergy", "joules": 150}),
        )
        .await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(value["type"], "state");
        assert_eq!(value["state"]["energy"]["joules"], 150);

        let (status2, value2) = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "setEnergy", "joules": 999}),
        )
        .await;
        assert_eq!(status2, StatusCode::OK);
        assert_eq!(value2["type"], "error");

        // State unchanged after invalid: charge returns current state.
        let (_, value3) = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "charge"}),
        )
        .await;
        assert_eq!(value3["state"]["energy"]["joules"], 150);
    }

    #[tokio::test]
    async fn monitor_cannot_set_rhythm_instructor_can() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;

        let (_, denied) = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "setRhythm", "rhythm": "Fv"}),
        )
        .await;
        assert_eq!(denied["type"], "error");

        let (_, after_denied) = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "charge"}),
        )
        .await;
        assert_eq!(after_denied["state"]["rhythm"], "Sinusal");

        let (_, allowed) = post_command(
            &state,
            &sid,
            "instructor",
            serde_json::json!({"type": "setRhythm", "rhythm": "Fv"}),
        )
        .await;
        assert_eq!(allowed["type"], "state");
        assert_eq!(allowed["state"]["rhythm"], "Fv");
    }

    #[tokio::test]
    async fn monitor_cannot_set_accessory_instructor_can() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let (_, denied) = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "setAccessory", "accessory": "Palas"}),
        )
        .await;
        assert_eq!(denied["type"], "error");
        let (_, allowed) = post_command(
            &state,
            &sid,
            "instructor",
            serde_json::json!({"type": "setAccessory", "accessory": "Palas"}),
        )
        .await;
        assert_eq!(allowed["state"]["accessory"], "Palas");
    }

    #[tokio::test]
    async fn log_event_persists_and_broadcasts() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        // create room via a command first so we can subscribe
        let _ = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "charge"}),
        )
        .await;
        let handle = state
            .rooms
            .get(&store::SessionId::from(sid.as_str()))
            .expect("room")
            .clone();
        let mut rx = handle.subscribe();

        let (_, value) = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "logEvent", "kind": "Adrenaline", "payload": {"dose": "1mg"}}),
        )
        .await;
        assert_eq!(value["type"], "logAppended");
        assert_eq!(value["entry"]["kind"], "Adrenaline");

        // persisted
        let sid_store = store::SessionId::from(sid.as_str());
        let events = store::list_events(&state.pool, &sid_store)
            .await
            .expect("events");
        assert!(
            events.iter().any(|e| e.kind == "Adrenaline"),
            "events: {events:?}"
        );

        // broadcast received (skip tick events until log)
        let mut saw_log = false;
        for _ in 0..20 {
            match tokio::time::timeout(Duration::from_millis(500), rx.recv()).await {
                Ok(Ok(ServerEvent::LogAppended { entry })) if entry.kind == "Adrenaline" => {
                    saw_log = true;
                    break;
                }
                Ok(Ok(_)) => continue,
                _ => break,
            }
        }
        assert!(saw_log, "subscriber should receive LogAppended");
    }

    #[tokio::test]
    async fn summary_returns_ordered_timeline() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let sid_store = store::SessionId::from(sid.as_str());
        store::append_event_at(
            &state.pool,
            &sid_store,
            "PowerOn",
            "{}",
            "2026-12-12T10:00:00+00:00",
        )
        .await
        .expect("poweron");
        store::append_event_at(
            &state.pool,
            &sid_store,
            "Adrenaline",
            "{\"dose\":\"1mg\"}",
            "2026-12-12T10:01:00+00:00",
        )
        .await
        .expect("adrenaline");
        store::append_event_at(
            &state.pool,
            &sid_store,
            "Shock",
            "{\"joules\":200,\"mode\":\"Manual\"}",
            "2026-12-12T10:02:00+00:00",
        )
        .await
        .expect("shock");

        let resp = oneshot_request(
            state.clone(),
            Request::builder()
                .uri(format!("/api/sessions/{sid}/summary"))
                .body(Body::empty())
                .expect("request"),
        )
        .await;
        assert_eq!(resp.status(), StatusCode::OK);
        let body = body_string(resp).await;
        let parsed: serde_json::Value = serde_json::from_str(&body).expect("json");
        let events = parsed["events"].as_array().expect("events array");
        let kinds: Vec<&str> = events
            .iter()
            .map(|e| e["kind"].as_str().unwrap_or(""))
            .collect();
        assert_eq!(kinds, vec!["PowerOn", "Adrenaline", "Shock"]);
        assert_eq!(parsed["events"][2]["payload"]["joules"], 200);
    }

    #[tokio::test]
    async fn summary_unknown_session_404() {
        let state = test_state().await;
        let resp = oneshot_request(
            state.clone(),
            Request::builder()
                .uri("/api/sessions/missing/summary")
                .body(Body::empty())
                .expect("request"),
        )
        .await;
        assert_eq!(resp.status(), StatusCode::NOT_FOUND);
    }

    #[tokio::test]
    async fn two_subscribers_receive_same_tick() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let _ = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "charge"}),
        )
        .await;
        let handle = state
            .rooms
            .get(&store::SessionId::from(sid.as_str()))
            .expect("room")
            .clone();
        let mut rx1 = handle.subscribe();
        let mut rx2 = handle.subscribe();

        async fn next_wave(rx: &mut broadcast::Receiver<ServerEvent>) -> Vec<f64> {
            loop {
                let ev = tokio::time::timeout(Duration::from_secs(2), rx.recv())
                    .await
                    .expect("timeout waiting wave")
                    .expect("broadcast ok");
                if let ServerEvent::WaveChunk { ecg, .. } = ev {
                    return ecg;
                }
            }
        }
        let w1 = next_wave(&mut rx1).await;
        let w2 = next_wave(&mut rx2).await;
        assert!(!w1.is_empty());
        assert_eq!(w1, w2);
    }

    #[tokio::test]
    async fn wave_chunk_carries_ecg_pleth_resp_aligned() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        // Create room by sending a command
        let _ = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "charge"}),
        )
        .await;
        let handle = state
            .rooms
            .get(&store::SessionId::from(sid.as_str()))
            .expect("room")
            .clone();
        let mut rx = handle.subscribe();

        // Receive first WaveChunk
        let mut wave_chunk = None;
        for _ in 0..10 {
            let ev = tokio::time::timeout(Duration::from_secs(2), rx.recv())
                .await
                .expect("timeout")
                .expect("broadcast ok");
            if let ServerEvent::WaveChunk {
                ecg,
                pleth,
                resp,
                start_tick,
                sample_rate_hz,
            } = ev
            {
                wave_chunk = Some((ecg, pleth, resp, start_tick, sample_rate_hz));
                break;
            }
        }
        let (ecg, pleth, resp, start_tick, sample_rate_hz) =
            wave_chunk.expect("should receive WaveChunk");
        // All three signals present, same length
        assert_eq!(ecg.len(), TICK_SAMPLES, "ecg len");
        assert_eq!(pleth.len(), TICK_SAMPLES, "pleth len");
        assert_eq!(resp.len(), TICK_SAMPLES, "resp len");
        // Shared start_tick and sample_rate_hz
        assert_eq!(sample_rate_hz, SAMPLE_RATE_HZ);
        // start_tick should be >= 0 (engine starts at 0)
        assert!(start_tick < 1000); // reasonable bound
    }

    #[tokio::test]
    async fn state_broadcast_includes_spo2_and_resp_rpm() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let _ = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "charge"}),
        )
        .await;
        let handle = state
            .rooms
            .get(&store::SessionId::from(sid.as_str()))
            .expect("room")
            .clone();
        let mut rx = handle.subscribe();

        // Receive first State event
        let mut room_state = None;
        for _ in 0..10 {
            let ev = tokio::time::timeout(Duration::from_secs(2), rx.recv())
                .await
                .expect("timeout")
                .expect("broadcast ok");
            if let ServerEvent::State { state: s } = ev {
                room_state = Some(s);
                break;
            }
        }
        let s = room_state.expect("should receive State");
        // Default rhythm is Sinusal -> spo2 90-100, resp_rpm > 0
        assert!(
            (90..=100).contains(&s.spo2_percent),
            "spo2_percent in range, got {}",
            s.spo2_percent
        );
        assert!(s.resp_rpm > 0, "resp_rpm positive, got {}", s.resp_rpm);
        // hr_ppm should still be present
        assert_eq!(s.hr_ppm, 75);
    }
}
