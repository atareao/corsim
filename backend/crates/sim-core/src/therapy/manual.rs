//! Manual defibrillation with sync cardioversion for the BeneHeart D30 simulator.

use super::super::{
    is_r_wave_tick, Accessory, ChargeState, Rhythm, ShockError, ShockOutcome, ShockRequest,
};

/// Standard D30 energy ladder in joules (manual §22.7.2.2).
pub const ENERGY_LADDER: &[u16] = &[
    10, 15, 20, 25, 30, 50, 70, 100, 120, 150, 170, 200, 300, 360,
];

/// Manual defibrillation charge state (extends base ChargeState with Armed).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ManualChargeState {
    /// No charge in progress.
    Idle,
    /// Charging to the selected energy.
    Charging,
    /// Charged and ready to shock.
    Charged,
    /// Armed - shock button flashes, ready for immediate delivery.
    Armed,
}

impl From<ManualChargeState> for ChargeState {
    fn from(state: ManualChargeState) -> Self {
        match state {
            ManualChargeState::Idle => ChargeState::Idle,
            ManualChargeState::Charging => ChargeState::Charging,
            ManualChargeState::Charged | ManualChargeState::Armed => ChargeState::Charged,
        }
    }
}

/// Manual defibrillation state.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ManualState {
    /// Selected energy in joules (from ENERGY_LADDER).
    pub energy_j: u16,
    /// Current charge state.
    pub charge_state: ManualChargeState,
    /// Simulated impedance in ohms (default 51).
    pub impedance_ohm: u16,
    /// Synchronized cardioversion enabled.
    pub sync: bool,
    /// A synchronized shock is armed and waiting for the next R-wave.
    pub pending_synced_shock: bool,
}

impl Default for ManualState {
    fn default() -> Self {
        Self {
            energy_j: 200,
            charge_state: ManualChargeState::Idle,
            impedance_ohm: 51,
            sync: false,
            pending_synced_shock: false,
        }
    }
}

/// Manual defibrillation engine.
#[derive(Debug, Clone)]
pub struct ManualEngine {
    state: ManualState,
    charge_elapsed_ticks: u64,
    charge_total_ticks: u64,
    /// Absolute tick counter (increments once per `tick`).
    time_ticks: u64,
    /// Deferred outcome for a synced shock delivered on an R-wave.
    delivered_shock: Option<ShockOutcome>,
    /// Last rhythm seen by `tick` (drives R-wave mark generation).
    rhythm: Rhythm,
}

impl Default for ManualEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl ManualEngine {
    /// Creates a new manual defibrillation engine.
    #[must_use]
    pub fn new() -> Self {
        Self {
            state: ManualState::default(),
            charge_elapsed_ticks: 0,
            charge_total_ticks: 300, // 3 seconds at 100Hz
            time_ticks: 0,
            delivered_shock: None,
            rhythm: Rhythm::Sinusal,
        }
    }

    /// Current manual state.
    #[must_use]
    pub fn state(&self) -> ManualState {
        self.state
    }

    /// Whether a synchronized shock is pending delivery on the next R-wave.
    #[must_use]
    pub fn pending_synced_shock(&self) -> bool {
        self.state.pending_synced_shock
    }

    /// Aligns the engine clock to an absolute tick count (e.g. SimEngine time).
    pub fn sync_time_ticks(&mut self, ticks: u64) {
        self.time_ticks = ticks;
    }

    /// Sets the energy (validated against ENERGY_LADDER).
    pub fn set_energy(&mut self, energy_j: u16) -> Result<(), EnergyOutOfRange> {
        if !ENERGY_LADDER.contains(&energy_j) {
            return Err(EnergyOutOfRange { value: energy_j });
        }
        self.state.energy_j = energy_j;
        Ok(())
    }

    /// Sets the manual defibrillation impedance in ohms.
    ///
    /// Valid range is 0..=300 (0 = open circuit / bad contact).
    /// Values outside this range are rejected without modifying state.
    pub fn set_impedance(&mut self, ohm: u16) -> Result<(), ImpedanceOutOfRange> {
        if ohm > MAX_IMPEDANCE_OHM {
            return Err(ImpedanceOutOfRange { value: ohm });
        }
        self.state.impedance_ohm = ohm;
        Ok(())
    }

    /// Sets sync mode.
    pub fn set_sync(&mut self, sync: bool) {
        self.state.sync = sync;
    }

    /// Starts charging if idle.
    pub fn start_charge(&mut self) {
        if self.state.charge_state == ManualChargeState::Idle {
            self.state.charge_state = ManualChargeState::Charging;
            self.charge_elapsed_ticks = 0;
        }
    }

    /// Advances the manual engine by one tick.
    pub fn tick(&mut self, rhythm: Rhythm) {
        self.rhythm = rhythm;
        self.time_ticks = self.time_ticks.saturating_add(1);

        match self.state.charge_state {
            ManualChargeState::Charging => {
                self.charge_elapsed_ticks = self.charge_elapsed_ticks.saturating_add(1);
                if self.charge_elapsed_ticks >= self.charge_total_ticks {
                    // Charging completes directly to Armed (shock button ready).
                    self.state.charge_state = ManualChargeState::Armed;
                }
            }
            ManualChargeState::Armed
                if self.state.pending_synced_shock
                    && self.state.sync
                    && is_r_wave_tick(self.time_ticks, rhythm) =>
            {
                // Deferred synchronized cardioversion: deliver on this R-wave.
                let energy_j = self.state.energy_j;
                self.state.charge_state = ManualChargeState::Idle;
                self.charge_elapsed_ticks = 0;
                self.state.pending_synced_shock = false;
                self.delivered_shock = Some(ShockOutcome {
                    rhythm: Rhythm::Sinusal,
                    energy_j,
                    delivered: true,
                });
            }
            _ => {}
        }
    }

    /// Advances by n ticks.
    pub fn tick_n(&mut self, n: u64, rhythm: Rhythm) {
        for _ in 0..n {
            self.tick(rhythm);
        }
    }

    /// Requests a shock delivery.
    ///
    /// In sync mode the shock is *armed pending* and only delivered on the next
    /// R-wave (see [`take_delivered_shock`]); the returned outcome reports
    /// `delivered == false` in that case. In unsynced mode delivery is immediate.
    pub fn request_shock(&mut self, request: ShockRequest) -> Result<ShockOutcome, ShockError> {
        // Validate charge state
        if !matches!(
            self.state.charge_state,
            ManualChargeState::Charged | ManualChargeState::Armed
        ) {
            return Err(ShockError::NotCharged);
        }

        // Validate paddle rules
        match request.source {
            Accessory::Palas => {
                if request.front_button {
                    return Err(ShockError::FrontButtonBlockedWithPaddles);
                }
                if !request.paddles.both_pressed() {
                    return Err(ShockError::PaddlesRequireBothButtons);
                }
            }
            Accessory::Elect | Accessory::Parche => {}
        }

        // Synchronized cardioversion: arm as pending, deliver on the next R-wave.
        if self.state.sync && request.source != Accessory::Palas {
            self.state.pending_synced_shock = true;
            return Ok(ShockOutcome {
                rhythm: Rhythm::Sinusal,
                energy_j: self.state.energy_j,
                delivered: false,
            });
        }

        // Immediate delivery (unsynced or paddles).
        let energy_j = self.state.energy_j;
        self.state.charge_state = ManualChargeState::Idle;
        self.charge_elapsed_ticks = 0;
        self.state.pending_synced_shock = false;

        Ok(ShockOutcome {
            rhythm: Rhythm::Sinusal,
            energy_j,
            delivered: true,
        })
    }

    /// Takes a deferred synchronized shock delivered on an R-wave, if any.
    #[must_use]
    pub fn take_delivered_shock(&mut self) -> Option<ShockOutcome> {
        self.delivered_shock.take()
    }

    /// Returns R-wave marks for the next `samples` ticks starting at the
    /// engine's current absolute time.
    ///
    /// Marks are aligned with the ECG phase used by `SimEngine::ecg_sample_at`:
    /// Sinusal at 75 bpm (80-tick cycle, 10 ms/tick) peaks at phase 0.47,
    /// i.e. absolute tick where `tick % 80 == 38`.
    #[must_use]
    pub fn r_wave_marks(&self, samples: usize) -> Vec<bool> {
        if !self.state.sync {
            return vec![false; samples];
        }
        let mut marks = Vec::with_capacity(samples);
        for i in 0..samples {
            let tick = self.time_ticks.saturating_add(i as u64);
            marks.push(is_r_wave_tick(tick, self.rhythm));
        }
        marks
    }

    /// Resets the manual engine after shock delivery.
    pub fn reset_after_shock(&mut self) {
        self.state.charge_state = ManualChargeState::Idle;
        self.charge_elapsed_ticks = 0;
        self.state.pending_synced_shock = false;
        self.delivered_shock = None;
    }
}

/// Error when energy value is not in the ENERGY_LADDER.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EnergyOutOfRange {
    /// The rejected value.
    pub value: u16,
}

/// Minimum manual defibrillation impedance in ohms (0 = open circuit).
pub const MIN_IMPEDANCE_OHM: u16 = 0;
/// Maximum manual defibrillation impedance in ohms.
pub const MAX_IMPEDANCE_OHM: u16 = 300;

/// Error when setting an invalid impedance value.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ImpedanceOutOfRange {
    /// The rejected value.
    pub value: u16,
}

impl std::fmt::Display for ImpedanceOutOfRange {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "impedance out of range: {}", self.value)
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::{Accessory, PaddleButtons, Rhythm, ShockError, ShockRequest};
    use super::{EnergyOutOfRange, ManualChargeState, ManualEngine, ENERGY_LADDER};

    #[test]
    fn energy_ladder_contains_expected_values() {
        assert_eq!(
            ENERGY_LADDER,
            &[10, 15, 20, 25, 30, 50, 70, 100, 120, 150, 170, 200, 300, 360]
        );
    }

    #[test]
    fn energy_ladder_has_14_elements() {
        assert_eq!(ENERGY_LADDER.len(), 14);
    }

    #[test]
    fn energy_ladder_min_is_10_max_is_360() {
        assert_eq!(ENERGY_LADDER[0], 10);
        assert_eq!(ENERGY_LADDER[ENERGY_LADDER.len() - 1], 360);
    }

    #[test]
    fn manual_energy_valid_on_ladder() {
        let mut eng = ManualEngine::new();
        for &e in ENERGY_LADDER {
            assert!(eng.set_energy(e).is_ok(), "energy {e} should be valid");
            assert_eq!(eng.state().energy_j, e);
        }
    }

    #[test]
    fn manual_energy_invalid_off_ladder() {
        let mut eng = ManualEngine::new();
        // Values below minimum (10) / not on ladder
        assert_eq!(eng.set_energy(1), Err(EnergyOutOfRange { value: 1 }));
        assert_eq!(eng.set_energy(2), Err(EnergyOutOfRange { value: 2 }));
        assert_eq!(eng.set_energy(3), Err(EnergyOutOfRange { value: 3 }));
        assert_eq!(eng.set_energy(4), Err(EnergyOutOfRange { value: 4 }));
        assert_eq!(eng.set_energy(5), Err(EnergyOutOfRange { value: 5 }));
        assert_eq!(eng.set_energy(7), Err(EnergyOutOfRange { value: 7 }));
        // Values not on the ladder (but in range)
        assert_eq!(eng.set_energy(12), Err(EnergyOutOfRange { value: 12 }));
        assert_eq!(eng.set_energy(40), Err(EnergyOutOfRange { value: 40 }));
        // Value above maximum (360)
        assert_eq!(eng.set_energy(400), Err(EnergyOutOfRange { value: 400 }));
    }

    #[test]
    fn manual_charge_cycle_idle_charging_charged_armed() {
        let mut eng = ManualEngine::new();
        assert_eq!(eng.state().charge_state, ManualChargeState::Idle);

        eng.start_charge();
        assert_eq!(eng.state().charge_state, ManualChargeState::Charging);

        for _ in 0..300 {
            eng.tick(Rhythm::Sinusal);
        }
        assert_eq!(eng.state().charge_state, ManualChargeState::Armed);
    }

    #[test]
    fn manual_sync_mode_toggle() {
        let mut eng = ManualEngine::new();
        assert!(!eng.state().sync);

        eng.set_sync(true);
        assert!(eng.state().sync);

        eng.set_sync(false);
        assert!(!eng.state().sync);
    }

    #[test]
    fn manual_sync_marks_r_waves_in_sinus() {
        let mut eng = ManualEngine::new();
        eng.set_sync(true);

        for _ in 0..100 {
            eng.tick(Rhythm::Sinusal);
        }

        // Marks align with the absolute tick counter (100 elapsed):
        // R ticks are 118, 198, 278... => offsets 18, 98, 178 in the buffer.
        let marks = eng.r_wave_marks(200);
        assert!(marks.iter().any(|&m| m), "should have R-wave marks");
        assert!(marks[18], "R-wave at offset 18 (abs tick 118)");
        assert!(marks[98], "R-wave at offset 98 (abs tick 198)");
        assert!(marks[178], "R-wave at offset 178 (abs tick 278)");
        assert!(!marks[37], "no R-wave at stale offset 37");
        assert!(!marks[117], "no R-wave at stale offset 117");
    }

    #[test]
    fn manual_no_r_wave_marks_without_sync() {
        let mut eng = ManualEngine::new();
        eng.set_sync(false);

        for _ in 0..100 {
            eng.tick(Rhythm::Sinusal);
        }

        let marks = eng.r_wave_marks(200);
        assert!(!marks.iter().any(|&m| m), "no R-wave marks without sync");
    }

    #[test]
    fn manual_shock_requires_charged_or_armed() {
        let mut eng = ManualEngine::new();
        eng.set_energy(200).unwrap();

        let err = eng
            .request_shock(ShockRequest::front(Accessory::Parche))
            .unwrap_err();
        assert_eq!(err, ShockError::NotCharged);

        eng.start_charge();
        let err = eng
            .request_shock(ShockRequest::front(Accessory::Parche))
            .unwrap_err();
        assert_eq!(err, ShockError::NotCharged);
    }

    #[test]
    fn manual_unsynced_shock_immediate() {
        let mut eng = ManualEngine::new();
        eng.set_energy(200).unwrap();
        eng.set_sync(false);

        eng.start_charge();
        for _ in 0..301 {
            eng.tick(Rhythm::Sinusal);
        }
        assert_eq!(eng.state().charge_state, ManualChargeState::Armed);

        let outcome = eng
            .request_shock(ShockRequest::front(Accessory::Parche))
            .expect("shock should deliver");
        assert!(outcome.delivered, "unsynced shock delivers immediately");
        assert_eq!(outcome.energy_j, 200);
        assert_eq!(eng.state().charge_state, ManualChargeState::Idle);
        assert!(!eng.state().pending_synced_shock);
    }

    #[test]
    fn manual_synced_shock_waits_for_r_wave() {
        let mut eng = ManualEngine::new();
        eng.set_energy(200).unwrap();
        eng.set_sync(true);

        eng.start_charge();
        for _ in 0..301 {
            eng.tick(Rhythm::Sinusal);
        }
        assert_eq!(eng.state().charge_state, ManualChargeState::Armed);

        // Request shock - accepted but NOT delivered yet: it waits for the
        // next R-wave. The returned outcome must not report a delivery.
        let outcome = eng
            .request_shock(ShockRequest::front(Accessory::Parche))
            .expect("shock request accepted");
        assert!(
            !outcome.delivered,
            "synced shock must not deliver on request"
        );
        assert_eq!(eng.state().charge_state, ManualChargeState::Armed);
        assert!(eng.state().pending_synced_shock);
        assert!(eng.pending_synced_shock());
        assert!(eng.take_delivered_shock().is_none());

        // Ticking reaches the next R-wave within one 80-tick cycle and the
        // shock is delivered exactly then.
        let mut delivered = None;
        for _ in 0..80 {
            eng.tick(Rhythm::Sinusal);
            if let Some(outcome) = eng.take_delivered_shock() {
                delivered = Some(outcome);
                break;
            }
        }
        let delivered = delivered.expect("synced shock delivered on next R-wave");
        assert!(delivered.delivered);
        assert_eq!(delivered.energy_j, 200);
        assert_eq!(eng.state().charge_state, ManualChargeState::Idle);
        assert!(!eng.state().pending_synced_shock);
    }

    #[test]
    fn manual_paddles_require_both_buttons() {
        let mut eng = ManualEngine::new();
        eng.set_energy(200).unwrap();
        eng.start_charge();
        for _ in 0..301 {
            eng.tick(Rhythm::Sinusal);
        }

        let err = eng
            .request_shock(ShockRequest::paddles(true, false))
            .unwrap_err();
        assert_eq!(err, ShockError::PaddlesRequireBothButtons);
    }

    #[test]
    fn manual_paddles_front_button_blocked() {
        let mut eng = ManualEngine::new();
        eng.set_energy(200).unwrap();
        eng.start_charge();
        for _ in 0..301 {
            eng.tick(Rhythm::Sinusal);
        }

        let req = ShockRequest {
            source: Accessory::Palas,
            front_button: true,
            paddles: PaddleButtons {
                left: true,
                right: true,
            },
        };
        let err = eng.request_shock(req).unwrap_err();
        assert_eq!(err, ShockError::FrontButtonBlockedWithPaddles);
    }

    #[test]
    fn manual_impedance_default_51() {
        let eng = ManualEngine::new();
        assert_eq!(eng.state().impedance_ohm, 51);
    }

    #[test]
    fn manual_set_impedance_valid_value() {
        let mut eng = ManualEngine::new();
        eng.set_impedance(250).unwrap();
        assert_eq!(eng.state().impedance_ohm, 250);
    }

    #[test]
    fn manual_set_impedance_accepts_upper_bound() {
        let mut eng = ManualEngine::new();
        assert!(eng.set_impedance(300).is_ok());
        assert_eq!(eng.state().impedance_ohm, 300);
    }

    #[test]
    fn manual_set_impedance_rejects_out_of_range_without_mutation() {
        let mut eng = ManualEngine::new();
        assert_eq!(eng.state().impedance_ohm, 51);
        assert_eq!(
            eng.set_impedance(301),
            Err(super::ImpedanceOutOfRange { value: 301 })
        );
        assert_eq!(
            eng.state().impedance_ohm,
            51,
            "impedance must not change on error"
        );
    }

    #[test]
    fn manual_set_impedance_accepts_zero_open_circuit() {
        let mut eng = ManualEngine::new();
        assert!(eng.set_impedance(0).is_ok());
        assert_eq!(eng.state().impedance_ohm, 0);
    }
}
