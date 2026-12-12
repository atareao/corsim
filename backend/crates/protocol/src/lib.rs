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

#[cfg(test)]
mod tests {
    use super::{PatientProfile, Rhythm};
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
    fn ts_export_writes_bindings() {
        let cfg = Config::from_env();
        PatientProfile::export(&cfg).expect("export PatientProfile TS bindings");
        Rhythm::export(&cfg).expect("export Rhythm TS bindings");
    }
}
