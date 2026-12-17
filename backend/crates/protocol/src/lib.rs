//! Wire/protocol types shared between Rust backend and TypeScript frontend.
//!
//! Types here derive `serde` for JSON transport and `ts_rs::TS` for
//! TypeScript binding generation. Exported bindings are written to
//! `frontend/src/generated/` relative to the repository root.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

fn is_false(value: &bool) -> bool {
    !*value
}

/// Therapy mode active in the simulation.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS, Default)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(rename_all = "camelCase")]
pub enum TherapyMode {
    /// No therapy mode active (monitoring only).
    #[default]
    None,
    /// DEA (AED) mode.
    Dea,
    /// Manual defibrillation mode.
    Manual,
    /// Transcutaneous pacer mode.
    Pacer,
}

impl From<sim_core::TherapyMode> for TherapyMode {
    fn from(core: sim_core::TherapyMode) -> Self {
        match core {
            sim_core::TherapyMode::None => Self::None,
            sim_core::TherapyMode::Dea => Self::Dea,
            sim_core::TherapyMode::Manual => Self::Manual,
            sim_core::TherapyMode::Pacer => Self::Pacer,
        }
    }
}

impl From<TherapyMode> for sim_core::TherapyMode {
    fn from(wire: TherapyMode) -> Self {
        match wire {
            TherapyMode::None => sim_core::TherapyMode::None,
            TherapyMode::Dea => sim_core::TherapyMode::Dea,
            TherapyMode::Manual => sim_core::TherapyMode::Manual,
            TherapyMode::Pacer => sim_core::TherapyMode::Pacer,
        }
    }
}

/// Patient profile as shown in the monitor top status bar.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
pub enum PatientProfile {
    /// Adult patient (default defibrillation energies).
    Adult,
    /// Pediatric patient (attenuated energies).
    Pediatric,
    /// Neonatal patient (pediatric-equivalent energies).
    Neonate,
}

impl PatientProfile {
    /// Short Spanish label for UI display.
    #[must_use]
    pub const fn label(self) -> &'static str {
        match self {
            Self::Adult => "Adulto",
            Self::Pediatric => "Pediátrico",
            Self::Neonate => "Neon.",
        }
    }
}

impl From<sim_core::PatientProfile> for PatientProfile {
    fn from(core: sim_core::PatientProfile) -> Self {
        match core {
            sim_core::PatientProfile::Adult => Self::Adult,
            sim_core::PatientProfile::Pediatric => Self::Pediatric,
            sim_core::PatientProfile::Neonate => Self::Neonate,
        }
    }
}

impl From<PatientProfile> for sim_core::PatientProfile {
    fn from(wire: PatientProfile) -> Self {
        match wire {
            PatientProfile::Adult => Self::Adult,
            PatientProfile::Pediatric => Self::Pediatric,
            PatientProfile::Neonate => Self::Neonate,
        }
    }
}

/// Rhythm on the wire. Mirrors [`sim_core::Rhythm`] but carries
/// serde/TS derives so it can be sent to the frontend and exported
/// as a TypeScript type.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
pub enum Rhythm {
    /// Normal sinus rhythm.
    Sinusal,
    /// Ventricular fibrillation.
    Fv,
    /// Ventricular tachycardia.
    Tv,
    /// Asystole.
    Asistolia,
    /// Pulseless electrical activity.
    Pea,
}

impl From<sim_core::Rhythm> for Rhythm {
    fn from(core: sim_core::Rhythm) -> Self {
        match core {
            sim_core::Rhythm::Sinusal => Self::Sinusal,
            sim_core::Rhythm::Fv => Self::Fv,
            sim_core::Rhythm::Tv => Self::Tv,
            sim_core::Rhythm::Asistolia => Self::Asistolia,
            sim_core::Rhythm::Pea => Self::Pea,
        }
    }
}

impl From<Rhythm> for sim_core::Rhythm {
    fn from(wire: Rhythm) -> Self {
        match wire {
            Rhythm::Sinusal => Self::Sinusal,
            Rhythm::Fv => Self::Fv,
            Rhythm::Tv => Self::Tv,
            Rhythm::Asistolia => Self::Asistolia,
            Rhythm::Pea => Self::Pea,
        }
    }
}

/// Therapy/accessory source on the wire.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
pub enum Accessory {
    /// ECG electrodes.
    Elect,
    /// Therapy patches.
    Parche,
    /// Manual paddles.
    Palas,
}

impl From<sim_core::Accessory> for Accessory {
    fn from(core: sim_core::Accessory) -> Self {
        match core {
            sim_core::Accessory::Elect => Self::Elect,
            sim_core::Accessory::Parche => Self::Parche,
            sim_core::Accessory::Palas => Self::Palas,
        }
    }
}

impl From<Accessory> for sim_core::Accessory {
    fn from(wire: Accessory) -> Self {
        match wire {
            Accessory::Elect => Self::Elect,
            Accessory::Parche => Self::Parche,
            Accessory::Palas => Self::Palas,
        }
    }
}

/// Defibrillation energy in joules. Valid manual range is 1..=360 J.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
pub struct Energy {
    /// Energy in joules.
    pub joules: u16,
}

impl Energy {
    /// Creates an energy value, rejecting values outside 1..=360 J.
    pub fn new(joules: u16) -> Result<Self, sim_core::EnergyOutOfRange> {
        if !(sim_core::MIN_ENERGY_J..=sim_core::MAX_ENERGY_J).contains(&joules) {
            return Err(sim_core::EnergyOutOfRange { value: joules });
        }
        Ok(Self { joules })
    }

    /// Creates an energy value without range validation (for trusted wire data).
    ///
    /// Note: still prefer [`Energy::new`] at trust boundaries.
    #[must_use]
    pub const fn unchecked(joules: u16) -> Self {
        Self { joules }
    }
}

impl TryFrom<u16> for Energy {
    type Error = sim_core::EnergyOutOfRange;
    fn try_from(value: u16) -> Result<Self, Self::Error> {
        Self::new(value)
    }
}

impl From<Energy> for u16 {
    fn from(value: Energy) -> Self {
        value.joules
    }
}

/// Charge/discharge state on the wire.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
pub enum ChargeState {
    /// No charge in progress.
    Idle,
    /// Charging to the selected energy.
    Charging,
    /// Charged and ready to shock.
    Charged,
}

impl From<sim_core::ChargeState> for ChargeState {
    fn from(core: sim_core::ChargeState) -> Self {
        match core {
            sim_core::ChargeState::Idle => Self::Idle,
            sim_core::ChargeState::Charging => Self::Charging,
            sim_core::ChargeState::Charged => Self::Charged,
        }
    }
}

impl From<ChargeState> for sim_core::ChargeState {
    fn from(wire: ChargeState) -> Self {
        match wire {
            ChargeState::Idle => Self::Idle,
            ChargeState::Charging => Self::Charging,
            ChargeState::Charged => Self::Charged,
        }
    }
}

/// Pacing mode on the wire.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
pub enum PacerMode {
    /// Fixed pacing.
    Fijo,
    /// Demand pacing.
    Demanda,
}

impl From<sim_core::PacerMode> for PacerMode {
    fn from(core: sim_core::PacerMode) -> Self {
        match core {
            sim_core::PacerMode::Fijo => Self::Fijo,
            sim_core::PacerMode::Demanda => Self::Demanda,
        }
    }
}

impl From<PacerMode> for sim_core::PacerMode {
    fn from(wire: PacerMode) -> Self {
        match wire {
            PacerMode::Fijo => Self::Fijo,
            PacerMode::Demanda => Self::Demanda,
        }
    }
}

/// Pacer settings on the wire.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
pub struct PacerSettings {
    /// Programmed pacing rate in ppm.
    pub rate_ppm: u16,
    /// Pacing output in mA.
    pub output_ma: u16,
}

impl Default for PacerSettings {
    fn default() -> Self {
        Self {
            rate_ppm: sim_core::DEFAULT_PACER_RATE_PPM,
            output_ma: sim_core::DEFAULT_PACER_OUTPUT_MA,
        }
    }
}

impl From<sim_core::PacerSettings> for PacerSettings {
    fn from(core: sim_core::PacerSettings) -> Self {
        Self {
            rate_ppm: core.rate_ppm,
            output_ma: core.output_ma,
        }
    }
}

impl From<PacerSettings> for sim_core::PacerSettings {
    fn from(wire: PacerSettings) -> Self {
        Self {
            rate_ppm: wire.rate_ppm,
            output_ma: wire.output_ma,
        }
    }
}

/// Synchronized cardioversion mode on the wire.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
pub enum SyncMode {
    /// Synchronization off (normal defibrillation).
    Off,
    /// Synchronized cardioversion (marks R waves).
    Sync,
}

impl SyncMode {
    /// Whether synchronized mode is active.
    #[must_use]
    pub const fn is_sync(self) -> bool {
        matches!(self, Self::Sync)
    }
}

/// DEA (AED) state view for the frontend.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(rename_all = "camelCase")]
pub struct DeaStateView {
    /// Current DEA state.
    pub state: DeaState,
    /// Number of shocks delivered in this session.
    pub shock_count: u16,
    /// Whether the current rhythm is shockable.
    pub is_shockable: bool,
}

impl From<sim_core::therapy::dea::DeaState> for DeaStateView {
    fn from(core: sim_core::therapy::dea::DeaState) -> Self {
        Self {
            state: DeaState::from(core),
            shock_count: 0, // Not available in core state alone
            is_shockable: matches!(
                core,
                sim_core::therapy::dea::DeaState::ShockAdvised
                    | sim_core::therapy::dea::DeaState::Charging
                    | sim_core::therapy::dea::DeaState::Armed
            ),
        }
    }
}

/// DEA state enum for protocol.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(rename_all = "camelCase")]
pub enum DeaState {
    Idle,
    PadsConnect,
    Analyzing,
    ShockAdvised,
    NoShockAdvised,
    Charging,
    Armed,
    Delivered,
    Cancelled,
}

impl From<sim_core::therapy::dea::DeaState> for DeaState {
    fn from(core: sim_core::therapy::dea::DeaState) -> Self {
        match core {
            sim_core::therapy::dea::DeaState::Idle => Self::Idle,
            sim_core::therapy::dea::DeaState::PadsConnect => Self::PadsConnect,
            sim_core::therapy::dea::DeaState::Analyzing => Self::Analyzing,
            sim_core::therapy::dea::DeaState::ShockAdvised => Self::ShockAdvised,
            sim_core::therapy::dea::DeaState::NoShockAdvised => Self::NoShockAdvised,
            sim_core::therapy::dea::DeaState::Charging => Self::Charging,
            sim_core::therapy::dea::DeaState::Armed => Self::Armed,
            sim_core::therapy::dea::DeaState::Delivered => Self::Delivered,
            sim_core::therapy::dea::DeaState::Cancelled => Self::Cancelled,
        }
    }
}

/// Manual defibrillation state view for the frontend.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(rename_all = "camelCase")]
pub struct ManualStateView {
    /// Selected energy in joules.
    pub energy_j: u16,
    /// Charge state.
    pub charge_state: ManualChargeState,
    /// Whether synchronized cardioversion is enabled.
    pub sync: bool,
    /// Patient impedance in ohms.
    pub impedance_ohm: u16,
    /// A synchronized shock is pending delivery on the next R-wave.
    #[serde(default, skip_serializing_if = "is_false")]
    #[ts(type = "boolean | undefined")]
    pub pending_synced_shock: bool,
}

/// Manual charge state for protocol.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(rename_all = "camelCase")]
pub enum ManualChargeState {
    Idle,
    Charging,
    Charged,
    Armed,
}

impl From<sim_core::therapy::manual::ManualChargeState> for ManualChargeState {
    fn from(core: sim_core::therapy::manual::ManualChargeState) -> Self {
        match core {
            sim_core::therapy::manual::ManualChargeState::Idle => Self::Idle,
            sim_core::therapy::manual::ManualChargeState::Charging => Self::Charging,
            sim_core::therapy::manual::ManualChargeState::Charged => Self::Charged,
            sim_core::therapy::manual::ManualChargeState::Armed => Self::Armed,
        }
    }
}

/// Pacer state view for the frontend.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(rename_all = "camelCase")]
pub struct PacerStateView {
    /// Current pacer mode.
    pub mode: PacerMode,
    /// Programmed rate in ppm.
    pub rate_ppm: u16,
    /// Programmed output in mA.
    pub output_ma: u16,
    /// Whether pacer is enabled.
    pub enabled: bool,
    /// Whether capture is achieved (output > threshold).
    pub capture: bool,
    /// Whether ECG electrodes warning is active.
    pub ecg_electrodes_warning: bool,
}

/// Alarm limits as a single source of truth.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(rename_all = "camelCase")]
pub struct AlarmLimits {
    /// Heart rate limits (high, low).
    pub hr: (u16, u16),
    /// SpO2 limits (high, low).
    pub spo2: (u16, u16),
    /// Respiration rate limits (high, low).
    pub resp: (u16, u16),
}

impl AlarmLimits {
    /// Returns `true` when every channel has `high >= low`.
    #[must_use]
    pub fn is_valid(self) -> bool {
        self.hr.0 >= self.hr.1 && self.spo2.0 >= self.spo2.1 && self.resp.0 >= self.resp.1
    }
}

impl Default for AlarmLimits {
    fn default() -> Self {
        Self {
            hr: (120, 50),
            spo2: (100, 90),
            resp: (30, 8),
        }
    }
}

impl From<sim_core::AlarmLimits> for AlarmLimits {
    fn from(core: sim_core::AlarmLimits) -> Self {
        Self {
            hr: core.hr,
            spo2: core.spo2,
            resp: core.resp,
        }
    }
}

impl From<AlarmLimits> for sim_core::AlarmLimits {
    fn from(wire: AlarmLimits) -> Self {
        Self {
            hr: wire.hr,
            spo2: wire.spo2,
            resp: wire.resp,
        }
    }
}

/// Individual alarm for a vital sign.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(rename_all = "camelCase")]
pub enum Alarm {
    /// Heart rate alarm.
    Hr { high: bool, value: u16 },
    /// SpO2 alarm.
    Spo2 { high: bool, value: u16 },
    /// Respiration rate alarm.
    Resp { high: bool, value: u16 },
}

/// Standard D30 energy ladder in joules.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
pub struct EnergyLadder {
    /// Energy values in joules.
    pub values: [u16; 23],
}

impl EnergyLadder {
    /// Returns the standard D30 energy ladder.
    #[must_use]
    pub const fn standard() -> Self {
        // Single source of truth: sim-core's ENERGY_LADDER (const-indexed so
        // any divergence is a compile error, not a silent mismatch).
        Self {
            values: [
                sim_core::ENERGY_LADDER[0],
                sim_core::ENERGY_LADDER[1],
                sim_core::ENERGY_LADDER[2],
                sim_core::ENERGY_LADDER[3],
                sim_core::ENERGY_LADDER[4],
                sim_core::ENERGY_LADDER[5],
                sim_core::ENERGY_LADDER[6],
                sim_core::ENERGY_LADDER[7],
                sim_core::ENERGY_LADDER[8],
                sim_core::ENERGY_LADDER[9],
                sim_core::ENERGY_LADDER[10],
                sim_core::ENERGY_LADDER[11],
                sim_core::ENERGY_LADDER[12],
                sim_core::ENERGY_LADDER[13],
                sim_core::ENERGY_LADDER[14],
                sim_core::ENERGY_LADDER[15],
                sim_core::ENERGY_LADDER[16],
                sim_core::ENERGY_LADDER[17],
                sim_core::ENERGY_LADDER[18],
                sim_core::ENERGY_LADDER[19],
                sim_core::ENERGY_LADDER[20],
                sim_core::ENERGY_LADDER[21],
                sim_core::ENERGY_LADDER[22],
            ],
        }
    }
}

impl Default for EnergyLadder {
    fn default() -> Self {
        Self::standard()
    }
}

/// Connected client role on the wire (`monitor` / `instructor`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(rename_all = "camelCase")]
pub enum Role {
    /// Training monitor client (cannot change rhythm/accessory).
    Monitor,
    /// Instructor client (may change rhythm and accessory).
    Instructor,
}

/// Command sent from a client to its room (HTTP POST body).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ClientCommand {
    /// Set manual defibrillation energy.
    SetEnergy {
        /// Requested energy in joules (validated by the room actor).
        joules: u16,
    },
    /// Set the current rhythm (instructor only).
    SetRhythm {
        /// New rhythm.
        rhythm: Rhythm,
    },
    /// Set the therapy/accessory source (instructor only).
    SetAccessory {
        /// New accessory source.
        accessory: Accessory,
    },
    /// Set the patient category/profile (instructor only).
    SetPatientProfile {
        /// New patient profile.
        profile: PatientProfile,
    },
    /// Start charging to the selected energy.
    ///
    /// Routing: in `Manual` mode only from `Idle`; in `Dea` mode only from
    /// `ShockAdvised`; in `None` mode the legacy charge cycle is conserved
    /// (only from `Idle`). Invalid transitions are rejected with an `Error`.
    Charge,
    /// Deliver a shock according to the engine rules.
    ///
    /// Routing: in `Manual`/`Dea` modes only from `Armed` (a synced Manual
    /// shock stays pending until the next R-wave); in `None` mode the legacy
    /// charge cycle is conserved (only from legacy `Charged`).
    Shock {
        /// Active therapy source.
        source: Accessory,
        /// Front-panel shock button pressed.
        front_button: bool,
        /// Left (apex) paddle button pressed.
        left_paddle: bool,
        /// Right (sternum) paddle button pressed.
        right_paddle: bool,
    },
    /// Persist a rescue log event (drug, intubation, ...).
    LogEvent {
        /// Event kind, e.g. `Adrenaline`.
        kind: String,
        /// Optional JSON payload.
        #[serde(default, skip_serializing_if = "Option::is_none")]
        #[ts(type = "unknown | null")]
        payload: Option<serde_json::Value>,
    },
    /// Set the active therapy mode.
    SetTherapyMode {
        /// Therapy mode to activate.
        mode: TherapyMode,
    },
    /// Start DEA analysis (DEA mode only, instructor only).
    DeaStartAnalysis,
    /// Cancel the DEA sequence (instructor only).
    DeaCancel,
    /// Set manual energy (validated against energy ladder).
    SetManualEnergy {
        /// Requested energy in joules.
        joules: u16,
    },
    /// Set manual synchronized cardioversion mode.
    SetManualSync {
        /// Whether sync mode is enabled.
        sync: bool,
    },
    /// Set pacer mode (Fixed/Demand).
    SetPacerMode {
        /// Pacer mode.
        mode: PacerMode,
    },
    /// Set pacer rate in ppm.
    SetPacerRate {
        /// Pacing rate in ppm (40-170).
        rate_ppm: u16,
    },
    /// Set pacer output in mA.
    SetPacerOutput {
        /// Pacing output in mA (0-200).
        output_ma: u16,
    },
    /// Enable or disable pacer.
    SetPacerEnabled {
        /// Whether pacer is enabled.
        enabled: bool,
    },
    /// Set manual defibrillation impedance (instructor only).
    ///
    /// Valid range 0..=300 Ω; `0` = open circuit / bad contact.
    SetImpedance {
        /// Patient impedance in ohms.
        ohm: u16,
    },
    /// Freeze or unfreeze the monitor traces (UI state).
    SetFrozen {
        /// Whether traces are frozen.
        frozen: bool,
    },
    /// Set alarm limits for all vital-sign channels.
    SetAlarmLimits {
        /// New alarm limits (each channel requires high >= low).
        limits: AlarmLimits,
    },
}

/// Snapshot of the room state broadcast to every subscriber.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(rename_all = "camelCase")]
pub struct RoomState {
    /// Current rhythm.
    pub rhythm: Rhythm,
    /// Current therapy/accessory source.
    pub accessory: Accessory,
    /// Active patient category/profile.
    pub patient_profile: PatientProfile,
    /// Currently selected manual energy.
    pub energy: Energy,
    /// Charge state machine.
    pub charge_state: ChargeState,
    /// Elapsed simulation ticks (100 Hz).
    pub time_ticks: u64,
    /// Nominal heart rate in ppm for the current rhythm.
    pub hr_ppm: u16,
    /// Active therapy mode.
    pub therapy_mode: TherapyMode,
    /// DEA state (only valid in DEA mode).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub dea_state: Option<DeaStateView>,
    /// Manual state (only valid in Manual mode).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub manual_state: Option<ManualStateView>,
    /// Pacer state (only valid in Pacer mode).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub pacer_state: Option<PacerStateView>,
    /// Alarm limits (single source of truth).
    pub alarm_limits: AlarmLimits,
    /// Whether monitor traces are frozen.
    pub frozen: bool,
    /// Peripheral oxygen saturation in percent (0 = not measurable).
    pub spo2_percent: u16,
    /// Respiratory rate in breaths per minute.
    pub resp_rpm: u16,
}

/// A log entry persisted in the store and broadcast to the room.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(rename_all = "camelCase")]
pub struct LogEntry {
    /// Store row id.
    pub id: i64,
    /// Event kind.
    pub kind: String,
    /// ISO-8601 UTC timestamp.
    pub at: String,
    /// Optional JSON payload.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    #[ts(type = "unknown | null")]
    pub payload: Option<serde_json::Value>,
}

/// Event sent from the server to clients through SSE.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum ServerEvent {
    /// Full room state snapshot.
    State {
        /// Current room state.
        state: RoomState,
    },
    /// Waveform samples for one tick (ECG, Pleth, Resp).
    WaveChunk {
        /// ECG samples.
        ecg: Vec<f64>,
        /// Plethysmography (SpO2) samples.
        pleth: Vec<f64>,
        /// Respiration samples.
        resp: Vec<f64>,
        /// Tick at which the chunk starts.
        start_tick: u64,
        /// Sample rate in Hz.
        sample_rate_hz: u16,
        /// R-wave marks for synchronized cardioversion (Manual mode with sync).
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        #[ts(type = "boolean[] | undefined")]
        r_wave_marks: Vec<bool>,
        /// Pacing spikes for transcutaneous pacer overlay (Pacer mode).
        #[serde(default, skip_serializing_if = "Vec::is_empty")]
        #[ts(type = "number[] | undefined")]
        pacing_spikes: Vec<f64>,
    },
    /// A log event was persisted.
    LogAppended {
        /// Persisted entry.
        entry: LogEntry,
    },
    /// A command was rejected (state unchanged).
    Error {
        /// Human readable error message.
        message: String,
    },
    /// Alarm limits broadcast (single source of truth).
    AlarmLimits {
        /// Current alarm limits.
        limits: AlarmLimits,
    },
    /// Active alarms for the current vitals.
    Alarms {
        /// Active alarms.
        alarms: Vec<Alarm>,
    },
}

impl ServerEvent {
    /// SSE `event:` name for this message.
    #[must_use]
    pub const fn event_name(&self) -> &'static str {
        match self {
            Self::State { .. } => "state",
            Self::WaveChunk { .. } => "wave",
            Self::LogAppended { .. } => "log",
            Self::Error { .. } => "error",
            Self::AlarmLimits { .. } => "alarmLimits",
            Self::Alarms { .. } => "alarms",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{
        Accessory, Alarm, AlarmLimits, ChargeState, ClientCommand, DeaState, DeaStateView, Energy,
        EnergyLadder, LogEntry, ManualChargeState, ManualStateView, PacerMode, PacerSettings,
        PacerStateView, PatientProfile, Rhythm, Role, RoomState, ServerEvent, SyncMode,
        TherapyMode,
    };
    use ts_rs::{Config, TS};

    #[test]
    fn patient_profile_labels_are_spanish() {
        assert_eq!(PatientProfile::Adult.label(), "Adulto");
        assert_eq!(PatientProfile::Pediatric.label(), "Pediátrico");
        assert_eq!(PatientProfile::Neonate.label(), "Neon.");
    }

    #[test]
    fn patient_profile_roundtrips_with_sim_core() {
        for core in [
            sim_core::PatientProfile::Adult,
            sim_core::PatientProfile::Pediatric,
            sim_core::PatientProfile::Neonate,
        ] {
            let wire = PatientProfile::from(core);
            assert_eq!(sim_core::PatientProfile::from(wire), core);
        }
    }

    #[test]
    fn patient_profile_has_three_variants() {
        // This test ensures all three variants exist and are distinct
        let profiles = [
            PatientProfile::Adult,
            PatientProfile::Pediatric,
            PatientProfile::Neonate,
        ];
        assert_eq!(profiles.len(), 3);
        assert_ne!(profiles[0], profiles[1]);
        assert_ne!(profiles[1], profiles[2]);
        assert_ne!(profiles[0], profiles[2]);
    }

    #[test]
    fn rhythm_roundtrips_with_sim_core() {
        for core in [
            sim_core::Rhythm::Sinusal,
            sim_core::Rhythm::Fv,
            sim_core::Rhythm::Tv,
            sim_core::Rhythm::Asistolia,
            sim_core::Rhythm::Pea,
        ] {
            let wire = Rhythm::from(core);
            assert_eq!(sim_core::Rhythm::from(wire), core);
        }
        assert_eq!(Rhythm::from(sim_core::Rhythm::Fv), Rhythm::Fv);
    }

    #[test]
    fn accessory_roundtrips_with_sim_core() {
        for core in [
            sim_core::Accessory::Elect,
            sim_core::Accessory::Parche,
            sim_core::Accessory::Palas,
        ] {
            let wire = Accessory::from(core);
            assert_eq!(sim_core::Accessory::from(wire), core);
        }
    }

    #[test]
    fn charge_state_roundtrips_with_sim_core() {
        for core in [
            sim_core::ChargeState::Idle,
            sim_core::ChargeState::Charging,
            sim_core::ChargeState::Charged,
        ] {
            let wire = ChargeState::from(core);
            assert_eq!(sim_core::ChargeState::from(wire), core);
        }
    }

    #[test]
    fn pacer_mode_roundtrips_with_sim_core() {
        for core in [sim_core::PacerMode::Fijo, sim_core::PacerMode::Demanda] {
            let wire = PacerMode::from(core);
            assert_eq!(sim_core::PacerMode::from(wire), core);
        }
    }

    #[test]
    fn pacer_settings_default_and_roundtrip() {
        let wire = PacerSettings::default();
        assert_eq!(wire.rate_ppm, 70);
        assert_eq!(wire.output_ma, 30);
        let core = sim_core::PacerSettings::from(wire);
        assert_eq!(core, sim_core::PacerSettings::default());
        assert_eq!(PacerSettings::from(core), wire);
    }

    #[test]
    fn energy_validates_range_and_converts() {
        assert_eq!(Energy::new(200).expect("valid energy").joules, 200);
        assert!(Energy::new(0).is_err());
        assert!(Energy::new(361).is_err());
        assert_eq!(u16::from(Energy { joules: 150 }), 150);
        assert_eq!(Energy::try_from(360u16).expect("max").joules, 360);
    }

    #[test]
    fn sync_mode_reports_active_state() {
        assert!(SyncMode::Sync.is_sync());
        assert!(!SyncMode::Off.is_sync());
    }

    #[test]
    fn new_types_serialize_roundtrip() {
        let acc_json = serde_json::to_string(&Accessory::Palas).expect("serialize accessory");
        let acc_back: Accessory = serde_json::from_str(&acc_json).expect("deserialize accessory");
        assert_eq!(acc_back, Accessory::Palas);

        let energy = Energy { joules: 200 };
        let energy_json = serde_json::to_string(&energy).expect("serialize energy");
        let energy_back: Energy = serde_json::from_str(&energy_json).expect("deserialize energy");
        assert_eq!(energy_back, energy);

        let pacer = PacerSettings::default();
        let pacer_json = serde_json::to_string(&pacer).expect("serialize pacer");
        let pacer_back: PacerSettings =
            serde_json::from_str(&pacer_json).expect("deserialize pacer");
        assert_eq!(pacer_back, pacer);

        let sync_json = serde_json::to_string(&SyncMode::Sync).expect("serialize sync");
        let sync_back: SyncMode = serde_json::from_str(&sync_json).expect("deserialize sync");
        assert_eq!(sync_back, SyncMode::Sync);
    }

    #[test]
    fn client_command_roundtrips_all_variants() {
        let cmds = vec![
            ClientCommand::SetEnergy { joules: 150 },
            ClientCommand::SetRhythm { rhythm: Rhythm::Fv },
            ClientCommand::SetAccessory {
                accessory: Accessory::Palas,
            },
            ClientCommand::Charge,
            ClientCommand::Shock {
                source: Accessory::Palas,
                front_button: false,
                left_paddle: true,
                right_paddle: true,
            },
            ClientCommand::LogEvent {
                kind: "Adrenaline".to_string(),
                payload: Some(serde_json::json!({"dose": "1mg"})),
            },
            ClientCommand::LogEvent {
                kind: "PowerOn".to_string(),
                payload: None,
            },
        ];
        for cmd in cmds {
            let json = serde_json::to_string(&cmd).expect("serialize command");
            let back: ClientCommand = serde_json::from_str(&json).expect("deserialize command");
            assert_eq!(back, cmd, "roundtrip for {json}");
        }
    }

    #[test]
    fn client_command_uses_camel_case_tag() {
        let json =
            serde_json::to_string(&ClientCommand::SetEnergy { joules: 200 }).expect("serialize");
        assert!(json.contains("\"type\":\"setEnergy\""), "{json}");
        assert!(json.contains("\"joules\":200"), "{json}");
        let shock = serde_json::to_string(&ClientCommand::Shock {
            source: Accessory::Elect,
            front_button: true,
            left_paddle: false,
            right_paddle: false,
        })
        .expect("serialize shock");
        assert!(shock.contains("\"type\":\"shock\""), "{shock}");
        assert!(shock.contains("\"frontButton\":true"), "{shock}");

        let frozen = serde_json::to_string(&ClientCommand::SetFrozen { frozen: false })
            .expect("serialize setFrozen");
        assert_eq!(frozen, r#"{"type":"setFrozen","frozen":false}"#);

        let limits = serde_json::to_string(&ClientCommand::SetAlarmLimits {
            limits: AlarmLimits::default(),
        })
        .expect("serialize setAlarmLimits");
        assert!(limits.contains(r#""type":"setAlarmLimits""#), "{limits}");
        assert!(limits.contains("\"limits\":"), "{limits}");
    }

    #[test]
    fn alarm_limits_validation_requires_high_gte_low_per_channel() {
        assert!(AlarmLimits::default().is_valid());
        assert!(AlarmLimits {
            hr: (120, 120),
            spo2: (90, 90),
            resp: (8, 8)
        }
        .is_valid());
        assert!(!AlarmLimits {
            hr: (49, 50),
            spo2: (100, 90),
            resp: (30, 8)
        }
        .is_valid());
        assert!(!AlarmLimits {
            hr: (120, 50),
            spo2: (89, 90),
            resp: (30, 8)
        }
        .is_valid());
        assert!(!AlarmLimits {
            hr: (120, 50),
            spo2: (100, 90),
            resp: (7, 8)
        }
        .is_valid());
    }

    #[test]
    fn server_event_roundtrips_and_names() {
        let state = ServerEvent::State {
            state: RoomState {
                rhythm: Rhythm::Sinusal,
                accessory: Accessory::Parche,
                patient_profile: PatientProfile::Adult,
                energy: Energy { joules: 200 },
                charge_state: ChargeState::Idle,
                time_ticks: 42,
                hr_ppm: 75,
                therapy_mode: TherapyMode::None,
                dea_state: None,
                manual_state: None,
                pacer_state: None,
                alarm_limits: AlarmLimits::default(),
                frozen: false,
                spo2_percent: 97,
                resp_rpm: 14,
            },
        };
        let wave = ServerEvent::WaveChunk {
            ecg: vec![0.1, -0.2, 0.3],
            pleth: vec![0.5, 0.6, 0.7],
            resp: vec![0.01, 0.02, 0.03],
            start_tick: 40,
            sample_rate_hz: 100,
            r_wave_marks: vec![],
            pacing_spikes: vec![],
        };
        let log = ServerEvent::LogAppended {
            entry: LogEntry {
                id: 7,
                kind: "Adrenaline".to_string(),
                at: "2026-12-12T10:00:00+00:00".to_string(),
                payload: Some(serde_json::json!({"dose": "1mg"})),
            },
        };
        let err = ServerEvent::Error {
            message: "boom".to_string(),
        };
        for (ev, name) in [
            (&state, "state"),
            (&wave, "wave"),
            (&log, "log"),
            (&err, "error"),
        ] {
            assert_eq!(ev.event_name(), name);
            let json = serde_json::to_string(ev).expect("serialize event");
            let back: ServerEvent = serde_json::from_str(&json).expect("deserialize event");
            assert_eq!(&back, ev, "roundtrip for {json}");
        }
        let wave_json = serde_json::to_string(&wave).expect("serialize wave");
        assert!(wave_json.contains("\"type\":\"waveChunk\""), "{wave_json}");
    }

    #[test]
    fn role_serializes_camel_case() {
        assert_eq!(
            serde_json::to_string(&Role::Monitor).expect("ser"),
            "\"monitor\""
        );
        assert_eq!(
            serde_json::to_string(&Role::Instructor).expect("ser"),
            "\"instructor\""
        );
        let back: Role = serde_json::from_str("\"monitor\"").expect("de");
        assert_eq!(back, Role::Monitor);
    }

    #[test]
    fn therapy_mode_roundtrips_with_sim_core() {
        for core in [
            sim_core::TherapyMode::None,
            sim_core::TherapyMode::Dea,
            sim_core::TherapyMode::Manual,
            sim_core::TherapyMode::Pacer,
        ] {
            let wire = TherapyMode::from(core);
            assert_eq!(sim_core::TherapyMode::from(wire), core);
        }
    }

    #[test]
    fn dea_state_roundtrips_with_sim_core() {
        for core in [
            sim_core::therapy::dea::DeaState::Idle,
            sim_core::therapy::dea::DeaState::PadsConnect,
            sim_core::therapy::dea::DeaState::Analyzing,
            sim_core::therapy::dea::DeaState::ShockAdvised,
            sim_core::therapy::dea::DeaState::NoShockAdvised,
            sim_core::therapy::dea::DeaState::Charging,
            sim_core::therapy::dea::DeaState::Armed,
            sim_core::therapy::dea::DeaState::Delivered,
            sim_core::therapy::dea::DeaState::Cancelled,
        ] {
            let wire = DeaState::from(core);
            assert_eq!(wire as u8, core as u8);
        }
    }

    #[test]
    fn manual_charge_state_roundtrips_with_sim_core() {
        for core in [
            sim_core::therapy::manual::ManualChargeState::Idle,
            sim_core::therapy::manual::ManualChargeState::Charging,
            sim_core::therapy::manual::ManualChargeState::Charged,
            sim_core::therapy::manual::ManualChargeState::Armed,
        ] {
            let wire = ManualChargeState::from(core);
            assert_eq!(wire as u8, core as u8);
        }
    }

    #[test]
    fn alarm_limits_defaults_match_constants() {
        let limits = AlarmLimits::default();
        assert_eq!(limits.hr, (120, 50));
        assert_eq!(limits.spo2, (100, 90));
        assert_eq!(limits.resp, (30, 8));
    }

    #[test]
    fn alarm_limits_roundtrips_with_sim_core() {
        let core = sim_core::AlarmLimits::default();
        let wire = AlarmLimits::from(core);
        assert_eq!(wire.hr, (120, 50));
        assert_eq!(wire.spo2, (100, 90));
        assert_eq!(wire.resp, (30, 8));
    }

    #[test]
    fn energy_ladder_standard_values() {
        let ladder = EnergyLadder::standard();
        assert_eq!(ladder.values.len(), 23);
        assert_eq!(ladder.values[0], 1);
        assert_eq!(ladder.values[22], 360);
    }

    #[test]
    fn energy_ladder_matches_sim_core_single_source() {
        let ladder = EnergyLadder::standard();
        assert_eq!(
            ladder.values.as_slice(),
            sim_core::ENERGY_LADDER,
            "protocol ladder must derive from the sim-core ENERGY_LADDER"
        );
    }

    #[test]
    fn client_command_roundtrips_new_variants() {
        let cmds = vec![
            ClientCommand::SetTherapyMode {
                mode: TherapyMode::Dea,
            },
            ClientCommand::DeaStartAnalysis,
            ClientCommand::DeaCancel,
            ClientCommand::SetManualEnergy { joules: 200 },
            ClientCommand::SetManualSync { sync: true },
            ClientCommand::SetPacerMode {
                mode: PacerMode::Demanda,
            },
            ClientCommand::SetPacerRate { rate_ppm: 70 },
            ClientCommand::SetPacerOutput { output_ma: 50 },
            ClientCommand::SetPacerEnabled { enabled: true },
            ClientCommand::SetImpedance { ohm: 250 },
            ClientCommand::SetPatientProfile {
                profile: PatientProfile::Pediatric,
            },
        ];
        for cmd in cmds {
            let json = serde_json::to_string(&cmd).expect("serialize command");
            let back: ClientCommand = serde_json::from_str(&json).expect("deserialize command");
            assert_eq!(back, cmd, "roundtrip for {json}");
        }
    }

    #[test]
    fn set_patient_profile_serializes_as_expected_tag() {
        let cmd = ClientCommand::SetPatientProfile {
            profile: PatientProfile::Neonate,
        };
        let json = serde_json::to_string(&cmd).expect("serialize SetPatientProfile");
        assert_eq!(json, r#"{"type":"setPatientProfile","profile":"Neonate"}"#);
        let back: ClientCommand =
            serde_json::from_str(&json).expect("deserialize SetPatientProfile");
        assert_eq!(back, cmd);
    }

    #[test]
    fn set_impedance_serializes_as_set_impedance_tag() {
        let cmd = ClientCommand::SetImpedance { ohm: 250 };
        let json = serde_json::to_string(&cmd).expect("serialize SetImpedance");
        assert_eq!(json, r#"{"type":"setImpedance","ohm":250}"#);
        let back: ClientCommand = serde_json::from_str(&json).expect("deserialize SetImpedance");
        assert_eq!(back, cmd);
    }

    #[test]
    fn server_event_new_variants_roundtrip() {
        let alarm_limits = ServerEvent::AlarmLimits {
            limits: AlarmLimits::default(),
        };
        let alarms = ServerEvent::Alarms {
            alarms: vec![
                Alarm::Hr {
                    high: true,
                    value: 130,
                },
                Alarm::Spo2 {
                    high: false,
                    value: 85,
                },
                Alarm::Resp {
                    high: true,
                    value: 35,
                },
            ],
        };
        for ev in [alarm_limits, alarms] {
            let json = serde_json::to_string(&ev).expect("serialize event");
            let back: ServerEvent = serde_json::from_str(&json).expect("deserialize event");
            assert_eq!(back, ev, "roundtrip for {json}");
        }
    }

    #[test]
    fn server_event_event_names() {
        assert_eq!(
            ServerEvent::AlarmLimits {
                limits: AlarmLimits::default()
            }
            .event_name(),
            "alarmLimits"
        );
        assert_eq!(
            ServerEvent::Alarms {
                alarms: vec![Alarm::Hr {
                    high: true,
                    value: 130
                }]
            }
            .event_name(),
            "alarms"
        );
    }

    #[test]
    fn wave_chunk_with_r_wave_marks_and_pacing_spikes() {
        let wave = ServerEvent::WaveChunk {
            ecg: vec![0.1, -0.2, 0.3],
            pleth: vec![0.5, 0.6, 0.7],
            resp: vec![0.01, 0.02, 0.03],
            start_tick: 40,
            sample_rate_hz: 100,
            r_wave_marks: vec![false, true, false],
            pacing_spikes: vec![0.0, 1.5, 0.0],
        };
        let json = serde_json::to_string(&wave).expect("serialize wave");
        let back: ServerEvent = serde_json::from_str(&json).expect("deserialize wave");
        assert_eq!(back, wave);
        assert!(json.contains("\"rWaveMarks\""));
        assert!(json.contains("\"pacingSpikes\""));
    }

    #[test]
    fn wave_chunk_and_room_state_roundtrip_with_pleth_resp_vitals() {
        // WaveChunk con pleth y resp
        let wave = ServerEvent::WaveChunk {
            ecg: vec![0.1, -0.2, 0.3],
            pleth: vec![0.5, 0.6, 0.7],
            resp: vec![0.01, 0.02, 0.03],
            start_tick: 40,
            sample_rate_hz: 100,
            r_wave_marks: vec![],
            pacing_spikes: vec![],
        };
        let wave_json = serde_json::to_string(&wave).expect("serialize wave");
        let wave_back: ServerEvent = serde_json::from_str(&wave_json).expect("deserialize wave");
        assert_eq!(wave_back, wave);
        assert!(wave_json.contains("\"pleth\":"));
        assert!(wave_json.contains("\"resp\":"));

        // RoomState con spo2_percent y resp_rpm
        let state = ServerEvent::State {
            state: RoomState {
                rhythm: Rhythm::Sinusal,
                accessory: Accessory::Parche,
                patient_profile: PatientProfile::Adult,
                energy: Energy { joules: 200 },
                charge_state: ChargeState::Idle,
                time_ticks: 42,
                hr_ppm: 75,
                spo2_percent: 97,
                resp_rpm: 14,
                therapy_mode: TherapyMode::None,
                dea_state: None,
                manual_state: None,
                pacer_state: None,
                alarm_limits: AlarmLimits::default(),
                frozen: false,
            },
        };
        let state_json = serde_json::to_string(&state).expect("serialize state");
        let state_back: ServerEvent = serde_json::from_str(&state_json).expect("deserialize state");
        assert_eq!(state_back, state);
        assert!(state_json.contains("\"spo2Percent\":"));
        assert!(state_json.contains("\"respRpm\":"));

        // TS export still works
        let cfg = Config::from_env();
        ServerEvent::export(&cfg).expect("export ServerEvent TS bindings");
        RoomState::export(&cfg).expect("export RoomState TS bindings");
    }

    #[test]
    fn ts_export_writes_bindings() {
        let cfg = Config::from_env();
        PatientProfile::export(&cfg).expect("export PatientProfile TS bindings");
        Rhythm::export(&cfg).expect("export Rhythm TS bindings");
        Accessory::export(&cfg).expect("export Accessory TS bindings");
        Energy::export(&cfg).expect("export Energy TS bindings");
        ChargeState::export(&cfg).expect("export ChargeState TS bindings");
        PacerMode::export(&cfg).expect("export PacerMode TS bindings");
        PacerSettings::export(&cfg).expect("export PacerSettings TS bindings");
        SyncMode::export(&cfg).expect("export SyncMode TS bindings");
        Role::export(&cfg).expect("export Role TS bindings");
        ClientCommand::export(&cfg).expect("export ClientCommand TS bindings");
        ServerEvent::export(&cfg).expect("export ServerEvent TS bindings");
        RoomState::export(&cfg).expect("export RoomState TS bindings");
        LogEntry::export(&cfg).expect("export LogEntry TS bindings");
        // New Phase 7 types
        TherapyMode::export(&cfg).expect("export TherapyMode TS bindings");
        DeaState::export(&cfg).expect("export DeaState TS bindings");
        DeaStateView::export(&cfg).expect("export DeaStateView TS bindings");
        ManualChargeState::export(&cfg).expect("export ManualChargeState TS bindings");
        ManualStateView::export(&cfg).expect("export ManualStateView TS bindings");
        PacerStateView::export(&cfg).expect("export PacerStateView TS bindings");
        AlarmLimits::export(&cfg).expect("export AlarmLimits TS bindings");
        Alarm::export(&cfg).expect("export Alarm TS bindings");
        EnergyLadder::export(&cfg).expect("export EnergyLadder TS bindings");
    }
}
