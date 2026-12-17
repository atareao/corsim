//! HTTP server for the BeneHeart D30 training simulator.
//!
//! Exposes REST + SSE endpoints. The server is authoritative: clients send
//! commands and render the streamed state.

pub mod assets;

#[cfg(feature = "embed")]
pub use assets::EmbeddedAssets;
pub use assets::{resolve_assets, Asset, AssetSource, DiskAssets, MemoryAssets};

use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use axum::{
    body::Body,
    extract::{Path, Query, Request, State},
    http::{header, StatusCode},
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
    Accessory, Alarm, AlarmLimits, ChargeState, ClientCommand, DeaStateView, Energy, LogEntry,
    ManualStateView, PacerMode, PacerStateView, PatientProfile, Rhythm, Role, RoomState,
    ServerEvent, TherapyMode,
};
use serde::{Deserialize, Serialize};
use sim_core::therapy::dea::DeaState as CoreDeaState;
use sim_core::{
    Accessory as CoreAccessory, Rhythm as CoreRhythm, ShockRequest, SimEngine,
    TherapyMode as CoreTherapyMode,
};
use store::{SessionId, SqlitePool};
use tokio::sync::{broadcast, mpsc, oneshot, watch};
use tokio_stream::wrappers::BroadcastStream;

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
    limits_rx: watch::Receiver<AlarmLimits>,
}

impl RoomHandle {
    /// Subscribes to room events.
    #[must_use]
    pub fn subscribe(&self) -> broadcast::Receiver<ServerEvent> {
        self.event_tx.subscribe()
    }

    /// Returns the current alarm limits for this room.
    #[must_use]
    pub fn alarm_limits(&self) -> AlarmLimits {
        *self.limits_rx.borrow()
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
    let therapy_mode = TherapyMode::from(engine.therapy_mode());
    let alarm_limits = AlarmLimits::from(engine.alarm_limits());

    let (dea_state, manual_state, pacer_state) = match engine.therapy_mode() {
        CoreTherapyMode::Dea => {
            let dea_core = engine.dea_state();
            let is_shockable = matches!(
                dea_core,
                CoreDeaState::ShockAdvised | CoreDeaState::Charging | CoreDeaState::Armed
            );
            (
                Some(DeaStateView {
                    state: protocol::DeaState::from(dea_core),
                    shock_count: engine.dea_shock_count(),
                    is_shockable,
                }),
                None,
                None,
            )
        }
        CoreTherapyMode::Manual => {
            let manual_core = engine.manual_state();
            (
                None,
                Some(ManualStateView {
                    energy_j: manual_core.energy_j,
                    charge_state: protocol::ManualChargeState::from(manual_core.charge_state),
                    sync: manual_core.sync,
                    impedance_ohm: manual_core.impedance_ohm,
                    pending_synced_shock: manual_core.pending_synced_shock,
                }),
                None,
            )
        }
        CoreTherapyMode::Pacer => {
            let pacer_core = engine.pacer_state();
            let core_pacer_mode: sim_core::PacerMode = pacer_core.mode.into();
            (
                None,
                None,
                Some(PacerStateView {
                    mode: PacerMode::from(core_pacer_mode),
                    rate_ppm: pacer_core.rate_ppm,
                    output_ma: pacer_core.output_ma,
                    enabled: pacer_core.enabled,
                    capture: pacer_core.capture,
                    ecg_electrodes_warning: pacer_core.ecg_electrodes_warning,
                }),
            )
        }
        CoreTherapyMode::None => (None, None, None),
    };

    let vitals = engine.vitals();
    RoomState {
        rhythm: Rhythm::from(engine.rhythm()),
        accessory: Accessory::from(accessory),
        patient_profile: PatientProfile::from(engine.patient_profile()),
        energy: Energy {
            joules: engine.energy_j(),
        },
        charge_state: ChargeState::from(engine.charge_state()),
        time_ticks: engine.time_ticks(),
        hr_ppm: vitals.hr_ppm,
        therapy_mode,
        dea_state,
        manual_state,
        pacer_state,
        alarm_limits,
        frozen: engine.frozen(),
        spo2_percent: vitals.spo2_percent,
        resp_rpm: vitals.resp_rpm,
    }
}

fn make_state_event(engine: &SimEngine, accessory: CoreAccessory) -> ServerEvent {
    ServerEvent::State {
        state: room_state(engine, accessory),
    }
}

/// Generates alarms based on current vitals and alarm limits (single source).
fn generate_alarms(engine: &SimEngine) -> Vec<Alarm> {
    let limits = engine.alarm_limits();
    let vitals = engine.vitals();
    let mut alarms = Vec::new();

    // Heart rate alarm
    if vitals.hr_ppm > limits.hr.0 {
        alarms.push(Alarm::Hr {
            high: true,
            value: vitals.hr_ppm,
        });
    } else if vitals.hr_ppm < limits.hr.1 {
        alarms.push(Alarm::Hr {
            high: false,
            value: vitals.hr_ppm,
        });
    }

    // SpO2 alarm (SpO2 == 0 means "not measurable" -> critical).
    if vitals.spo2_percent > limits.spo2.0 {
        alarms.push(Alarm::Spo2 {
            high: true,
            value: vitals.spo2_percent,
        });
    } else if vitals.spo2_percent < limits.spo2.1 {
        alarms.push(Alarm::Spo2 {
            high: false,
            value: vitals.spo2_percent,
        });
    }

    // Respiration rate alarm.
    if vitals.resp_rpm > limits.resp.0 {
        alarms.push(Alarm::Resp {
            high: true,
            value: vitals.resp_rpm,
        });
    } else if vitals.resp_rpm < limits.resp.1 {
        alarms.push(Alarm::Resp {
            high: false,
            value: vitals.resp_rpm,
        });
    }

    alarms
}

fn spawn_room(pool: SqlitePool, session_id: String) -> RoomHandle {
    let (cmd_tx, mut cmd_rx) = mpsc::channel::<RoomCommand>(COMMAND_BUFFER);
    let (event_tx, _event_rx) = broadcast::channel::<ServerEvent>(BROADCAST_CAPACITY);
    let (limits_tx, limits_rx) =
        watch::channel(AlarmLimits::from(sim_core::AlarmLimits::default()));
    let tx = event_tx.clone();
    let actor_tx = event_tx.clone();

    tokio::spawn(async move {
        let tx = actor_tx;
        let mut engine = SimEngine::new();
        let _ = limits_tx.send(AlarmLimits::from(engine.alarm_limits()));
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

                    // Get R-wave marks and pacing spikes before ticking
                    let r_wave_marks = engine.r_wave_marks(TICK_SAMPLES);
                    let pacing_spikes = engine.pacing_spikes(TICK_SAMPLES);

                    let pleth = engine.pleth_buffer(TICK_SAMPLES);
                    let resp = engine.resp_buffer(TICK_SAMPLES);
                    engine.tick_n(TICK_SAMPLES as u64);

                    // Deferred synchronized shocks delivered on an R-wave
                    // during this tick are persisted now (never at request time).
                    while let Some(outcome) = engine.take_delivered_shock() {
                        let payload = serde_json::json!({
                            "joules": outcome.energy_j,
                            "mode": "Manual",
                            "sync": true,
                        });
                        let sid = SessionId::from(session_id.as_str());
                        let _ = store::append_event(&pool, &sid, "Shock", &payload.to_string()).await;
                    }

                    // Emit WaveChunk with R-wave marks and pacing spikes
                    let _ = tx.send(ServerEvent::WaveChunk {
                        ecg,
                        pleth,
                        resp,
                        start_tick,
                        sample_rate_hz: SAMPLE_RATE_HZ,
                        r_wave_marks,
                        pacing_spikes,
                    });

                    // Emit the current alarms every tick; an empty list
                    // actively clears previously raised alarms on clients.
                    // (AlarmLimits is sent per-subscriber on join, see stream_session.)
                    let alarms = generate_alarms(&engine);
                    let _ = tx.send(ServerEvent::Alarms { alarms });

                    let _ = tx.send(make_state_event(&engine, accessory));
                }
                maybe_cmd = cmd_rx.recv() => {
                    let Some(cmd) = maybe_cmd else {
                        break;
                    };
                    let response = handle_command(&pool, &session_id, &mut engine, &mut accessory, cmd.role, cmd.command).await;
                    let _ = limits_tx.send(AlarmLimits::from(engine.alarm_limits()));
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
                        ServerEvent::AlarmLimits { .. } | ServerEvent::Alarms { .. } => {
                            let _ = tx.send(response.clone());
                        }
                    }
                    let _ = cmd.reply.send(response);
                }
            }
        }
    });

    RoomHandle {
        cmd_tx,
        event_tx: tx,
        limits_rx,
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
            engine.set_accessory(*accessory);
            make_state_event(engine, *accessory)
        }
        ClientCommand::SetPatientProfile { profile } => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can change patient profile".to_string(),
                };
            }
            engine.set_patient_profile(sim_core::PatientProfile::from(profile));
            make_state_event(engine, *accessory)
        }
        ClientCommand::Charge => {
            // Therapy routing: Manual charges only from Idle, DEA only from
            // ShockAdvised (charging is otherwise automatic). Mode None
            // explicitly conserves the legacy monitoring-mode charge cycle
            // (only from legacy Idle) for backward compatibility — see the
            // protocol docs on `Charge`. Invalid transitions are rejected
            // without mutating state.
            match engine.therapy_mode() {
                CoreTherapyMode::Manual => {
                    if engine.manual_state().charge_state
                        != sim_core::therapy::manual::ManualChargeState::Idle
                    {
                        ServerEvent::Error {
                            message: "charge rejected: manual charge only from Idle".to_string(),
                        }
                    } else {
                        engine.start_charge_therapy();
                        make_state_event(engine, *accessory)
                    }
                }
                CoreTherapyMode::Dea => {
                    if engine.dea_state() != CoreDeaState::ShockAdvised {
                        ServerEvent::Error {
                            message:
                                "charge rejected: DEA charges automatically after ShockAdvised"
                                    .to_string(),
                        }
                    } else {
                        engine.start_charge_therapy();
                        make_state_event(engine, *accessory)
                    }
                }
                CoreTherapyMode::Pacer => ServerEvent::Error {
                    message: "charge rejected: not available in pacer mode".to_string(),
                },
                CoreTherapyMode::None => {
                    if !matches!(engine.charge_state(), sim_core::ChargeState::Idle) {
                        ServerEvent::Error {
                            message: "charge rejected: legacy charge only from Idle".to_string(),
                        }
                    } else {
                        engine.start_charge();
                        make_state_event(engine, *accessory)
                    }
                }
            }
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
            // Therapy routing: in Manual/DEA modes a shock is accepted only
            // when Armed (a synced Manual request stays pending until the
            // next R-wave). Mode None explicitly conserves the legacy cycle
            // (only from legacy Charged) — see protocol docs on `Shock`.
            let therapy_mode = engine.therapy_mode();
            let rejection: Option<String> = match therapy_mode {
                CoreTherapyMode::Manual => {
                    let charge = engine.manual_state().charge_state;
                    if matches!(
                        charge,
                        sim_core::therapy::manual::ManualChargeState::Armed
                            | sim_core::therapy::manual::ManualChargeState::Charged
                    ) {
                        None
                    } else {
                        Some("shock rejected: manual shock only when Armed".to_string())
                    }
                }
                CoreTherapyMode::Dea => {
                    if engine.dea_state() == CoreDeaState::Armed {
                        None
                    } else {
                        Some("shock rejected: DEA shock only when Armed".to_string())
                    }
                }
                CoreTherapyMode::Pacer => {
                    Some("shock rejected: not available in pacer mode".to_string())
                }
                CoreTherapyMode::None => None,
            };
            if let Some(message) = rejection {
                return ServerEvent::Error { message };
            }
            let outcome = match therapy_mode {
                CoreTherapyMode::None => engine.apply_shock(req),
                _ => engine.request_shock_therapy(req),
            };
            match outcome {
                Ok(outcome) => {
                    // Persist only actually delivered shocks. A synced Manual
                    // request reports delivered=false and is persisted later,
                    // when the deferred delivery lands on the R-wave (tick loop).
                    if outcome.delivered {
                        let mode_label = match therapy_mode {
                            CoreTherapyMode::Manual => "Manual".to_string(),
                            CoreTherapyMode::Dea => "Dea".to_string(),
                            _ => format!("{:?}", source),
                        };
                        let payload = serde_json::json!({
                            "joules": outcome.energy_j,
                            "mode": mode_label,
                        });
                        let sid = SessionId::from(session_id);
                        let payload_str = payload.to_string();
                        let _ = store::append_event(pool, &sid, "Shock", &payload_str).await;
                    }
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
        ClientCommand::SetTherapyMode { mode } => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can change therapy mode".to_string(),
                };
            }
            engine.set_therapy_mode(CoreTherapyMode::from(mode));
            engine.set_accessory(*accessory); // Re-apply accessory to update therapy engines
            make_state_event(engine, *accessory)
        }
        ClientCommand::DeaStartAnalysis => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can start DEA analysis".to_string(),
                };
            }
            engine.dea_start_analysis();
            make_state_event(engine, *accessory)
        }
        ClientCommand::DeaCancel => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can cancel DEA".to_string(),
                };
            }
            engine.dea_cancel();
            make_state_event(engine, *accessory)
        }
        ClientCommand::SetManualEnergy { joules } => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can set manual energy".to_string(),
                };
            }
            match engine.set_manual_energy(joules) {
                Ok(()) => make_state_event(engine, *accessory),
                Err(e) => ServerEvent::Error {
                    message: format!("invalid manual energy: {}", e.value),
                },
            }
        }
        ClientCommand::SetManualSync { sync } => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can set manual sync".to_string(),
                };
            }
            engine.set_manual_sync(sync);
            make_state_event(engine, *accessory)
        }
        ClientCommand::SetImpedance { ohm } => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can set impedance".to_string(),
                };
            }
            match engine.set_impedance(ohm) {
                Ok(()) => make_state_event(engine, *accessory),
                Err(e) => ServerEvent::Error {
                    message: format!("invalid impedance: {}", e.value),
                },
            }
        }
        ClientCommand::SetPacerMode { mode } => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can set pacer mode".to_string(),
                };
            }
            let core_mode = sim_core::PacerMode::from(mode);
            engine.set_pacer_mode_therapy(sim_core::therapy::pacer::PacerMode::from(core_mode));
            make_state_event(engine, *accessory)
        }
        ClientCommand::SetPacerRate { rate_ppm } => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can set pacer rate".to_string(),
                };
            }
            match engine.set_pacer_rate(rate_ppm) {
                Ok(()) => make_state_event(engine, *accessory),
                Err(e) => ServerEvent::Error {
                    message: format!("invalid pacer rate: {}", e.value),
                },
            }
        }
        ClientCommand::SetPacerOutput { output_ma } => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can set pacer output".to_string(),
                };
            }
            match engine.set_pacer_output(output_ma) {
                Ok(()) => make_state_event(engine, *accessory),
                Err(e) => ServerEvent::Error {
                    message: format!("invalid pacer output: {}", e.value),
                },
            }
        }
        ClientCommand::SetPacerEnabled { enabled } => {
            if role != Role::Instructor {
                return ServerEvent::Error {
                    message: "only instructor can set pacer enabled".to_string(),
                };
            }
            engine.set_pacer_enabled_therapy(enabled);
            make_state_event(engine, *accessory)
        }
        ClientCommand::SetFrozen { frozen } => {
            engine.set_frozen(frozen);
            make_state_event(engine, *accessory)
        }
        ClientCommand::SetAlarmLimits { limits } => {
            match engine.set_alarm_limits(sim_core::AlarmLimits::from(limits)) {
                Ok(()) => make_state_event(engine, *accessory),
                Err(_) => ServerEvent::Error {
                    message: "invalid alarm limits: high must be >= low".to_string(),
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
    app_with_assets(state, resolve_assets())
}

/// Builds the router, serving static files from `static_dir` with SPA fallback.
pub fn app_with_static(state: AppState, static_dir: PathBuf) -> Router {
    app_with_assets(state, Arc::new(DiskAssets::new(static_dir)))
}

/// Builds the router, serving static assets from the given source with SPA fallback.
pub fn app_with_assets(state: AppState, assets: Arc<dyn AssetSource>) -> Router {
    let fallback_assets = Arc::clone(&assets);
    Router::new()
        .route("/health", get(health))
        .route("/api/theme", get(get_theme).put(put_theme))
        .route("/api/sessions", post(create_session))
        .route("/api/session/{id}/stream", get(stream_session))
        .route("/api/session/{id}/command", post(post_command))
        .route("/api/sessions/{id}/summary", get(get_summary))
        .fallback(move |req: Request| async move { serve_spa_asset(fallback_assets, req) })
        .with_state(state)
}

fn serve_spa_asset(assets: Arc<dyn AssetSource>, req: Request) -> Response {
    let path = req.uri().path().trim_start_matches('/');
    let asset = if path.is_empty() {
        assets.index()
    } else {
        assets.get(path).or_else(|| assets.index())
    };

    match asset {
        Some(asset) => (
            StatusCode::OK,
            [(header::CONTENT_TYPE, asset.mime)],
            Body::from(asset.bytes),
        )
            .into_response(),
        None => (StatusCode::NOT_FOUND, "not found").into_response(),
    }
}

/// Liveness probe.
pub async fn health() -> &'static str {
    "ok"
}

#[derive(Debug, Deserialize)]
pub struct ThemeQuery {
    /// Cuando es `true` fuerza una lectura fresca desde SQLite.
    /// Actualmente es funcionalmente no-op porque `ThemeRepo::get` ya lee siempre
    /// directamente de la base de datos sin caché intermedia; se acepta cualquier
    /// valor presente y se responde 200 con el cuerpo habitual.
    #[serde(rename = "forceRefresh")]
    pub force_refresh: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct PutThemeBody {
    pub role: Option<String>,
    pub theme: Option<String>,
}

/// Parsea el tema desde string (valores permitidos: "default", "high_contrast", "custom").
fn parse_visual_theme(value: &str) -> Result<sim_core::VisualTheme, String> {
    match value {
        "default" => Ok(sim_core::VisualTheme::Default),
        "high_contrast" => Ok(sim_core::VisualTheme::HighContrast),
        "custom" => Ok(sim_core::VisualTheme::Custom),
        other => Err(format!("invalid theme: {other}")),
    }
}

/// Obtiene el tema visual actual.
/// Acepta el query-param opcional `forceRefresh=true`; su semántica es de lectura fresca,
/// pero hoy es funcionalmente no-op porque `ThemeRepo::get` lee siempre de SQLite sin
/// caché intermedia. Cualquier valor presente se acepta y se responde 200 con el body habitual.
pub async fn get_theme(
    State(state): State<AppState>,
    Query(_query): Query<ThemeQuery>,
) -> Json<serde_json::Value> {
    let theme = store::ThemeRepo::get(&state.pool)
        .await
        .unwrap_or(sim_core::VisualTheme::Default);
    Json(serde_json::json!({"theme": theme.to_string()}))
}

/// Actualiza el tema visual (solo instructor).
/// Body: { "role": <string>, "theme": <string> } donde theme ∈ {"default","high_contrast","custom"}.
/// Gate de rol self-reported igual que `StreamQuery::parsed_role`: solo "instructor" pasa;
/// rol ausente o distinto → 401. Tema inválido o body malformado → 400.
/// Éxito → 200 { "success": true, "theme": "<tema en minúsculas>" }.
pub async fn put_theme(
    State(state): State<AppState>,
    body: Result<Json<PutThemeBody>, axum::extract::rejection::JsonRejection>,
) -> Response {
    let Json(body) = match body {
        Ok(json) => json,
        Err(err) => {
            return (
                StatusCode::BAD_REQUEST,
                Json(ErrorBody {
                    error: format!("invalid body: {err}"),
                }),
            )
                .into_response();
        }
    };
    // Gate de rol: solo instructor (mismo criterio que StreamQuery::parsed_role).
    match body.role.as_deref() {
        Some("instructor") => {}
        Some("monitor") | None => {
            return (
                StatusCode::UNAUTHORIZED,
                Json(ErrorBody {
                    error: "unauthorized: instructor role required".to_string(),
                }),
            )
                .into_response();
        }
        Some(other) => {
            return (
                StatusCode::UNAUTHORIZED,
                Json(ErrorBody {
                    error: format!("unauthorized: invalid role: {other}"),
                }),
            )
                .into_response();
        }
    }

    let theme_str = match body.theme.as_deref() {
        Some(t) => t,
        None => {
            return (
                StatusCode::BAD_REQUEST,
                Json(ErrorBody {
                    error: "missing theme".to_string(),
                }),
            )
                .into_response();
        }
    };

    let theme = match parse_visual_theme(theme_str) {
        Ok(t) => t,
        Err(e) => {
            return (StatusCode::BAD_REQUEST, Json(ErrorBody { error: e })).into_response();
        }
    };

    if let Err(err) = store::ThemeRepo::set(&state.pool, theme).await {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(ErrorBody {
                error: err.to_string(),
            }),
        )
            .into_response();
    }

    (
        StatusCode::OK,
        Json(serde_json::json!({
            "success": true,
            "theme": theme.to_string()
        })),
    )
        .into_response()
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
    // Per-subscriber join event: every connection receives the current
    // AlarmLimits as its very first event (before the first broadcast State),
    // regardless of when it joined the room.
    let join_event = ServerEvent::AlarmLimits {
        limits: handle.alarm_limits(),
    };
    // Build stream filtering lagged errors so subscribers never get disconnected due to slow consumption.
    let broadcast_events = BroadcastStream::new(rx).filter_map(|res| async move { res.ok() });
    let stream = futures::stream::once(async move { join_event })
        .chain(broadcast_events)
        .map(|event| {
            let data = serde_json::to_string(&event).unwrap_or_default();
            Ok::<Event, std::convert::Infallible>(
                Event::default().event(event.event_name()).data(data),
            )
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
        store::ThemeRepo::ensure_default_row(&pool)
            .await
            .expect("ensure default theme row");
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

    fn memory_assets() -> Arc<dyn AssetSource> {
        Arc::new(MemoryAssets::new(std::collections::HashMap::from([
            ("index.html".to_string(), b"<h1>corsim</h1>".to_vec()),
            ("assets/app.js".to_string(), b"console.log(1)".to_vec()),
        ])))
    }

    #[tokio::test]
    async fn spa_memory_existing_resource_serves_bytes_and_mime() {
        let state = test_state().await;
        let response = app_with_assets(state, memory_assets())
            .oneshot(
                Request::builder()
                    .uri("/assets/app.js")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK);
        let content_type = response
            .headers()
            .get("content-type")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        assert_eq!(content_type, "text/javascript");
        let body = body_string(response).await;
        assert_eq!(body, "console.log(1)");
    }

    #[tokio::test]
    async fn spa_memory_unknown_route_serves_index_html() {
        let state = test_state().await;
        let response = app_with_assets(state, memory_assets())
            .oneshot(
                Request::builder()
                    .uri("/instructor")
                    .body(Body::empty())
                    .expect("request"),
            )
            .await
            .expect("response");
        assert_eq!(response.status(), StatusCode::OK);
        let content_type = response
            .headers()
            .get("content-type")
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        assert_eq!(content_type, "text/html");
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
    async fn instructor_can_set_impedance() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;

        // manualState only present in Manual therapy mode
        let (_, _) = post_command(
            &state,
            &sid,
            "instructor",
            serde_json::json!({"type": "setTherapyMode", "mode": "manual"}),
        )
        .await;

        let (_, value) = post_command(
            &state,
            &sid,
            "instructor",
            serde_json::json!({"type": "setImpedance", "ohm": 250}),
        )
        .await;
        assert_eq!(value["type"], "state");
        assert_eq!(value["state"]["manualState"]["impedanceOhm"], 250);
    }

    #[tokio::test]
    async fn monitor_cannot_set_impedance() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;

        let (_, _) = post_command(
            &state,
            &sid,
            "instructor",
            serde_json::json!({"type": "setTherapyMode", "mode": "manual"}),
        )
        .await;

        let (_, denied) = post_command(
            &state,
            &sid,
            "monitor",
            serde_json::json!({"type": "setImpedance", "ohm": 250}),
        )
        .await;
        assert_eq!(denied["type"], "error");
        assert_eq!(
            denied["message"], "only instructor can set impedance",
            "denied response: {denied}"
        );

        // State unchanged: default 51 observed via instructor command
        let (_, after) = post_command(
            &state,
            &sid,
            "instructor",
            serde_json::json!({"type": "setManualSync", "sync": false}),
        )
        .await;
        assert_eq!(after["state"]["manualState"]["impedanceOhm"], 51);
    }

    #[tokio::test]
    async fn out_of_range_impedance_rejected_without_change() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;

        let (_, _) = post_command(
            &state,
            &sid,
            "instructor",
            serde_json::json!({"type": "setTherapyMode", "mode": "manual"}),
        )
        .await;

        let (_, value) = post_command(
            &state,
            &sid,
            "instructor",
            serde_json::json!({"type": "setImpedance", "ohm": 500}),
        )
        .await;
        assert_eq!(value["type"], "error");

        // State unchanged: default 51 observed via instructor command
        let (_, after) = post_command(
            &state,
            &sid,
            "instructor",
            serde_json::json!({"type": "setManualSync", "sync": false}),
        )
        .await;
        assert_eq!(after["state"]["manualState"]["impedanceOhm"], 51);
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

    #[test]
    fn alarms_spo2_zero_is_critical_from_engine_vitals() {
        let mut engine = SimEngine::new();
        engine.set_rhythm(CoreRhythm::Asistolia);
        let alarms = generate_alarms(&engine);
        assert!(
            alarms.contains(&Alarm::Spo2 {
                high: false,
                value: 0
            }),
            "SpO2 == 0 must raise a critical alarm, got {alarms:?}"
        );
    }

    #[test]
    fn alarms_use_engine_vitals_and_clear_when_normal() {
        let mut engine = SimEngine::new();
        engine.set_rhythm(CoreRhythm::Tv);
        let alarms = generate_alarms(&engine);
        assert!(
            alarms.contains(&Alarm::Hr {
                high: true,
                value: 180
            }),
            "TV heart rate must alarm high, got {alarms:?}"
        );
        // TV has no pulse => SpO2 not measurable (0) raises a low alarm.
        assert!(alarms.contains(&Alarm::Spo2 {
            high: false,
            value: 0
        }));

        // Transition back to normal vitals: the alarm list must clear.
        engine.set_rhythm(CoreRhythm::Sinusal);
        assert!(
            generate_alarms(&engine).is_empty(),
            "sinus vitals must produce an empty (clearing) alarm list"
        );
    }

    #[tokio::test]
    async fn set_patient_profile_updates_state_and_recalculates_default_energy() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let mut engine = SimEngine::new();
        let mut accessory = CoreAccessory::Elect;

        // Default profile is Adult.
        let snap = make_state_event(&engine, accessory);
        match snap {
            ServerEvent::State { state } => {
                assert_eq!(state.patient_profile, PatientProfile::Adult);
            }
            other => panic!("expected State, got {other:?}"),
        }

        // Switch to Manual so we can observe the manual energy default.
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetTherapyMode {
                mode: TherapyMode::Manual,
            },
        )
        .await;
        assert!(matches!(resp, ServerEvent::State { .. }), "got {resp:?}");

        // Change profile to Pediatric: engine recalculates default energy (100 J).
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetPatientProfile {
                profile: PatientProfile::Pediatric,
            },
        )
        .await;
        match resp {
            ServerEvent::State { state } => {
                assert_eq!(state.patient_profile, PatientProfile::Pediatric);
                assert_eq!(state.energy.joules, 100);
                let manual = state.manual_state.expect("manual state");
                assert_eq!(manual.energy_j, 100);
            }
            other => panic!("expected State, got {other:?}"),
        }

        // Neonate keeps pediatric-equivalent default (100 J).
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetPatientProfile {
                profile: PatientProfile::Neonate,
            },
        )
        .await;
        match resp {
            ServerEvent::State { state } => {
                assert_eq!(state.patient_profile, PatientProfile::Neonate);
                assert_eq!(state.energy.joules, 100);
            }
            other => panic!("expected State, got {other:?}"),
        }
    }

    #[tokio::test]
    async fn set_patient_profile_rejected_for_monitor() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let mut engine = SimEngine::new();
        let mut accessory = CoreAccessory::Elect;

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Monitor,
            ClientCommand::SetPatientProfile {
                profile: PatientProfile::Pediatric,
            },
        )
        .await;
        assert!(matches!(resp, ServerEvent::Error { .. }), "got {resp:?}");
        assert_eq!(engine.patient_profile(), sim_core::PatientProfile::Adult);
    }

    #[tokio::test]
    async fn manual_charge_only_from_idle_shock_only_when_armed() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let mut engine = SimEngine::new();
        let mut accessory = CoreAccessory::Elect;

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetTherapyMode {
                mode: TherapyMode::Manual,
            },
        )
        .await;
        assert!(matches!(resp, ServerEvent::State { .. }), "got {resp:?}");

        // Charge from Idle routes to the manual therapy engine.
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Monitor,
            ClientCommand::Charge,
        )
        .await;
        match resp {
            ServerEvent::State { state } => {
                let manual = state.manual_state.expect("manual state");
                assert_eq!(manual.charge_state, protocol::ManualChargeState::Charging);
            }
            other => panic!("expected State, got {other:?}"),
        }

        // Charge again while Charging: rejected, no mutation.
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Monitor,
            ClientCommand::Charge,
        )
        .await;
        assert!(matches!(resp, ServerEvent::Error { .. }), "got {resp:?}");
        assert_eq!(
            engine.manual_state().charge_state,
            sim_core::therapy::manual::ManualChargeState::Charging
        );

        // Shock while merely Charging (not Armed): rejected, no mutation.
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Monitor,
            ClientCommand::Shock {
                source: Accessory::Parche,
                front_button: true,
                left_paddle: false,
                right_paddle: false,
            },
        )
        .await;
        assert!(matches!(resp, ServerEvent::Error { .. }), "got {resp:?}");
        assert_eq!(
            engine.manual_state().charge_state,
            sim_core::therapy::manual::ManualChargeState::Charging
        );

        // Finish charging -> Armed; shock now delivers through therapy.
        engine.tick_n(301);
        assert_eq!(
            engine.manual_state().charge_state,
            sim_core::therapy::manual::ManualChargeState::Armed
        );
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Monitor,
            ClientCommand::Shock {
                source: Accessory::Parche,
                front_button: true,
                left_paddle: false,
                right_paddle: false,
            },
        )
        .await;
        match resp {
            ServerEvent::State { state } => {
                let manual = state.manual_state.expect("manual state");
                assert_eq!(manual.charge_state, protocol::ManualChargeState::Idle);
            }
            other => panic!("expected State, got {other:?}"),
        }
    }

    #[tokio::test]
    async fn manual_shock_rejected_even_if_legacy_charge_complete() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let mut engine = SimEngine::new();
        let mut accessory = CoreAccessory::Elect;
        engine.set_therapy_mode(CoreTherapyMode::Manual);

        // Legacy charge completes but the manual therapy engine is Idle:
        // the server must route by therapy mode and reject the shock.
        engine.start_charge();
        engine.tick_n(300);
        assert_eq!(
            engine.manual_state().charge_state,
            sim_core::therapy::manual::ManualChargeState::Idle
        );

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Monitor,
            ClientCommand::Shock {
                source: Accessory::Parche,
                front_button: true,
                left_paddle: false,
                right_paddle: false,
            },
        )
        .await;
        assert!(matches!(resp, ServerEvent::Error { .. }), "got {resp:?}");
    }

    #[tokio::test]
    async fn dea_flow_cancel_and_shock_count_via_server_commands() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let mut engine = SimEngine::new();
        let mut accessory = CoreAccessory::Elect;

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetAccessory {
                accessory: Accessory::Parche,
            },
        )
        .await;
        assert!(matches!(resp, ServerEvent::State { .. }), "got {resp:?}");

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetRhythm { rhythm: Rhythm::Fv },
        )
        .await;
        assert!(matches!(resp, ServerEvent::State { .. }), "got {resp:?}");

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetTherapyMode {
                mode: TherapyMode::Dea,
            },
        )
        .await;
        assert!(matches!(resp, ServerEvent::State { .. }), "got {resp:?}");
        assert_eq!(engine.dea_state(), CoreDeaState::PadsConnect);

        // Charge before ShockAdvised: rejected (DEA charging is automatic).
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Monitor,
            ClientCommand::Charge,
        )
        .await;
        assert!(matches!(resp, ServerEvent::Error { .. }), "got {resp:?}");

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::DeaStartAnalysis,
        )
        .await;
        assert!(matches!(resp, ServerEvent::State { .. }), "got {resp:?}");
        assert_eq!(engine.dea_state(), CoreDeaState::Analyzing);

        // Shock while analyzing: rejected, state unchanged.
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Monitor,
            ClientCommand::Shock {
                source: Accessory::Parche,
                front_button: true,
                left_paddle: false,
                right_paddle: false,
            },
        )
        .await;
        assert!(matches!(resp, ServerEvent::Error { .. }), "got {resp:?}");
        assert_eq!(engine.dea_state(), CoreDeaState::Analyzing);

        engine.tick_n(80);
        assert_eq!(engine.dea_state(), CoreDeaState::ShockAdvised);
        engine.tick_n(301);
        assert_eq!(engine.dea_state(), CoreDeaState::Armed);

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Monitor,
            ClientCommand::Shock {
                source: Accessory::Parche,
                front_button: true,
                left_paddle: false,
                right_paddle: false,
            },
        )
        .await;
        match resp {
            ServerEvent::State { state } => {
                assert_eq!(state.rhythm, Rhythm::Sinusal);
                let dea = state.dea_state.expect("dea state");
                assert_eq!(dea.state, protocol::DeaState::Delivered);
                assert_eq!(dea.shock_count, 1, "shock_count must come from core");
            }
            other => panic!("expected State, got {other:?}"),
        }

        // DeaCancel: instructor only, lands in Cancelled, counter preserved.
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Monitor,
            ClientCommand::DeaCancel,
        )
        .await;
        assert!(matches!(resp, ServerEvent::Error { .. }), "got {resp:?}");

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::DeaCancel,
        )
        .await;
        match resp {
            ServerEvent::State { state } => {
                let dea = state.dea_state.expect("dea state");
                assert_eq!(dea.state, protocol::DeaState::Cancelled);
                assert_eq!(dea.shock_count, 1);
            }
            other => panic!("expected State, got {other:?}"),
        }
    }

    #[tokio::test]
    async fn monitor_cannot_control_therapy_instructor_can() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let mut engine = SimEngine::new();
        let mut accessory = CoreAccessory::Elect;
        engine.set_therapy_mode(CoreTherapyMode::Manual);

        let denied = vec![
            ClientCommand::SetTherapyMode {
                mode: TherapyMode::Pacer,
            },
            ClientCommand::DeaStartAnalysis,
            ClientCommand::DeaCancel,
            ClientCommand::SetManualEnergy { joules: 100 },
            ClientCommand::SetManualSync { sync: true },
            ClientCommand::SetPacerMode {
                mode: PacerMode::Demanda,
            },
            ClientCommand::SetPacerRate { rate_ppm: 80 },
            ClientCommand::SetPacerOutput { output_ma: 60 },
            ClientCommand::SetPacerEnabled { enabled: true },
        ];
        for cmd in denied {
            let resp = handle_command(
                &state.pool,
                &sid,
                &mut engine,
                &mut accessory,
                Role::Monitor,
                cmd.clone(),
            )
            .await;
            assert!(
                matches!(resp, ServerEvent::Error { .. }),
                "monitor {cmd:?} must be rejected, got {resp:?}"
            );
        }
        // Nothing mutated by the denied commands.
        assert_eq!(engine.therapy_mode(), CoreTherapyMode::Manual);
        assert_eq!(engine.manual_state().energy_j, 200);
        assert!(!engine.manual_state().sync);
        assert!(!engine.pacer_state().enabled);

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetManualEnergy { joules: 100 },
        )
        .await;
        assert!(matches!(resp, ServerEvent::State { .. }), "got {resp:?}");
        assert_eq!(engine.manual_state().energy_j, 100);

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetManualSync { sync: true },
        )
        .await;
        assert!(matches!(resp, ServerEvent::State { .. }), "got {resp:?}");
        assert!(engine.manual_state().sync);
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
                ..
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

    #[tokio::test]
    async fn set_frozen_toggles_room_state() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let mut engine = SimEngine::new();
        let mut accessory = CoreAccessory::Elect;

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetFrozen { frozen: true },
        )
        .await;
        match resp {
            ServerEvent::State { state } => assert!(state.frozen),
            other => panic!("expected State, got {other:?}"),
        }
        assert!(engine.frozen());

        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetFrozen { frozen: false },
        )
        .await;
        match resp {
            ServerEvent::State { state } => assert!(!state.frozen),
            other => panic!("expected State, got {other:?}"),
        }
        assert!(!engine.frozen());
    }

    #[tokio::test]
    async fn set_alarm_limits_updates_state_when_valid() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let mut engine = SimEngine::new();
        let mut accessory = CoreAccessory::Elect;

        let limits = protocol::AlarmLimits {
            hr: (130, 45),
            spo2: (98, 85),
            resp: (25, 10),
        };
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetAlarmLimits { limits },
        )
        .await;
        match resp {
            ServerEvent::State { state } => assert_eq!(state.alarm_limits, limits),
            other => panic!("expected State, got {other:?}"),
        }
        assert_eq!(AlarmLimits::from(engine.alarm_limits()), limits);
    }

    #[tokio::test]
    async fn join_alarm_limits_reflects_set_alarm_limits() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let handle = spawn_room(state.pool.clone(), sid);
        let limits = protocol::AlarmLimits {
            hr: (130, 45),
            spo2: (98, 85),
            resp: (25, 10),
        };
        let _ = handle
            .send_command(Role::Instructor, ClientCommand::SetAlarmLimits { limits })
            .await;
        // Same value stream_session sends as the per-subscriber join event.
        assert_eq!(handle.alarm_limits(), limits);
    }

    #[tokio::test]
    async fn set_alarm_limits_invalid_is_rejected_without_mutating() {
        let state = test_state().await;
        let sid = create_session_id(&state).await;
        let mut engine = SimEngine::new();
        let mut accessory = CoreAccessory::Elect;
        let before = engine.alarm_limits();

        let invalid = protocol::AlarmLimits {
            hr: (40, 50), // high < low
            spo2: (100, 90),
            resp: (30, 8),
        };
        let resp = handle_command(
            &state.pool,
            &sid,
            &mut engine,
            &mut accessory,
            Role::Instructor,
            ClientCommand::SetAlarmLimits { limits: invalid },
        )
        .await;
        match resp {
            ServerEvent::Error { message } => {
                assert!(message.contains("invalid alarm limits"), "{message}");
            }
            other => panic!("expected Error, got {other:?}"),
        }
        assert_eq!(engine.alarm_limits(), before);
    }
}
