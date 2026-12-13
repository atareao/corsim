//! DEA (AED) state machine for the BeneHeart D30 simulator.

use super::super::{Accessory, Rhythm, ShockError, ShockOutcome, ShockRequest};

/// DEA (AED) operational state.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DeaState {
    /// Initial state, waiting for pads connection.
    Idle,
    /// Waiting for therapy patches (Parche) to be connected.
    PadsConnect,
    /// Analyzing rhythm (deterministic duration).
    Analyzing,
    /// Shock advised - charging to 200J.
    ShockAdvised,
    /// No shock advised for current rhythm.
    NoShockAdvised,
    /// Charging capacitor to shock energy.
    Charging,
    /// Charged and armed, waiting for shock button.
    Armed,
    /// Shock delivered successfully.
    Delivered,
    /// Analysis/shock sequence cancelled.
    Cancelled,
}

/// DEA engine managing the AED workflow.
#[derive(Debug, Clone)]
pub struct DeaEngine {
    state: DeaState,
    shock_count: u16,
    analysis_ticks: u64,
    charge_ticks: u64,
}

impl Default for DeaEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl DeaEngine {
    /// Creates a new DEA engine in Idle state.
    #[must_use]
    pub fn new() -> Self {
        Self {
            state: DeaState::Idle,
            shock_count: 0,
            analysis_ticks: 0,
            charge_ticks: 0,
        }
    }

    /// Current DEA state.
    #[must_use]
    pub fn state(&self) -> DeaState {
        self.state
    }

    /// Number of shocks delivered in this session.
    #[must_use]
    pub fn shock_count(&self) -> u16 {
        self.shock_count
    }

    /// Called when therapy accessory changes.
    pub fn on_accessory_change(&mut self, accessory: Accessory) {
        match self.state {
            DeaState::Idle => {
                if accessory == Accessory::Parche {
                    self.state = DeaState::PadsConnect;
                }
            }
            DeaState::PadsConnect if accessory != Accessory::Parche => {
                self.state = DeaState::Idle;
            }
            _ => {}
        }
    }

    /// Starts rhythm analysis (user action).
    pub fn start_analysis(&mut self, _rhythm: Rhythm) {
        if matches!(self.state, DeaState::PadsConnect | DeaState::Idle) {
            self.state = DeaState::Analyzing;
            self.analysis_ticks = 0;
        }
    }

    /// Advances the DEA engine by one tick.
    pub fn tick(&mut self, rhythm: Rhythm) {
        match self.state {
            DeaState::Analyzing => {
                self.analysis_ticks = self.analysis_ticks.saturating_add(1);
                // Deterministic analysis duration: 80 ticks (800ms at 100Hz)
                if self.analysis_ticks >= 80 {
                    if rhythm.is_shockable() {
                        self.state = DeaState::ShockAdvised;
                    } else {
                        self.state = DeaState::NoShockAdvised;
                    }
                }
            }
            DeaState::ShockAdvised => {
                self.state = DeaState::Charging;
                self.charge_ticks = 0;
            }
            DeaState::Charging => {
                self.charge_ticks = self.charge_ticks.saturating_add(1);
                // Charge time: 300 ticks (3s at 100Hz)
                if self.charge_ticks >= 300 {
                    self.state = DeaState::Armed;
                }
            }
            _ => {}
        }
    }

    /// Delivers a shock if armed.
    pub fn deliver_shock(&mut self, request: ShockRequest) -> Result<ShockOutcome, ShockError> {
        if self.state != DeaState::Armed {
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

        let energy_j = 200; // Fixed 200J for DEA
        self.shock_count = self.shock_count.saturating_add(1);
        self.state = DeaState::Delivered;

        Ok(ShockOutcome {
            rhythm: Rhythm::Sinusal,
            energy_j,
            delivered: true,
        })
    }

    /// Starts charging from `ShockAdvised` (automatic on the next tick too).
    pub fn start_charge(&mut self) {
        if self.state == DeaState::ShockAdvised {
            self.state = DeaState::Charging;
            self.charge_ticks = 0;
        }
    }

    /// Cancels the DEA sequence, landing in `Cancelled` (counter preserved).
    pub fn cancel(&mut self) {
        if self.state != DeaState::Idle {
            self.state = DeaState::Cancelled;
            self.analysis_ticks = 0;
            self.charge_ticks = 0;
        }
    }

    /// Resets DEA to idle (after shock delivered or cancelled).
    pub fn reset(&mut self) {
        self.state = DeaState::Idle;
    }
}

#[cfg(test)]
mod tests {
    use super::super::super::{Accessory, Rhythm, ShockError, ShockRequest};
    use super::{DeaEngine, DeaState};

    #[test]
    fn dea_idle_to_pads_connect_on_parche() {
        let mut dea = DeaEngine::new();
        assert_eq!(dea.state(), DeaState::Idle);

        dea.on_accessory_change(Accessory::Parche);
        assert_eq!(dea.state(), DeaState::PadsConnect);
    }

    #[test]
    fn dea_pads_connect_back_to_idle_on_accessory_removed() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        assert_eq!(dea.state(), DeaState::PadsConnect);

        dea.on_accessory_change(Accessory::Elect);
        assert_eq!(dea.state(), DeaState::Idle);
    }

    #[test]
    fn dea_start_analysis_from_pads_connect() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        dea.start_analysis(Rhythm::Fv);
        assert_eq!(dea.state(), DeaState::Analyzing);
    }

    #[test]
    fn dea_analyzing_transitions_to_shock_advised_on_vf() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        dea.start_analysis(Rhythm::Fv);

        // Tick 80 times to complete analysis
        for _ in 0..80 {
            dea.tick(Rhythm::Fv);
        }
        assert_eq!(dea.state(), DeaState::ShockAdvised);
    }

    #[test]
    fn dea_analyzing_transitions_to_no_shock_advised_on_asystole() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        dea.start_analysis(Rhythm::Asistolia);

        for _ in 0..80 {
            dea.tick(Rhythm::Asistolia);
        }
        assert_eq!(dea.state(), DeaState::NoShockAdvised);
    }

    #[test]
    fn dea_shock_advised_auto_charges() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        dea.start_analysis(Rhythm::Fv);

        for _ in 0..80 {
            dea.tick(Rhythm::Fv);
        }
        assert_eq!(dea.state(), DeaState::ShockAdvised);

        // Next tick should start charging
        dea.tick(Rhythm::Fv);
        assert_eq!(dea.state(), DeaState::Charging);
    }

    #[test]
    fn dea_charging_transitions_to_armed_after_charge_time() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        dea.start_analysis(Rhythm::Fv);

        // Complete analysis
        for _ in 0..80 {
            dea.tick(Rhythm::Fv);
        }
        // Start charging
        dea.tick(Rhythm::Fv);
        assert_eq!(dea.state(), DeaState::Charging);

        // Charge for 300 ticks
        for _ in 0..300 {
            dea.tick(Rhythm::Fv);
        }
        assert_eq!(dea.state(), DeaState::Armed);
    }

    #[test]
    fn dea_deliver_shock_increments_counter() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        dea.start_analysis(Rhythm::Fv);

        // Complete analysis + charge
        for _ in 0..80 {
            dea.tick(Rhythm::Fv);
        }
        for _ in 0..301 {
            dea.tick(Rhythm::Fv);
        }
        assert_eq!(dea.state(), DeaState::Armed);
        assert_eq!(dea.shock_count(), 0);

        let outcome = dea
            .deliver_shock(ShockRequest::front(Accessory::Parche))
            .expect("shock should deliver");
        assert_eq!(outcome.energy_j, 200);
        assert_eq!(dea.shock_count(), 1);
        assert_eq!(dea.state(), DeaState::Delivered);
    }

    #[test]
    fn dea_shock_rejected_when_not_armed() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        dea.start_analysis(Rhythm::Fv);

        for _ in 0..80 {
            dea.tick(Rhythm::Fv);
        }
        // Still charging
        for _ in 0..10 {
            dea.tick(Rhythm::Fv);
        }

        let err = dea
            .deliver_shock(ShockRequest::front(Accessory::Parche))
            .unwrap_err();
        assert_eq!(err, ShockError::NotCharged);
    }

    #[test]
    fn dea_cancel_sets_cancelled_and_preserves_shock_count() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        dea.start_analysis(Rhythm::Fv);

        for _ in 0..80 {
            dea.tick(Rhythm::Fv);
        }
        for _ in 0..301 {
            dea.tick(Rhythm::Fv);
        }
        assert_eq!(dea.state(), DeaState::Armed);
        dea.deliver_shock(ShockRequest::front(Accessory::Parche))
            .expect("shock should deliver");
        assert_eq!(dea.shock_count(), 1);

        dea.cancel();
        assert_eq!(dea.state(), DeaState::Cancelled);
        assert_eq!(dea.shock_count(), 1);
    }

    #[test]
    fn dea_cancel_from_analyzing() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        dea.start_analysis(Rhythm::Fv);
        assert_eq!(dea.state(), DeaState::Analyzing);

        dea.cancel();
        assert_eq!(dea.state(), DeaState::Cancelled);
    }

    #[test]
    fn dea_paddles_require_both_buttons() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        dea.start_analysis(Rhythm::Fv);

        for _ in 0..80 {
            dea.tick(Rhythm::Fv);
        }
        for _ in 0..301 {
            dea.tick(Rhythm::Fv);
        }
        assert_eq!(dea.state(), DeaState::Armed);

        let err = dea
            .deliver_shock(ShockRequest::paddles(true, false))
            .unwrap_err();
        assert_eq!(err, ShockError::PaddlesRequireBothButtons);
    }

    #[test]
    fn dea_paddles_front_button_blocked() {
        let mut dea = DeaEngine::new();
        dea.on_accessory_change(Accessory::Parche);
        dea.start_analysis(Rhythm::Fv);

        for _ in 0..80 {
            dea.tick(Rhythm::Fv);
        }
        for _ in 0..301 {
            dea.tick(Rhythm::Fv);
        }

        let req = ShockRequest {
            source: Accessory::Palas,
            front_button: true,
            paddles: super::super::super::PaddleButtons {
                left: true,
                right: true,
            },
        };
        let err = dea.deliver_shock(req).unwrap_err();
        assert_eq!(err, ShockError::FrontButtonBlockedWithPaddles);
    }
}
