//! Persistence layer (SQLite via sqlx).

use chrono::Utc;
use serde::{Deserialize, Serialize};
use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
use sqlx::Row;
use std::path::Path;
use std::str::FromStr;
use thiserror::Error;
use uuid::Uuid;

/// SQLite connection pool type used by the server.
pub type SqlitePool = sqlx::Pool<sqlx::Sqlite>;

/// Directory, relative to this crate, that holds sqlx migrations.
#[must_use]
pub const fn migrations_dir() -> &'static str {
    "../../migrations"
}

/// Errores de la capa de persistencia.
#[derive(Debug, Error)]
pub enum StoreError {
    #[error("error de base de datos: {0}")]
    Db(#[from] sqlx::Error),
    #[error("error de migración: {0}")]
    Migration(#[from] sqlx::migrate::MigrateError),
    #[error("sesión no encontrada: {0}")]
    SessionNotFound(String),
    #[error("payload inválido: {0}")]
    InvalidPayload(String),
}

pub type StoreResult<T> = Result<T, StoreError>;

/// Abre un pool SQLite en memoria (para tests), con FK activadas y una
/// única conexión para que la BD en memoria sea compartida.
pub async fn connect_memory() -> StoreResult<SqlitePool> {
    connect("sqlite::memory:").await
}

/// Abre un pool SQLite apuntando a un fichero (lo crea si no existe),
/// con FK activadas. Los datos sobreviven al cierre y reapertura del pool.
pub async fn connect_file(path: &Path) -> StoreResult<SqlitePool> {
    let options = SqliteConnectOptions::new()
        .filename(path)
        .create_if_missing(true)
        .foreign_keys(true);
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await?;
    Ok(pool)
}

/// Abre un pool SQLite desde una URL/DSN de sqlx, con FK activadas.
pub async fn connect(url: &str) -> StoreResult<SqlitePool> {
    let options = SqliteConnectOptions::from_str(url)?.foreign_keys(true);
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await?;
    Ok(pool)
}

/// Aplica las migraciones versionadas. Idempotente.
pub async fn run_migrations(pool: &SqlitePool) -> StoreResult<()> {
    sqlx::query("PRAGMA foreign_keys = ON;")
        .execute(pool)
        .await?;
    sqlx::migrate!("../../migrations").run(pool).await?;
    Ok(())
}

/// Identificador de sesión (UUID v4 en texto).
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct SessionId(pub String);

impl SessionId {
    #[must_use]
    pub fn new() -> Self {
        Self(Uuid::new_v4().to_string())
    }

    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl Default for SessionId {
    fn default() -> Self {
        Self::new()
    }
}

impl std::fmt::Display for SessionId {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

impl From<&str> for SessionId {
    fn from(s: &str) -> Self {
        Self(s.to_owned())
    }
}

impl From<String> for SessionId {
    fn from(s: String) -> Self {
        Self(s)
    }
}

/// Registro de sesión tal como se almacena (timestamps ISO-8601 UTC en texto).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Session {
    pub id: SessionId,
    pub started_at: String,
    pub ended_at: Option<String>,
    pub patient_profile: String,
}

/// Crea una sesión con id único (UUID v4), `started_at` = ahora UTC
/// (`Utc::now().to_rfc3339()`) y `ended_at` nulo.
pub async fn create_session(pool: &SqlitePool, patient_profile: &str) -> StoreResult<SessionId> {
    if patient_profile.trim().is_empty() {
        return Err(StoreError::InvalidPayload(
            "el perfil de paciente no puede estar vacío".to_owned(),
        ));
    }
    let id = SessionId::new();
    let started_at = Utc::now().to_rfc3339();
    sqlx::query(
        "INSERT INTO sessions (id, started_at, ended_at, patient_profile) VALUES (?, ?, NULL, ?)",
    )
    .bind(id.as_str())
    .bind(&started_at)
    .bind(patient_profile)
    .execute(pool)
    .await?;
    Ok(id)
}

/// Marca una sesión como finalizada fijando `ended_at` = ahora UTC.
pub async fn end_session(pool: &SqlitePool, id: &SessionId) -> StoreResult<()> {
    let ended_at = Utc::now().to_rfc3339();
    let result = sqlx::query("UPDATE sessions SET ended_at = ? WHERE id = ?")
        .bind(&ended_at)
        .bind(id.as_str())
        .execute(pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(StoreError::SessionNotFound(id.to_string()));
    }
    Ok(())
}

/// Obtiene una sesión por id.
pub async fn get_session(pool: &SqlitePool, id: &SessionId) -> StoreResult<Session> {
    let row =
        sqlx::query("SELECT id, started_at, ended_at, patient_profile FROM sessions WHERE id = ?")
            .bind(id.as_str())
            .fetch_optional(pool)
            .await?;
    let Some(row) = row else {
        return Err(StoreError::SessionNotFound(id.to_string()));
    };
    Ok(Session {
        id: SessionId(row.get("id")),
        started_at: row.get("started_at"),
        ended_at: row.get("ended_at"),
        patient_profile: row.get("patient_profile"),
    })
}

/// Tipos de evento conocidos. El almacenamiento real usa `kind` como texto.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum EventKind {
    PowerOn,
    Adrenaline,
    Amiodarone,
    Atropine,
    Intubation,
    Shock,
    Other(String),
}

impl EventKind {
    #[must_use]
    pub fn as_str(&self) -> &str {
        match self {
            Self::PowerOn => "PowerOn",
            Self::Adrenaline => "Adrenaline",
            Self::Amiodarone => "Amiodarone",
            Self::Atropine => "Atropine",
            Self::Intubation => "Intubation",
            Self::Shock => "Shock",
            Self::Other(s) => s.as_str(),
        }
    }
}

impl From<&str> for EventKind {
    fn from(s: &str) -> Self {
        match s {
            "PowerOn" => Self::PowerOn,
            "Adrenaline" => Self::Adrenaline,
            "Amiodarone" => Self::Amiodarone,
            "Atropine" => Self::Atropine,
            "Intubation" => Self::Intubation,
            "Shock" => Self::Shock,
            other => Self::Other(other.to_owned()),
        }
    }
}

/// Payload tipado para una descarga (julios + modo).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ShockPayload {
    pub julios: u16,
    pub modo: String,
}

impl ShockPayload {
    pub fn to_json(&self) -> Result<String, serde_json::Error> {
        serde_json::to_string(self)
    }
}

/// Evento almacenado.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Event {
    pub id: i64,
    pub session_id: SessionId,
    pub at: String,
    pub kind: String,
    pub payload_json: String,
}

/// Añade un evento con marca de tiempo = ahora UTC.
pub async fn append_event(
    pool: &SqlitePool,
    session_id: &SessionId,
    kind: &str,
    payload_json: &str,
) -> StoreResult<i64> {
    let at = Utc::now().to_rfc3339();
    append_event_at(pool, session_id, kind, payload_json, &at).await
}

/// Añade un evento con marca de tiempo explícita (ISO-8601 UTC).
pub async fn append_event_at(
    pool: &SqlitePool,
    session_id: &SessionId,
    kind: &str,
    payload_json: &str,
    at: &str,
) -> StoreResult<i64> {
    // Validar que el payload es JSON bien formado.
    serde_json::from_str::<serde_json::Value>(payload_json)
        .map_err(|e| StoreError::InvalidPayload(format!("payload_json no es JSON válido: {e}")))?;
    let result =
        sqlx::query("INSERT INTO events (session_id, at, kind, payload_json) VALUES (?, ?, ?, ?)")
            .bind(session_id.as_str())
            .bind(at)
            .bind(kind)
            .bind(payload_json)
            .execute(pool)
            .await?;
    Ok(result.last_insert_rowid())
}

/// Añade un evento tipado (`EventKind`) con marca de tiempo explícita.
pub async fn append_typed_event_at(
    pool: &SqlitePool,
    session_id: &SessionId,
    kind: &EventKind,
    payload_json: &str,
    at: &str,
) -> StoreResult<i64> {
    append_event_at(pool, session_id, kind.as_str(), payload_json, at).await
}

/// Añade una descarga tipada (`ShockPayload{julios, modo}`) con marca explícita.
pub async fn append_shock_at(
    pool: &SqlitePool,
    session_id: &SessionId,
    payload: &ShockPayload,
    at: &str,
) -> StoreResult<i64> {
    let payload_json = payload
        .to_json()
        .map_err(|e| StoreError::InvalidPayload(format!("payload de descarga inválido: {e}")))?;
    append_typed_event_at(pool, session_id, &EventKind::Shock, &payload_json, at).await
}

/// Lista los eventos de una sesión ordenados por `at ASC, id ASC`.
pub async fn list_events(pool: &SqlitePool, session_id: &SessionId) -> StoreResult<Vec<Event>> {
    let rows = sqlx::query(
        "SELECT id, session_id, at, kind, payload_json FROM events WHERE session_id = ? ORDER BY at ASC, id ASC",
    )
    .bind(session_id.as_str())
    .fetch_all(pool)
    .await?;

    let mut events = Vec::with_capacity(rows.len());
    for row in rows {
        events.push(Event {
            id: row.get("id"),
            session_id: SessionId(row.get("session_id")),
            at: row.get("at"),
            kind: row.get("kind"),
            payload_json: row.get("payload_json"),
        });
    }
    Ok(events)
}

/// Evento dentro del resumen exportado (payload ya parseado como JSON).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ExportedEvent {
    pub at: String,
    pub kind: String,
    pub payload: serde_json::Value,
}

/// Resumen de rescate de una sesión, con los eventos en orden cronológico.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct RescueSummary {
    pub session_id: SessionId,
    pub patient_profile: String,
    pub started_at: String,
    pub ended_at: Option<String>,
    pub events: Vec<ExportedEvent>,
}

impl RescueSummary {
    /// Serializa el resumen a JSON (pretty).
    pub fn to_json(&self) -> Result<String, serde_json::Error> {
        serde_json::to_string_pretty(self)
    }
}

/// Exporta el resumen de rescate de una sesión: sesión + eventos ordenados
/// (encendido, fármacos, intubación y cada descarga con julios y modo).
pub async fn export_session(pool: &SqlitePool, id: &SessionId) -> StoreResult<RescueSummary> {
    let session = get_session(pool, id).await?;
    let events = list_events(pool, id).await?;
    let exported = events
        .iter()
        .map(|e| ExportedEvent {
            at: e.at.clone(),
            kind: e.kind.clone(),
            payload: serde_json::from_str::<serde_json::Value>(&e.payload_json)
                .unwrap_or_else(|_| serde_json::Value::String(e.payload_json.clone())),
        })
        .collect();
    Ok(RescueSummary {
        session_id: session.id,
        patient_profile: session.patient_profile,
        started_at: session.started_at,
        ended_at: session.ended_at,
        events: exported,
    })
}

pub mod theme;
pub use crate::theme::ThemeRepo;
pub use sim_core::theme::VisualTheme;

#[cfg(test)]
mod tests {
    use super::{connect_memory, run_migrations};
    use sqlx::Row;

    #[tokio::test]
    async fn migrations_create_sessions_and_events_tables() {
        let pool = connect_memory().await.unwrap();
        run_migrations(&pool).await.unwrap();

        let mut names: Vec<String> = Vec::new();
        let rows = sqlx::query(
            "SELECT name FROM sqlite_master WHERE type='table' AND name IN ('sessions','events') ORDER BY name",
        )
        .fetch_all(&pool)
        .await
        .unwrap();
        for row in &rows {
            names.push(row.get::<String, _>("name"));
        }
        assert_eq!(names, vec!["events".to_string(), "sessions".to_string()]);

        let session_cols =
            sqlx::query("SELECT group_concat(name, ',') FROM pragma_table_info('sessions')")
                .fetch_one(&pool)
                .await
                .unwrap();
        let session_cols: String = session_cols.get(0);
        assert_eq!(session_cols, "id,started_at,ended_at,patient_profile");

        let event_cols =
            sqlx::query("SELECT group_concat(name, ',') FROM pragma_table_info('events')")
                .fetch_one(&pool)
                .await
                .unwrap();
        let event_cols: String = event_cols.get(0);
        assert_eq!(event_cols, "id,session_id,at,kind,payload_json");

        let idx_count: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='index' AND tbl_name='events' \
             AND sql LIKE '%session_id%at%'",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        assert!(
            idx_count >= 1,
            "se esperaba un índice sobre events(session_id, at)"
        );
    }

    #[tokio::test]
    async fn migrations_are_idempotent() {
        let pool = connect_memory().await.unwrap();
        run_migrations(&pool).await.unwrap();
        run_migrations(&pool).await.unwrap();

        let count: i64 = sqlx::query_scalar(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='sessions'",
        )
        .fetch_one(&pool)
        .await
        .unwrap();
        assert_eq!(count, 1);
    }

    #[tokio::test]
    async fn create_session_sets_started_at_and_null_ended_at() {
        use super::{create_session, get_session};
        let pool = connect_memory().await.unwrap();
        run_migrations(&pool).await.unwrap();

        let id = create_session(&pool, "Adulto").await.unwrap();
        assert!(!id.as_str().is_empty());

        let session = get_session(&pool, &id).await.unwrap();
        assert_eq!(session.id, id);
        assert_eq!(session.patient_profile, "Adulto");
        assert!(!session.started_at.is_empty());
        assert_eq!(session.ended_at, None);
    }

    #[tokio::test]
    async fn close_session_sets_ended_at() {
        use super::{create_session, end_session, get_session};
        let pool = connect_memory().await.unwrap();
        run_migrations(&pool).await.unwrap();

        let id = create_session(&pool, "Adulto").await.unwrap();
        end_session(&pool, &id).await.unwrap();

        let session = get_session(&pool, &id).await.unwrap();
        let ended_at = session.ended_at.expect("ended_at debe quedar informado");
        assert!(!ended_at.is_empty());
    }

    #[tokio::test]
    async fn append_event_stores_kind_at_and_payload() {
        use super::{append_event_at, create_session, list_events, EventKind, ShockPayload};
        let pool = connect_memory().await.unwrap();
        run_migrations(&pool).await.unwrap();
        let id = create_session(&pool, "Adulto").await.unwrap();

        let payload = ShockPayload {
            julios: 200,
            modo: "Manual".to_owned(),
        }
        .to_json()
        .unwrap();
        let at = "2026-12-12T10:00:00+00:00";
        append_event_at(&pool, &id, EventKind::Shock.as_str(), &payload, at)
            .await
            .unwrap();

        let events = list_events(&pool, &id).await.unwrap();
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].kind, "Shock");
        assert_eq!(events[0].at, at);
        assert_eq!(events[0].session_id, id);
        let stored: serde_json::Value = serde_json::from_str(&events[0].payload_json).unwrap();
        assert_eq!(stored["julios"], 200);
        assert_eq!(stored["modo"], "Manual");
    }

    #[tokio::test]
    async fn append_event_to_missing_session_fails_without_orphans() {
        use super::{append_event, append_event_at, list_events, EventKind, SessionId};
        let pool = connect_memory().await.unwrap();
        run_migrations(&pool).await.unwrap();
        let ghost = SessionId::from("sesion-inexistente");

        let result = append_event(
            &pool,
            &ghost,
            EventKind::Shock.as_str(),
            r#"{"julios":200,"modo":"Manual"}"#,
        )
        .await;
        assert!(result.is_err(), "debe fallar por FK: {result:?}");

        let result_at = append_event_at(
            &pool,
            &ghost,
            EventKind::Shock.as_str(),
            r#"{"julios":200,"modo":"Manual"}"#,
            "2026-12-12T10:00:00+00:00",
        )
        .await;
        assert!(result_at.is_err(), "debe fallar por FK: {result_at:?}");

        let events = list_events(&pool, &ghost).await.unwrap();
        assert!(events.is_empty());
        let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM events")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count, 0);
    }

    #[tokio::test]
    async fn list_events_orders_by_at_then_id() {
        use super::{append_event_at, create_session, list_events};
        let pool = connect_memory().await.unwrap();
        run_migrations(&pool).await.unwrap();
        let id = create_session(&pool, "Adulto").await.unwrap();

        // Mismo instante para dos eventos: el desempate debe ser por id (inserción).
        let t1 = "2026-12-12T10:00:00+00:00";
        let t2 = "2026-12-12T10:00:05+00:00";
        let id_a = append_event_at(&pool, &id, "PowerOn", "{}", t2)
            .await
            .unwrap();
        let id_b = append_event_at(&pool, &id, "Adrenaline", r#"{"dose":"1mg"}"#, t1)
            .await
            .unwrap();
        let id_c = append_event_at(&pool, &id, "Shock", r#"{"julios":200,"modo":"Manual"}"#, t1)
            .await
            .unwrap();

        let events = list_events(&pool, &id).await.unwrap();
        let kinds: Vec<(&str, i64)> = events.iter().map(|e| (e.kind.as_str(), e.id)).collect();
        assert_eq!(
            kinds,
            vec![("Adrenaline", id_b), ("Shock", id_c), ("PowerOn", id_a)]
        );
    }

    #[tokio::test]
    async fn export_session_includes_timeline_with_shock_joules_and_mode() {
        use super::{
            append_event_at, append_shock_at, create_session, export_session, EventKind,
            ShockPayload,
        };
        let pool = connect_memory().await.unwrap();
        run_migrations(&pool).await.unwrap();
        let id = create_session(&pool, "Adulto").await.unwrap();

        append_event_at(
            &pool,
            &id,
            EventKind::PowerOn.as_str(),
            "{}",
            "2026-12-12T10:00:00+00:00",
        )
        .await
        .unwrap();
        append_event_at(
            &pool,
            &id,
            EventKind::Adrenaline.as_str(),
            r#"{"drug":"Adrenaline","dose_mg":1}"#,
            "2026-12-12T10:01:00+00:00",
        )
        .await
        .unwrap();
        append_event_at(
            &pool,
            &id,
            EventKind::Intubation.as_str(),
            "{}",
            "2026-12-12T10:02:00+00:00",
        )
        .await
        .unwrap();
        append_shock_at(
            &pool,
            &id,
            &ShockPayload {
                julios: 200,
                modo: "Manual".to_owned(),
            },
            "2026-12-12T10:03:00+00:00",
        )
        .await
        .unwrap();

        let summary = export_session(&pool, &id).await.unwrap();
        assert_eq!(summary.session_id, id);
        assert_eq!(summary.patient_profile, "Adulto");
        let kinds: Vec<&str> = summary.events.iter().map(|e| e.kind.as_str()).collect();
        assert_eq!(kinds, vec!["PowerOn", "Adrenaline", "Intubation", "Shock"]);
        assert_eq!(summary.events[3].payload["julios"], 200);
        assert_eq!(summary.events[3].payload["modo"], "Manual");
        assert_eq!(summary.events[3].at, "2026-12-12T10:03:00+00:00");

        let json = summary.to_json().unwrap();
        let parsed: serde_json::Value = serde_json::from_str(&json).unwrap();
        assert_eq!(parsed["session_id"], id.as_str());
        assert_eq!(parsed["events"][0]["kind"], "PowerOn");
        assert_eq!(parsed["events"][3]["payload"]["julios"], 200);
        assert_eq!(parsed["events"][3]["payload"]["modo"], "Manual");
    }

    #[tokio::test]
    async fn session_and_event_survive_pool_reopen() {
        use super::{append_event_at, connect_file, create_session, get_session, list_events};
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("corsim.db");

        let session_id = {
            let pool = connect_file(&path).await.unwrap();
            run_migrations(&pool).await.unwrap();
            let id = create_session(&pool, "Adulto").await.unwrap();
            append_event_at(
                &pool,
                &id,
                "Shock",
                r#"{"julios":200,"modo":"Manual"}"#,
                "2026-12-12T10:00:00+00:00",
            )
            .await
            .unwrap();
            pool.close().await;
            id
        };

        let pool = connect_file(&path).await.unwrap();
        run_migrations(&pool).await.unwrap();
        let session = get_session(&pool, &session_id).await.unwrap();
        assert_eq!(session.patient_profile, "Adulto");
        let events = list_events(&pool, &session_id).await.unwrap();
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].kind, "Shock");
        let payload: serde_json::Value = serde_json::from_str(&events[0].payload_json).unwrap();
        assert_eq!(payload["julios"], 200);
    }
}
