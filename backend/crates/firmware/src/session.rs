//! Session management for the firmware client.

use crate::config::{Config, FirmwareRole};
use crate::Error;
use reqwest::Client;
use serde::Deserialize;

/// Response from `POST /api/sessions`.
#[derive(Debug, Deserialize)]
pub struct CreateSessionResponse {
    pub id: String,
}

/// Error information returned by the server.
#[derive(Debug, Deserialize)]
pub struct ErrorBody {
    pub error: String,
}

/// Build the SSE stream URL for a given session and role.
#[must_use]
pub fn build_stream_url(base_url: &str, session_id: &str, role: FirmwareRole) -> String {
    format!(
        "{}/api/session/{}/stream?role={}",
        base_url.trim_end_matches('/'),
        session_id,
        role.as_str()
    )
}

/// Create a new session via `POST /api/sessions`.
///
/// The handler expects no body and returns `CreateSessionResponse { id }`.
pub async fn create_session(client: &Client, base_url: &str) -> Result<String, Error> {
    let url = format!("{}/api/sessions", base_url.trim_end_matches('/'));
    let resp = client.post(url).send().await?;

    let status = resp.status();
    if !status.is_success() {
        let code = status.as_u16();
        let body = resp
            .json::<ErrorBody>()
            .await
            .unwrap_or_else(|_| ErrorBody {
                error: format!("http {code}"),
            });
        return Err(Error::Server {
            status: code,
            message: body.error,
        });
    }

    let create_resp = resp.json::<CreateSessionResponse>().await?;
    Ok(create_resp.id)
}

/// Resolve the session ID to use: reuse configured one or create a new session.
pub async fn resolve_session_id(config: &Config, client: &Client) -> Result<String, Error> {
    match &config.session_id {
        Some(id) if !id.trim().is_empty() => Ok(id.clone()),
        _ => {
            let id = create_session(client, &config.base_url).await?;
            tracing::info!(session_id = %id, "created new session");
            Ok(id)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::FirmwareRole;

    #[test]
    fn build_stream_url_formats_correctly() {
        let url = build_stream_url("http://127.0.0.1:3000", "abc123", FirmwareRole::Monitor);
        assert_eq!(
            url,
            "http://127.0.0.1:3000/api/session/abc123/stream?role=monitor"
        );
    }

    #[test]
    fn build_stream_url_trims_trailing_slash() {
        let url = build_stream_url("http://localhost:3000/", "s1", FirmwareRole::Instructor);
        assert_eq!(
            url,
            "http://localhost:3000/api/session/s1/stream?role=instructor"
        );
    }
}
