//! Transcutaneous pacer (Fixed/Demand) for the BeneHeart D30 simulator.

use super::super::{Accessory, PacerMode as CorePacerMode, Rhythm};

/// Simulated capture threshold in mA (fixed for Phase 7).
pub const PACER_CAPTURE_THRESHOLD_MA: u16 = 40;
/// Re-exported manual pacer bounds (single source of truth in the crate root).
pub use super::super::{
    MAX_PACER_OUTPUT_MA, MAX_PACER_RATE_PPM, MIN_PACER_OUTPUT_MA, MIN_PACER_RATE_PPM,
    PACER_OUTPUT_STEP_MA,
};

/// Pacer mode (re-exported for therapy module).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PacerMode {
    /// Fixed pacing at the programmed rate.
    Fijo,
    /// Demand pacing: only when patient rate is below programmed rate.
    Demanda,
}

impl From<CorePacerMode> for PacerMode {
    fn from(mode: CorePacerMode) -> Self {
        match mode {
            CorePacerMode::Fijo => PacerMode::Fijo,
            CorePacerMode::Demanda => PacerMode::Demanda,
        }
    }
}

impl From<PacerMode> for CorePacerMode {
    fn from(mode: PacerMode) -> Self {
        match mode {
            PacerMode::Fijo => CorePacerMode::Fijo,
            PacerMode::Demanda => CorePacerMode::Demanda,
        }
    }
}

/// Pacer state visible to protocol/server.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PacerState {
    /// Current pacing mode.
    pub mode: PacerMode,
    /// Programmed rate in ppm (30-210).
    pub rate_ppm: u16,
    /// Programmed output in mA (0-200).
    pub output_ma: u16,
    /// Whether pacing is currently capturing (output > threshold).
    pub capture: bool,
    /// ECG electrodes warning active (accessory != Elect).
    pub ecg_electrodes_warning: bool,
    /// Whether pacer is enabled.
    pub enabled: bool,
}

impl Default for PacerState {
    fn default() -> Self {
        Self {
            mode: PacerMode::Demanda,
            rate_ppm: 70,
            output_ma: 30,
            capture: false,
            ecg_electrodes_warning: false,
            enabled: false,
        }
    }
}

/// Pacer engine managing pacing logic and spike generation.
#[derive(Debug, Clone)]
pub struct PacerEngine {
    state: PacerState,
    enabled: bool,
    current_accessory: Accessory,
    /// Ticks until next pacing spike (for fixed rate timing).
    next_pace_tick: u64,
    /// Ticks per pacing interval at current rate.
    pace_interval_ticks: u64,
}

impl Default for PacerEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl PacerEngine {
    /// Creates a new pacer engine with defaults.
    #[must_use]
    pub fn new() -> Self {
        Self {
            state: PacerState::default(),
            enabled: false,
            current_accessory: Accessory::Elect,
            next_pace_tick: 0,
            pace_interval_ticks: Self::rate_to_ticks(70),
        }
    }

    /// Current pacer state.
    #[must_use]
    pub fn state(&self) -> PacerState {
        self.state
    }

    /// Whether pacer is enabled.
    #[must_use]
    pub fn is_enabled(&self) -> bool {
        self.enabled
    }

    /// Enables or disables pacing.
    pub fn set_enabled(&mut self, enabled: bool) {
        self.enabled = enabled;
        self.state.enabled = enabled;
        if enabled {
            self.next_pace_tick = self.pace_interval_ticks;
        }
        // Update ECG electrodes warning based on current accessory
        self.state.ecg_electrodes_warning =
            self.enabled && self.current_accessory != Accessory::Elect;
    }

    /// Sets pacing mode.
    pub fn set_mode(&mut self, mode: PacerMode) {
        self.state.mode = mode;
    }

    /// Sets pacing rate (30-210 ppm).
    pub fn set_rate(&mut self, rate_ppm: u16) -> Result<(), RateOutOfRange> {
        if !(MIN_PACER_RATE_PPM..=MAX_PACER_RATE_PPM).contains(&rate_ppm) {
            return Err(RateOutOfRange { value: rate_ppm });
        }
        self.state.rate_ppm = rate_ppm;
        self.pace_interval_ticks = Self::rate_to_ticks(rate_ppm);
        if self.enabled {
            self.next_pace_tick = self.pace_interval_ticks;
        }
        Ok(())
    }

    /// Sets pacing output (0-200 mA, step 5 mA).
    pub fn set_output(&mut self, output_ma: u16) -> Result<(), OutputOutOfRange> {
        if !(MIN_PACER_OUTPUT_MA..=MAX_PACER_OUTPUT_MA).contains(&output_ma)
            || !output_ma.is_multiple_of(PACER_OUTPUT_STEP_MA)
        {
            return Err(OutputOutOfRange { value: output_ma });
        }
        self.state.output_ma = output_ma;
        self.update_capture();
        Ok(())
    }

    /// Updates accessory and ECG electrodes warning.
    pub fn set_accessory(&mut self, accessory: Accessory) {
        self.current_accessory = accessory;
        self.state.ecg_electrodes_warning = self.enabled && accessory != Accessory::Elect;
    }

    /// Converts rate (ppm) to ticks at 100Hz.
    pub fn rate_to_ticks(rate_ppm: u16) -> u64 {
        // rate_ppm beats per minute = rate_ppm / 60 beats per second
        // At 100Hz: ticks per beat = 100 * 60 / rate_ppm = 6000 / rate_ppm
        #[allow(clippy::cast_possible_truncation)]
        (6000u64 / u64::from(rate_ppm)).max(1)
    }

    /// Updates capture status based on output vs threshold.
    fn update_capture(&mut self) {
        self.state.capture = self.state.output_ma > PACER_CAPTURE_THRESHOLD_MA;
    }

    /// Advances the pacer engine by one tick.
    /// Returns true if a pacing spike should be generated this tick.
    pub fn tick(&mut self, rhythm: Rhythm) -> bool {
        if !self.enabled {
            return false;
        }

        let should_pace = match self.state.mode {
            PacerMode::Fijo => true,
            PacerMode::Demanda => {
                // Demand mode: pace only if intrinsic rate < programmed rate
                let intrinsic_rate = self.effective_patient_rate(rhythm);
                intrinsic_rate < self.state.rate_ppm
            }
        };

        if !should_pace {
            return false;
        }

        // Check if it's time for a pacing spike
        if self.next_pace_tick == 0 {
            self.next_pace_tick = self.pace_interval_ticks;
            // Only generate spike if capturing
            self.state.capture
        } else {
            self.next_pace_tick = self.next_pace_tick.saturating_sub(1);
            false
        }
    }

    /// Effective patient rate for demand mode logic.
    fn effective_patient_rate(&self, rhythm: Rhythm) -> u16 {
        match rhythm {
            Rhythm::Sinusal => 75,
            Rhythm::Tv => 180,
            Rhythm::Pea => 60,
            Rhythm::Fv | Rhythm::Asistolia => 0,
        }
    }

    /// Generates pacing spikes for ECG buffer overlay.
    /// Returns a vector of spike amplitudes (0.0 = no spike, >0 = spike) for the given samples.
    #[must_use]
    pub fn pacing_spikes(&self, samples: usize, rhythm: Rhythm) -> Vec<f64> {
        let mut spikes = vec![0.0; samples];
        if !self.enabled || !self.state.capture {
            return spikes;
        }

        let should_pace = match self.state.mode {
            PacerMode::Fijo => true,
            PacerMode::Demanda => {
                let intrinsic_rate = self.effective_patient_rate(rhythm);
                intrinsic_rate < self.state.rate_ppm
            }
        };

        if !should_pace {
            return spikes;
        }

        // Generate pacing spikes at programmed rate
        // Spike: narrow pulse of 2ms duration at 100Hz = 2 samples
        let interval = Self::rate_to_ticks(self.state.rate_ppm) as usize;
        let spike_width = 2; // 2ms at 100Hz

        for (i, spike) in spikes.iter_mut().enumerate().take(samples) {
            let tick_in_interval = (self.next_pace_tick as usize + i) % interval;
            if tick_in_interval < spike_width {
                // Pacing spike: sharp positive deflection
                *spike = 1.5; // Amplitude for visible spike
            }
        }

        spikes
    }
}

/// Error when pacing rate is out of range (30-210).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct RateOutOfRange {
    pub value: u16,
}

/// Error when pacing output is out of range (0-200).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct OutputOutOfRange {
    pub value: u16,
}

#[cfg(test)]
mod tests {
    use super::super::super::{Accessory, Rhythm};
    use super::{OutputOutOfRange, PacerEngine, PacerMode, RateOutOfRange};

    #[test]
    fn pacer_defaults_are_demand_70ppm_30ma() {
        let eng = PacerEngine::new();
        let state = eng.state();
        assert_eq!(state.mode, PacerMode::Demanda);
        assert_eq!(state.rate_ppm, 70);
        assert_eq!(state.output_ma, 30);
        assert!(!state.capture); // 30 < 40 threshold
        assert!(!eng.is_enabled());
    }

    #[test]
    fn pacer_enable_disables() {
        let mut eng = PacerEngine::new();
        assert!(!eng.is_enabled());

        eng.set_enabled(true);
        assert!(eng.is_enabled());

        eng.set_enabled(false);
        assert!(!eng.is_enabled());
    }

    #[test]
    fn pacer_set_mode() {
        let mut eng = PacerEngine::new();
        eng.set_mode(PacerMode::Fijo);
        assert_eq!(eng.state().mode, PacerMode::Fijo);

        eng.set_mode(PacerMode::Demanda);
        assert_eq!(eng.state().mode, PacerMode::Demanda);
    }

    #[test]
    fn pacer_rate_valid_range() {
        let mut eng = PacerEngine::new();
        assert!(eng.set_rate(30).is_ok());
        assert!(eng.set_rate(70).is_ok());
        assert!(eng.set_rate(210).is_ok());
        assert_eq!(eng.state().rate_ppm, 210);
    }

    #[test]
    fn pacer_rate_out_of_range_rejected() {
        let mut eng = PacerEngine::new();
        assert_eq!(eng.set_rate(29), Err(RateOutOfRange { value: 29 }));
        assert_eq!(eng.set_rate(0), Err(RateOutOfRange { value: 0 }));
        assert_eq!(eng.set_rate(211), Err(RateOutOfRange { value: 211 }));
        assert_eq!(eng.set_rate(300), Err(RateOutOfRange { value: 300 }));
    }

    #[test]
    fn pacer_output_valid_range() {
        let mut eng = PacerEngine::new();
        assert!(eng.set_output(0).is_ok());
        assert!(eng.set_output(30).is_ok());
        assert!(eng.set_output(200).is_ok());
        assert_eq!(eng.state().output_ma, 200);
    }

    #[test]
    fn pacer_output_out_of_range_rejected() {
        let mut eng = PacerEngine::new();
        assert_eq!(eng.set_output(201), Err(OutputOutOfRange { value: 201 }));
        assert_eq!(eng.set_output(300), Err(OutputOutOfRange { value: 300 }));
    }

    #[test]
    fn pacer_output_must_follow_5ma_step() {
        let mut eng = PacerEngine::new();
        assert_eq!(eng.set_output(3), Err(OutputOutOfRange { value: 3 }));
        assert_eq!(eng.set_output(33), Err(OutputOutOfRange { value: 33 }));
        assert_eq!(eng.set_output(199), Err(OutputOutOfRange { value: 199 }));
        assert!(eng.set_output(35).is_ok());
        assert!(eng.set_output(195).is_ok());
    }

    #[test]
    fn pacer_capture_threshold() {
        let mut eng = PacerEngine::new();
        // Default 30mA < 40 threshold = no capture
        assert!(!eng.state().capture);

        eng.set_output(40).unwrap(); // At threshold = no capture (strict >)
        assert!(!eng.state().capture);

        eng.set_output(45).unwrap(); // Above threshold (next 5 mA step) = capture
        assert!(eng.state().capture);

        eng.set_output(200).unwrap();
        assert!(eng.state().capture);
    }

    #[test]
    fn pacer_demand_mode_inhibits_above_rate() {
        let mut eng = PacerEngine::new();
        eng.set_enabled(true);
        eng.set_mode(PacerMode::Demanda);
        eng.set_rate(70).unwrap();
        eng.set_output(50).unwrap(); // Above capture threshold

        // Advance to pace tick
        let interval = PacerEngine::rate_to_ticks(70);
        for _ in 0..interval {
            eng.tick(Rhythm::Sinusal);
        }

        // Sinusal 75 ppm > 70 = should NOT pace
        assert!(!eng.tick(Rhythm::Sinusal));

        // PEA 60 ppm < 70 = should pace (at next pace tick)
        for _ in 0..interval {
            eng.tick(Rhythm::Pea);
        }
        assert!(eng.tick(Rhythm::Pea));

        // Asystole 0 ppm < 70 = should pace (at next pace tick)
        for _ in 0..interval {
            eng.tick(Rhythm::Asistolia);
        }
        assert!(eng.tick(Rhythm::Asistolia));
    }

    #[test]
    fn pacer_fixed_mode_paces_at_rate() {
        let mut eng = PacerEngine::new();
        eng.set_enabled(true);
        eng.set_mode(PacerMode::Fijo);
        eng.set_rate(70).unwrap();
        eng.set_output(50).unwrap();

        // Fixed mode paces regardless of rhythm
        // First call should not pace (next_pace_tick starts at interval)
        // We need to advance to the pace tick
        let interval = PacerEngine::rate_to_ticks(70);
        for _ in 0..interval {
            eng.tick(Rhythm::Sinusal);
        }
        // Now should pace
        assert!(eng.tick(Rhythm::Sinusal));

        // Also works with other rhythms
        for _ in 0..interval {
            eng.tick(Rhythm::Fv);
        }
        assert!(eng.tick(Rhythm::Fv));
    }

    #[test]
    fn pacer_ecg_electrodes_warning() {
        let mut eng = PacerEngine::new();
        eng.set_enabled(true);

        // With Elect accessory - no warning
        eng.set_accessory(Accessory::Elect);
        assert!(!eng.state().ecg_electrodes_warning);

        // With Parche - warning
        eng.set_accessory(Accessory::Parche);
        assert!(eng.state().ecg_electrodes_warning);

        // With Palas - warning
        eng.set_accessory(Accessory::Palas);
        assert!(eng.state().ecg_electrodes_warning);

        // Disabled - no warning even with wrong accessory
        eng.set_enabled(false);
        assert!(!eng.state().ecg_electrodes_warning);
    }

    #[test]
    fn pacer_pacing_spikes_generated() {
        let mut eng = PacerEngine::new();
        eng.set_enabled(true);
        eng.set_mode(PacerMode::Fijo);
        eng.set_rate(70).unwrap();
        eng.set_output(50).unwrap();

        // Advance to just before a spike
        let interval = PacerEngine::rate_to_ticks(70);
        for _ in 0..interval - 1 {
            eng.tick(Rhythm::Sinusal);
        }

        // Generate spikes for 200 samples
        let spikes = eng.pacing_spikes(200, Rhythm::Sinusal);

        // Should have spikes at interval positions
        let mut spike_count = 0;
        for &s in &spikes {
            if s > 0.0 {
                spike_count += 1;
            }
        }
        // At 70ppm = ~85 ticks interval, 200 samples should have 2-3 spikes
        assert!(spike_count > 0, "should have pacing spikes");
        // Complete (non edge-truncated) spikes are 2 samples wide and their
        // starts are spaced exactly one pacing interval apart.
        let positions: Vec<usize> = spikes
            .iter()
            .enumerate()
            .filter(|(_, &s)| s > 0.0)
            .map(|(i, _)| i)
            .collect();
        let mut groups: Vec<Vec<usize>> = Vec::new();
        for &pos in &positions {
            match groups.last_mut() {
                Some(group) if *group.last().expect("non-empty group") + 1 == pos => {
                    group.push(pos);
                }
                _ => groups.push(vec![pos]),
            }
        }
        let complete: Vec<&Vec<usize>> = groups
            .iter()
            .filter(|g| {
                *g.first().expect("non-empty group") > 0
                    && *g.last().expect("non-empty group") + 1 < spikes.len()
            })
            .collect();
        assert!(
            complete.len() >= 2,
            "expected at least two complete spikes, groups: {groups:?}"
        );
        for group in &complete {
            assert_eq!(group.len(), 2, "each pacing spike is 2 samples wide");
        }
        for pair in complete.windows(2) {
            assert_eq!(
                pair[1][0] - pair[0][0],
                interval as usize,
                "pacing spikes must repeat every interval ticks"
            );
        }
    }

    #[test]
    fn pacer_no_spikes_when_not_capturing() {
        let mut eng = PacerEngine::new();
        eng.set_enabled(true);
        eng.set_mode(PacerMode::Fijo);
        eng.set_rate(70).unwrap();
        eng.set_output(30).unwrap(); // Below capture threshold

        let spikes = eng.pacing_spikes(200, Rhythm::Sinusal);
        assert!(
            spikes.iter().all(|&s| s == 0.0),
            "no spikes when not capturing"
        );
    }

    #[test]
    fn pacer_no_spikes_when_disabled() {
        let mut eng = PacerEngine::new();
        eng.set_enabled(false);
        eng.set_output(50).unwrap();

        let spikes = eng.pacing_spikes(200, Rhythm::Sinusal);
        assert!(spikes.iter().all(|&s| s == 0.0), "no spikes when disabled");
    }
}
