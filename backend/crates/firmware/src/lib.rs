//! Firmware client crate for corsim.
//!
//! SSE-aware client that connects to the corsim backend, subscribes to state
//! streams, sends commands with role-gating, and handles reconnection.

pub mod commands;
pub mod config;
pub mod session;
pub mod sse;

pub use commands::{
    command_channel, command_name, gate_command, is_instructor_only, parse_initial_command,
    role_allows, CommandGateError, CommandQueue,
};
pub use config::{Config, ConfigError, FirmwareRole, Role as ConfigRole};
pub use sse::{ExponentialBackoff, SseEvent, SseParser, KNOWN_EVENTS};

use futures::StreamExt as _;
use protocol::{ClientCommand, ServerEvent};
use reqwest::Client;
use std::time::Duration;
use tokio::sync::{mpsc, oneshot};

/// Crate-level result.
pub type Result<T> = std::result::Result<T, Error>;

/// Error type for the firmware client.
#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error("configuration error: {0}")]
    Config(#[from] ConfigError),
    #[error("http error: {0}")]
    Http(#[from] reqwest::Error),
    #[error("json error: {0}")]
    Json(#[from] serde_json::Error),
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("command denied by role gate: {0}")]
    RoleDenied(String),
    /// Server returned an HTTP error status with a message.
    ///
    /// `status` is the HTTP status code when known (0 means unknown/non-HTTP).
    #[error("server error (status {status}): {message}")]
    Server { status: u16, message: String },
}

impl Error {
    /// Whether this error is permanent (should NOT be retried).
    ///
    /// Permanent: local role-gate denial and HTTP 4xx (bad request / missing
    /// session / invalid role). Transient: connection failures, timeouts,
    /// HTTP 5xx, stream EOF/reset (represented by the caller looping).
    #[must_use]
    pub fn is_permanent(&self) -> bool {
        match self {
            Error::RoleDenied(_) | Error::Config(_) => true,
            Error::Server { status, .. } => (400..500).contains(status),
            // Network/transport/json decode errors are transient/retryable.
            Error::Http(_) | Error::Json(_) | Error::Io(_) => false,
        }
    }
}

#[derive(Debug)]
struct CommandEnvelope {
    command: ClientCommand,
    session_id: String,
    respond_to: oneshot::Sender<Result<ServerEvent>>,
}

/// High-level firmware client.
///
/// Handles session resolution, SSE subscription, role-gated command sending,
/// and reconnection with exponential backoff.
#[derive(Debug, Clone)]
pub struct FirmwareClient {
    config: Config,
    /// HTTP client for short request/response calls (session, commands).
    http: Client,
    /// HTTP client for the long-lived SSE stream (no global timeout).
    http_stream: Client,
    session_id: Option<String>,
    /// Command queue sender (M3): a single emitter task drains and POSTs.
    cmd_tx: mpsc::Sender<CommandEnvelope>,
}

impl FirmwareClient {
    /// Create a new client from configuration.
    ///
    /// # Panics
    ///
    /// Panics if called outside a Tokio runtime because it spawns the command emitter task with `tokio::spawn`.
    pub fn new(config: Config) -> Result<Self> {
        // N7: explicit timeouts for non-streaming calls. The SSE stream uses a
        // separate client with no response timeout (a long-lived stream is
        // expected to be idle between events).
        let http = Client::builder()
            .connect_timeout(Duration::from_secs(5))
            .timeout(Duration::from_secs(15))
            .build()?;
        let http_stream = Client::builder()
            .connect_timeout(Duration::from_secs(5))
            .build()?;
        let session_id = config.session_id.clone();

        // M3: single emitter task drains queued commands and performs POSTs.
        // Errors are logged but do not stop the emitter (and do not break the
        // SSE subscription, which is independent).
        let (cmd_tx, mut cmd_rx) = mpsc::channel::<CommandEnvelope>(64);
        let emitter_http = http.clone();
        let emitter_base = config.base_url.clone();
        let emitter_role = config.role;
        tokio::spawn(async move {
            while let Some(env) = cmd_rx.recv().await {
                let res = post_command(
                    &emitter_http,
                    &emitter_base,
                    &env.session_id,
                    emitter_role,
                    env.command,
                )
                .await;
                if let Err(ref e) = res {
                    tracing::warn!(error = %e, "command emitter: POST failed");
                }
                // Receiver may be dropped (fire-and-forget); ignore send error.
                let _ = env.respond_to.send(res);
            }
        });

        Ok(Self {
            config,
            http,
            http_stream,
            session_id,
            cmd_tx,
        })
    }

    /// Returns the current session ID, if known.
    #[must_use]
    pub fn session_id(&self) -> Option<String> {
        self.session_id.clone()
    }

    /// Returns the configured role.
    #[must_use]
    pub fn role(&self) -> FirmwareRole {
        self.config.role
    }

    /// Ensure a session exists: reuse configured ID or create one.
    pub async fn ensure_session(&mut self) -> Result<String> {
        let id = session::resolve_session_id(&self.config, &self.http).await?;
        self.session_id = Some(id.clone());
        self.config.session_id = Some(id.clone());
        Ok(id)
    }

    /// Open the SSE stream for the current session and role.
    ///
    /// Returns the raw byte stream; use [`SseParser`] to decode events.
    /// The caller is responsible for reconnection (see
    /// [`Self::next_event_with_reconnect`]).
    pub async fn open_stream(
        &self,
    ) -> Result<impl futures::Stream<Item = std::result::Result<bytes::Bytes, reqwest::Error>>>
    {
        let session_id = self.session_id.as_ref().ok_or_else(|| Error::Server {
            status: 400,
            message: "no session id; call ensure_session() first".into(),
        })?;
        let url = session::build_stream_url(&self.config.base_url, session_id, self.config.role);
        let resp = self.http_stream.get(url).send().await?;
        let status = resp.status();
        if !status.is_success() {
            let code = status.as_u16();
            let message = resp
                .text()
                .await
                .unwrap_or_else(|_| format!("stream http status {code}"));
            return Err(Error::Server {
                status: code,
                message,
            });
        }
        Ok(resp.bytes_stream())
    }

    /// Send a command with local role-gate enforcement.
    ///
    /// The command is enqueued and emitted by a single background emitter task
    /// (FIFO). This method awaits the command result (oneshot) so callers/tests
    /// can observe the server response.
    ///
    /// Returns `Err(Error::RoleDenied)` if the local role cannot send it.
    pub async fn send_command(&self, command: ClientCommand) -> Result<ServerEvent> {
        gate_command(self.config.role, &command).map_err(|e| Error::RoleDenied(e.to_string()))?;
        let session_id = self.session_id.as_ref().ok_or_else(|| Error::Server {
            status: 400,
            message: "no session id; call ensure_session() first".into(),
        })?;
        let (tx, rx) = oneshot::channel();
        self.cmd_tx
            .send(CommandEnvelope {
                command,
                session_id: session_id.clone(),
                respond_to: tx,
            })
            .await
            .map_err(|_| Error::Server {
                status: 0,
                message: "command emitter task is not running".into(),
            })?;
        rx.await.map_err(|_| Error::Server {
            status: 0,
            message: "command emitter dropped response channel".into(),
        })?
    }

    /// Send a command without local role-gate (used for testing server-side rejection).
    ///
    /// Bypasses the local gate **and** the emitter queue (it performs the HTTP POST
    /// directly from the caller), but still uses the same HTTP POST path and
    /// status checking as normal command emission. This exists only for tests that
    /// verify server-side role/validation denial; it does **not** guarantee FIFO
    /// ordering with respect to commands enqueued concurrently via
    /// [`send_command`](Self::send_command).
    pub async fn send_command_forced(&self, command: ClientCommand) -> Result<ServerEvent> {
        let session_id = self.session_id.as_ref().ok_or_else(|| Error::Server {
            status: 400,
            message: "no session id; call ensure_session() first".into(),
        })?;
        post_command(
            &self.http,
            &self.config.base_url,
            session_id,
            self.config.role,
            command,
        )
        .await
    }

    /// Read the next matching SSE event from a stream, reconnecting on failure.
    ///
    /// On stream end or read error, waits with exponential backoff then reconnects
    /// to the same session/role and continues reading. Returns the first event
    /// whose name matches `wanted`.
    ///
    /// # Errors / retry policy
    /// - Transient failures (connect/reset/timeout, HTTP 5xx, stream EOF/read
    ///   error) are retried with exponential backoff.
    /// - Permanent failures (HTTP 4xx such as missing session / invalid role,
    ///   config/role-gate errors) return `Err` immediately.
    ///
    /// This method has no internal overall timeout; callers that need a bound
    /// (tests, CLI) must wrap it in `tokio::time::timeout`.
    pub async fn next_event_with_reconnect(&self, wanted: &str) -> Result<SseEvent> {
        let mut backoff = ExponentialBackoff::default_firmware();
        loop {
            match self.open_stream().await {
                Ok(mut stream) => {
                    backoff.reset();
                    let mut parser = SseParser::new();
                    while let Some(chunk) = stream.next().await {
                        match chunk {
                            Ok(bytes) => {
                                for ev in parser.feed(&bytes) {
                                    if ev.event == wanted {
                                        return Ok(ev);
                                    }
                                }
                            }
                            Err(e) => {
                                tracing::warn!(error = %e, "stream read error, reconnecting");
                                break;
                            }
                        }
                    }
                    // Stream ended (EOF). Flush any trailing buffered frame, then
                    // reconnect.
                    for ev in parser.finish() {
                        if ev.event == wanted {
                            return Ok(ev);
                        }
                    }
                    tracing::warn!("stream ended, reconnecting");
                }
                Err(e) => {
                    if e.is_permanent() {
                        tracing::error!(error = %e, "permanent stream error, not retrying");
                        return Err(e);
                    }
                    tracing::warn!(error = %e, "connect failed, will retry");
                }
            }
            let delay = backoff.next_delay();
            tokio::time::sleep(delay).await;
        }
    }
}

async fn post_command(
    http: &Client,
    base_url: &str,
    session_id: &str,
    role: FirmwareRole,
    command: ClientCommand,
) -> Result<ServerEvent> {
    let url = format!(
        "{}/api/session/{}/command",
        base_url.trim_end_matches('/'),
        session_id
    );
    let body = serde_json::json!({
        "role": role_to_wire(role),
        "command": command,
    });
    let resp = http.post(url).json(&body).send().await?;
    let status = resp.status();
    if !status.is_success() {
        let code = status.as_u16();
        let message = resp
            .text()
            .await
            .unwrap_or_else(|_| format!("command http status {code}"));
        return Err(Error::Server {
            status: code,
            message,
        });
    }
    let event: ServerEvent = resp.json().await?;
    Ok(event)
}

fn role_to_wire(role: FirmwareRole) -> protocol::Role {
    match role {
        FirmwareRole::Monitor => protocol::Role::Monitor,
        FirmwareRole::Instructor => protocol::Role::Instructor,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn error_classification_permanent_vs_retryable() {
        // 4xx are permanent (missing session / invalid role / bad request).
        assert!(Error::Server {
            status: 404,
            message: "session not found".into()
        }
        .is_permanent());
        assert!(Error::Server {
            status: 400,
            message: "bad request".into()
        }
        .is_permanent());
        // 5xx are transient / retryable.
        assert!(!Error::Server {
            status: 500,
            message: "internal".into()
        }
        .is_permanent());
        assert!(!Error::Server {
            status: 503,
            message: "unavailable".into()
        }
        .is_permanent());
        // Local gate/config are permanent.
        assert!(Error::RoleDenied("x".into()).is_permanent());
        assert!(Error::Config(ConfigError::InvalidRole("x".into())).is_permanent());
        // Transport errors are retryable.
        let io_err = std::io::Error::new(std::io::ErrorKind::ConnectionReset, "reset");
        assert!(!Error::Io(io_err).is_permanent());
    }
}
