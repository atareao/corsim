use std::env;

/// Configuration for the firmware client, loaded from environment variables.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Config {
    /// Base URL of the corsim backend (e.g. `http://127.0.0.1:3000`).
    pub base_url: String,
    /// Client role: `monitor` or `instructor`.
    pub role: Role,
    /// Optional pre-existing session ID. If missing, a session is created on startup.
    pub session_id: Option<String>,
    /// Optional initial command to send after subscribing (e.g. `setEnergy:200`).
    pub initial_command: Option<String>,
}

/// Role of the firmware client.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Role {
    Monitor,
    Instructor,
}

impl Role {
    #[must_use]
    pub fn as_str(&self) -> &'static str {
        match self {
            Role::Monitor => "monitor",
            Role::Instructor => "instructor",
        }
    }

    /// Parse role from string (case-insensitive).
    pub fn parse(s: &str) -> Result<Self, ConfigError> {
        match s.to_ascii_lowercase().as_str() {
            "monitor" => Ok(Role::Monitor),
            "instructor" => Ok(Role::Instructor),
            other => Err(ConfigError::InvalidRole(other.to_string())),
        }
    }
}

impl From<Role> for protocol::Role {
    fn from(r: Role) -> Self {
        match r {
            Role::Monitor => protocol::Role::Monitor,
            Role::Instructor => protocol::Role::Instructor,
        }
    }
}

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum ConfigError {
    #[error("invalid role: {0} (expected monitor|instructor)")]
    InvalidRole(String),
}

impl Config {
    /// Load configuration from environment variables.
    ///
    /// - `CORSIM_BASE_URL` (default: `http://127.0.0.1:3000`)
    /// - `CORSIM_ROLE` (default: `monitor`)
    /// - `CORSIM_SESSION_ID` (optional)
    /// - `CORSIM_COMMAND` (optional, e.g. `setEnergy:200`)
    pub fn from_env() -> Result<Self, ConfigError> {
        let base_url =
            env::var("CORSIM_BASE_URL").unwrap_or_else(|_| "http://127.0.0.1:3000".to_string());
        let role_str = env::var("CORSIM_ROLE").unwrap_or_else(|_| "monitor".to_string());
        let role = Role::parse(&role_str)?;
        let session_id = env::var("CORSIM_SESSION_ID").ok().filter(|s| !s.is_empty());
        let initial_command = env::var("CORSIM_COMMAND").ok().filter(|s| !s.is_empty());
        Ok(Self {
            base_url,
            role,
            session_id,
            initial_command,
        })
    }
}

pub use Role as FirmwareRole;
