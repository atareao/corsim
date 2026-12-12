//! Wire/protocol types shared between Rust backend and TypeScript frontend.
//!
//! Types here derive `serde` for JSON transport and `ts_rs::TS` for
//! TypeScript binding generation. Exported bindings are written to
//! `frontend/src/generated/` relative to the repository root.

use serde::{Deserialize, Serialize};
use ts_rs::TS;

/// Patient profile as shown in the monitor top status bar.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, export_to = "../../../frontend/src/generated/")]
pub enum PatientProfile {
    /// Adult patient (default defibrillation energies).
    Adult,
    /// Pediatric patient (attenuated energies).
    Pediatric,
}

impl PatientProfile {
    /// Short Spanish label for UI display.
    #[must_use]
    pub const fn label(self) -> &'static str {
        match self {
            Self::Adult => "Adulto",
            Self::Pediatric => "Pediátrico",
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

#[cfg(test)]
mod tests {
    use super::{
        Accessory, ChargeState, Energy, PacerMode, PacerSettings, PatientProfile, Rhythm, SyncMode,
    };
    use ts_rs::{Config, TS};

    #[test]
    fn patient_profile_labels_are_spanish() {
        assert_eq!(PatientProfile::Adult.label(), "Adulto");
        assert_eq!(PatientProfile::Pediatric.label(), "Pediátrico");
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
    }
}
