//! Pure simulation core for the BeneHeart D30 training simulator.
//!
//! This crate contains domain logic with no I/O, no async runtime, and no
//! framework dependencies so it can be tested deterministically.

/// Cardiac rhythm that the simulator can present on the monitor.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Rhythm {
    /// Normal sinus rhythm.
    Sinusal,
    /// Ventricular fibrillation (shockable).
    Fv,
    /// Ventricular tachycardia (shockable depending on pulse).
    Tv,
    /// Asystole (non-shockable).
    Asistolia,
    /// Pulseless electrical activity (non-shockable).
    Pea,
}

impl Rhythm {
    /// Returns whether the rhythm is shockable by a defibrillator.
    #[must_use]
    pub fn is_shockable(self) -> bool {
        matches!(self, Self::Fv | Self::Tv)
    }

    /// Human-readable Spanish label matching device terminology.
    #[must_use]
    pub fn label(self) -> &'static str {
        match self {
            Self::Sinusal => "Sinusal",
            Self::Fv => "FV",
            Self::Tv => "TV",
            Self::Asistolia => "Asistolia",
            Self::Pea => "AESP",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::Rhythm;

    #[test]
    fn shockable_rhythms_are_only_fv_and_tv() {
        assert!(Rhythm::Fv.is_shockable());
        assert!(Rhythm::Tv.is_shockable());
        assert!(!Rhythm::Sinusal.is_shockable());
        assert!(!Rhythm::Asistolia.is_shockable());
        assert!(!Rhythm::Pea.is_shockable());
    }

    #[test]
    fn labels_match_expected_spanish_terms() {
        assert_eq!(Rhythm::Sinusal.label(), "Sinusal");
        assert_eq!(Rhythm::Fv.label(), "FV");
        assert_eq!(Rhythm::Tv.label(), "TV");
        assert_eq!(Rhythm::Asistolia.label(), "Asistolia");
        assert_eq!(Rhythm::Pea.label(), "AESP");
    }
}
