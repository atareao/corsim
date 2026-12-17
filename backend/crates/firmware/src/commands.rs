//! Command queue and role-gate for the firmware client.
//!
//! Replicates the server's role restriction on the client side (source of truth:
//! `backend/crates/server/src/lib.rs` → `handle_command`).
//! - `monitor` cannot send instructor-only commands
//! - `instructor` can send any command
//!
//! Commands are enqueued and emitted in FIFO order.

use crate::config::FirmwareRole;
use protocol::ClientCommand;
use std::collections::VecDeque;
use tokio::sync::mpsc;

/// Error returned when a command is denied by the local role gate.
#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum CommandGateError {
    #[error("role {role:?} cannot send {command} (instructor only)")]
    Denied { role: FirmwareRole, command: String },
}

/// Returns `true` if the command is restricted to the instructor role.
///
/// This is an **exhaustive** mirror of the role checks in the server's
/// `handle_command` (`backend/crates/server/src/lib.rs`). The exhaustive match
/// (no wildcard for guarded variants) makes the compiler flag new
/// `ClientCommand` variants so the gate stays in sync with the protocol.
#[must_use]
pub fn is_instructor_only(command: &ClientCommand) -> bool {
    match command {
        // Instructor-only (server: `if role != Role::Instructor { return Error }`)
        ClientCommand::SetRhythm { .. }
        | ClientCommand::SetAccessory { .. }
        | ClientCommand::SetPatientProfile { .. }
        | ClientCommand::SetTherapyMode { .. }
        | ClientCommand::DeaStartAnalysis
        | ClientCommand::DeaCancel
        | ClientCommand::SetManualEnergy { .. }
        | ClientCommand::SetManualSync { .. }
        | ClientCommand::SetImpedance { .. }
        | ClientCommand::SetPacerMode { .. }
        | ClientCommand::SetPacerRate { .. }
        | ClientCommand::SetPacerOutput { .. }
        | ClientCommand::SetPacerEnabled { .. } => true,

        // Allowed for both roles (server: no role check). Keep explicit so new
        // variants force a conscious decision here.
        ClientCommand::SetEnergy { .. }
        | ClientCommand::Charge
        | ClientCommand::Shock { .. }
        | ClientCommand::LogEvent { .. }
        | ClientCommand::SetFrozen { .. }
        | ClientCommand::SetAlarmLimits { .. } => false,
    }
}

/// Returns `true` if the given role is allowed to send the command locally.
///
/// Mirrors the server rule in `handle_command`:
/// instructor-only commands are denied for `monitor`; everything else is allowed.
#[must_use]
pub fn role_allows(role: FirmwareRole, command: &ClientCommand) -> bool {
    if is_instructor_only(command) {
        matches!(role, FirmwareRole::Instructor)
    } else {
        true
    }
}

/// Validate a command against the local role gate.
pub fn gate_command(role: FirmwareRole, command: &ClientCommand) -> Result<(), CommandGateError> {
    if role_allows(role, command) {
        Ok(())
    } else {
        let name = command_name(command);
        Err(CommandGateError::Denied {
            role,
            command: name.to_string(),
        })
    }
}

/// Human-readable command name for errors/logs.
#[must_use]
pub fn command_name(command: &ClientCommand) -> &'static str {
    match command {
        ClientCommand::SetEnergy { .. } => "SetEnergy",
        ClientCommand::SetRhythm { .. } => "SetRhythm",
        ClientCommand::SetAccessory { .. } => "SetAccessory",
        ClientCommand::SetPatientProfile { .. } => "SetPatientProfile",
        ClientCommand::Charge => "Charge",
        ClientCommand::Shock { .. } => "Shock",
        ClientCommand::LogEvent { .. } => "LogEvent",
        ClientCommand::SetTherapyMode { .. } => "SetTherapyMode",
        ClientCommand::DeaStartAnalysis => "DeaStartAnalysis",
        ClientCommand::DeaCancel => "DeaCancel",
        ClientCommand::SetManualEnergy { .. } => "SetManualEnergy",
        ClientCommand::SetManualSync { .. } => "SetManualSync",
        ClientCommand::SetPacerMode { .. } => "SetPacerMode",
        ClientCommand::SetPacerRate { .. } => "SetPacerRate",
        ClientCommand::SetPacerOutput { .. } => "SetPacerOutput",
        ClientCommand::SetPacerEnabled { .. } => "SetPacerEnabled",
        ClientCommand::SetImpedance { .. } => "SetImpedance",
        ClientCommand::SetFrozen { .. } => "SetFrozen",
        ClientCommand::SetAlarmLimits { .. } => "SetAlarmLimits",
    }
}

/// Parse a `CORSIM_COMMAND` env value into a [`ClientCommand`].
///
/// Supported formats (as documented in `docs/firmware.md` / bin):
/// - `setEnergy:<joules>` (e.g. `setEnergy:200`)
/// - `setRhythm:<Rhythm>` (e.g. `setRhythm:Fv`)
///
/// Returns `None` for unknown/invalid formats.
#[must_use]
pub fn parse_initial_command(raw: &str) -> Option<ClientCommand> {
    let raw = raw.trim();
    if let Some(rest) = raw.strip_prefix("setEnergy:") {
        let joules: u16 = rest.trim().parse().ok()?;
        return Some(ClientCommand::SetEnergy { joules });
    }
    if let Some(rest) = raw.strip_prefix("setRhythm:") {
        let rhythm = match rest.trim() {
            "Sinusal" => protocol::Rhythm::Sinusal,
            "Fv" => protocol::Rhythm::Fv,
            "Tv" => protocol::Rhythm::Tv,
            "Asistolia" => protocol::Rhythm::Asistolia,
            "Pea" => protocol::Rhythm::Pea,
            _ => return None,
        };
        return Some(ClientCommand::SetRhythm { rhythm });
    }
    None
}

/// A simple FIFO command queue.
///
/// Wraps a `VecDeque` for deterministic testing and also exposes an async mpsc
/// channel helper for the runtime emitter.
#[derive(Debug, Default)]
pub struct CommandQueue {
    inner: VecDeque<ClientCommand>,
}

impl CommandQueue {
    #[must_use]
    pub fn new() -> Self {
        Self {
            inner: VecDeque::new(),
        }
    }

    /// Enqueue a command at the back.
    pub fn enqueue(&mut self, cmd: ClientCommand) {
        self.inner.push_back(cmd);
    }

    /// Dequeue the next command (FIFO).
    pub fn dequeue(&mut self) -> Option<ClientCommand> {
        self.inner.pop_front()
    }

    #[must_use]
    pub fn len(&self) -> usize {
        self.inner.len()
    }

    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.inner.is_empty()
    }
}

/// Create an mpsc command channel (queue) with the given buffer size.
///
/// Returns (sender, receiver). The receiver yields commands in FIFO order.
pub fn command_channel(
    buffer: usize,
) -> (mpsc::Sender<ClientCommand>, mpsc::Receiver<ClientCommand>) {
    mpsc::channel(buffer)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::FirmwareRole;
    use protocol::{
        Accessory, AlarmLimits, ClientCommand, PacerMode, PatientProfile, Rhythm, TherapyMode,
    };

    #[test]
    fn monitor_denies_set_rhythm_locally() {
        let cmd = ClientCommand::SetRhythm { rhythm: Rhythm::Fv };
        let res = gate_command(FirmwareRole::Monitor, &cmd);
        assert!(res.is_err(), "monitor must not be allowed to SetRhythm");
    }

    #[test]
    fn monitor_denies_set_accessory_locally() {
        let cmd = ClientCommand::SetAccessory {
            accessory: Accessory::Palas,
        };
        let res = gate_command(FirmwareRole::Monitor, &cmd);
        assert!(res.is_err(), "monitor must not be allowed to SetAccessory");
    }

    #[test]
    fn instructor_allows_set_rhythm() {
        let cmd = ClientCommand::SetRhythm { rhythm: Rhythm::Fv };
        let res = gate_command(FirmwareRole::Instructor, &cmd);
        assert!(res.is_ok(), "instructor must be allowed to SetRhythm");
    }

    #[test]
    fn instructor_allows_set_energy() {
        let cmd = ClientCommand::SetEnergy { joules: 200 };
        let res = gate_command(FirmwareRole::Instructor, &cmd);
        assert!(res.is_ok());
    }

    #[test]
    fn monitor_allows_set_energy() {
        let cmd = ClientCommand::SetEnergy { joules: 200 };
        let res = gate_command(FirmwareRole::Monitor, &cmd);
        assert!(
            res.is_ok(),
            "monitor should be allowed to send SetEnergy locally"
        );
    }

    // --- B2: exhaustive instructor-only mirror of server handle_command ---

    fn instructor_only_commands() -> Vec<ClientCommand> {
        vec![
            ClientCommand::SetRhythm {
                rhythm: Rhythm::Sinusal,
            },
            ClientCommand::SetAccessory {
                accessory: Accessory::Palas,
            },
            ClientCommand::SetPatientProfile {
                profile: PatientProfile::Adult,
            },
            ClientCommand::SetTherapyMode {
                mode: TherapyMode::Manual,
            },
            ClientCommand::DeaStartAnalysis,
            ClientCommand::DeaCancel,
            ClientCommand::SetManualEnergy { joules: 200 },
            ClientCommand::SetManualSync { sync: true },
            ClientCommand::SetImpedance { ohm: 75 },
            ClientCommand::SetPacerMode {
                mode: PacerMode::Fijo,
            },
            ClientCommand::SetPacerRate { rate_ppm: 70 },
            ClientCommand::SetPacerOutput { output_ma: 30 },
            ClientCommand::SetPacerEnabled { enabled: true },
        ]
    }

    fn monitor_allowed_commands() -> Vec<ClientCommand> {
        vec![
            ClientCommand::SetEnergy { joules: 200 },
            ClientCommand::Charge,
            ClientCommand::Shock {
                source: Accessory::Palas,
                front_button: false,
                left_paddle: true,
                right_paddle: true,
            },
            ClientCommand::LogEvent {
                kind: "test".to_string(),
                payload: None,
            },
            ClientCommand::SetFrozen { frozen: true },
            ClientCommand::SetAlarmLimits {
                limits: AlarmLimits::default(),
            },
        ]
    }

    #[test]
    fn monitor_denies_every_instructor_only_command() {
        for cmd in instructor_only_commands() {
            assert!(
                is_instructor_only(&cmd),
                "{:?} must be classified instructor-only",
                cmd
            );
            let res = gate_command(FirmwareRole::Monitor, &cmd);
            assert!(
                res.is_err(),
                "monitor must be denied instructor-only command: {:?}",
                cmd
            );
        }
    }

    #[test]
    fn instructor_allows_every_instructor_only_command() {
        for cmd in instructor_only_commands() {
            let res = gate_command(FirmwareRole::Instructor, &cmd);
            assert!(res.is_ok(), "instructor must be allowed: {:?}", cmd);
        }
    }

    #[test]
    fn monitor_allows_non_restricted_commands() {
        for cmd in monitor_allowed_commands() {
            assert!(
                !is_instructor_only(&cmd),
                "{:?} must NOT be classified instructor-only",
                cmd
            );
            let res = gate_command(FirmwareRole::Monitor, &cmd);
            assert!(res.is_ok(), "monitor must be allowed: {:?}", cmd);
        }
    }

    #[test]
    fn queue_is_fifo() {
        let mut q = CommandQueue::new();
        q.enqueue(ClientCommand::SetEnergy { joules: 100 });
        q.enqueue(ClientCommand::SetEnergy { joules: 200 });
        q.enqueue(ClientCommand::Charge);
        assert_eq!(q.len(), 3);
        match q.dequeue().unwrap() {
            ClientCommand::SetEnergy { joules } => assert_eq!(joules, 100),
            other => panic!("expected SetEnergy(100), got {other:?}"),
        }
        match q.dequeue().unwrap() {
            ClientCommand::SetEnergy { joules } => assert_eq!(joules, 200),
            other => panic!("expected SetEnergy(200), got {other:?}"),
        }
        match q.dequeue().unwrap() {
            ClientCommand::Charge => {}
            other => panic!("expected Charge, got {other:?}"),
        }
        assert!(q.is_empty());
    }

    #[tokio::test]
    async fn mpsc_channel_preserves_fifo() {
        let (tx, mut rx) = command_channel(8);
        tx.send(ClientCommand::SetEnergy { joules: 10 })
            .await
            .unwrap();
        tx.send(ClientCommand::SetEnergy { joules: 20 })
            .await
            .unwrap();
        tx.send(ClientCommand::Charge).await.unwrap();
        drop(tx);
        let a = rx.recv().await.unwrap();
        let b = rx.recv().await.unwrap();
        let c = rx.recv().await.unwrap();
        assert!(matches!(a, ClientCommand::SetEnergy { joules: 10 }));
        assert!(matches!(b, ClientCommand::SetEnergy { joules: 20 }));
        assert!(matches!(c, ClientCommand::Charge));
    }

    #[test]
    fn parse_initial_command_set_energy() {
        let cmd = parse_initial_command("setEnergy:200").expect("parse");
        assert!(matches!(cmd, ClientCommand::SetEnergy { joules: 200 }));
    }

    #[test]
    fn parse_initial_command_set_rhythm() {
        let cmd = parse_initial_command("setRhythm:Fv").expect("parse");
        assert!(matches!(
            cmd,
            ClientCommand::SetRhythm { rhythm: Rhythm::Fv }
        ));
    }

    #[test]
    fn parse_initial_command_rejects_unknown() {
        assert!(parse_initial_command("bogus:1").is_none());
        assert!(parse_initial_command("setEnergy:notanumber").is_none());
        assert!(parse_initial_command("setRhythm:Nope").is_none());
    }
}
