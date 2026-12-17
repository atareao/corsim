//! Pure simulation core for the BeneHeart D30 training simulator.
//!
//! This crate contains domain logic with no I/O, no async runtime, and no
//! framework dependencies so it can be tested deterministically.

use std::f64::consts::PI;

/// Fixed simulation timestep in seconds (10 ms).
pub const TICK_SECS: f64 = 0.01;
/// Heart-rate alarm limits: (high, low) in ppm.
pub const HR_LIMITS: (u16, u16) = (120, 50);
/// SpO2 alarm limits: (high, low) in percent.
pub const SPO2_LIMITS: (u16, u16) = (100, 90);
/// Respiration alarm limits: (high, low) in rpm.
pub const RESP_LIMITS: (u16, u16) = (30, 8);
/// Minimum manual defibrillation energy in joules (D30 manual ladder minimum).
pub const MIN_ENERGY_J: u16 = 1;
/// Maximum manual defibrillation energy in joules.
pub const MAX_ENERGY_J: u16 = 360;
/// Default pacer rate in ppm.
pub const DEFAULT_PACER_RATE_PPM: u16 = 70;
/// Default pacer output in mA.
pub const DEFAULT_PACER_OUTPUT_MA: u16 = 30;
/// Minimum pacer rate in ppm (manual §22.7.2.3).
pub const MIN_PACER_RATE_PPM: u16 = 30;
/// Maximum pacer rate in ppm (manual §22.7.2.3).
pub const MAX_PACER_RATE_PPM: u16 = 210;
/// Minimum pacer output in mA.
pub const MIN_PACER_OUTPUT_MA: u16 = 0;
/// Maximum pacer output in mA (manual §22.7.2.3).
pub const MAX_PACER_OUTPUT_MA: u16 = 200;
/// Pacer output step in mA (manual §22.7.2.3).
pub const PACER_OUTPUT_STEP_MA: u16 = 5;
/// Default manual energy selection in joules.
pub const DEFAULT_ENERGY_J: u16 = 200;
/// Default charge time in seconds (deterministic).
pub const CHARGE_SECS: f64 = 3.0;

/// Alarm limits returned as a single source of truth.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct AlarmLimits {
    /// Heart rate limits (high, low) in ppm.
    pub hr: (u16, u16),
    /// SpO2 limits (high, low) in percent.
    pub spo2: (u16, u16),
    /// Respiration limits (high, low) in rpm.
    pub resp: (u16, u16),
}

impl Default for AlarmLimits {
    fn default() -> Self {
        Self {
            hr: HR_LIMITS,
            spo2: SPO2_LIMITS,
            resp: RESP_LIMITS,
        }
    }
}

impl AlarmLimits {
    /// Returns `true` when every channel has `high >= low`.
    #[must_use]
    pub fn is_valid(self) -> bool {
        self.hr.0 >= self.hr.1 && self.spo2.0 >= self.spo2.1 && self.resp.0 >= self.resp.1
    }
}

/// Patient vitals derived deterministically from the current rhythm.
///
/// This is the single source of truth for HR / SpO2 / Resp consumed by the
/// realtime server (alarm evaluation and `hr_ppm` in the room state).
/// `0` means "not measurable" for SpO2 (e.g. asystole), which alarms critical.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Vitals {
    /// Heart rate in ppm (0 = no measurable rate).
    pub hr_ppm: u16,
    /// Peripheral oxygen saturation in percent (0 = not measurable).
    pub spo2_percent: u16,
    /// Respiration rate in rpm (0 = no measurable respiration).
    pub resp_rpm: u16,
}

/// Single source of truth for R-wave alignment with the ECG phase.
///
/// `ecg_sample_at` renders Sinusal at 75 bpm (80-tick cycle at 100 Hz) with
/// the R peak at phase 0.47, i.e. rounded cycle tick 38. R-wave marks and
/// synchronized-shock delivery must use this exact predicate.
pub(crate) fn is_r_wave_tick(tick: u64, rhythm: Rhythm) -> bool {
    rhythm == Rhythm::Sinusal && tick % 80 == 38
}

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

    /// Returns whether the rhythm produces an organized electrical waveform.
    #[must_use]
    pub fn is_organized(self) -> bool {
        matches!(self, Self::Sinusal | Self::Tv | Self::Pea)
    }

    /// Returns whether the rhythm produces a palpable pulse.
    #[must_use]
    pub fn has_pulse(self) -> bool {
        matches!(self, Self::Sinusal)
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

    /// Nominal heart rate in ppm for waveform generation.
    #[must_use]
    pub fn nominal_rate_ppm(self) -> u16 {
        match self {
            Self::Sinusal => 75,
            Self::Fv => 0,
            Self::Tv => 180,
            Self::Asistolia => 0,
            Self::Pea => 60,
        }
    }

    /// Respiratory rate in rpm for this rhythm.
    /// Only perfusing rhythms (has_pulse) have a respiratory rate > 0.
    #[must_use]
    pub fn resp_rpm(self) -> u16 {
        match self {
            Self::Sinusal => 14,
            Self::Fv | Self::Tv | Self::Asistolia | Self::Pea => 0,
        }
    }
}

/// Therapy/accessory source for defibrillation.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Accessory {
    /// ECG electrodes.
    Elect,
    /// Therapy patches (multifunction pads).
    Parche,
    /// Manual paddles.
    Palas,
}

/// Patient category/profile as shown in the monitor top status bar.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum PatientProfile {
    /// Adult patient (default defibrillation energies).
    #[default]
    Adult,
    /// Pediatric patient (attenuated energies).
    Pediatric,
    /// Neonatal patient (pediatric-equivalent energies).
    Neonate,
}

impl PatientProfile {
    /// Short Spanish label for UI display (matches device terminology).
    #[must_use]
    pub const fn label(self) -> &'static str {
        match self {
            Self::Adult => "Adulto",
            Self::Pediatric => "Pediátrico",
            Self::Neonate => "Neon.",
        }
    }

    /// Returns the default manual defibrillation energy for this category and sync mode.
    ///
    /// Normal: Adult 200 J, Pediatric 100 J, Neonate 100 J.
    /// Sync:   Adult 120 J, Pediatric 25 J, Neonate 25 J.
    #[must_use]
    pub const fn default_energy_j(self, sync: bool) -> u16 {
        match (self, sync) {
            (Self::Adult, false) => 200,
            (Self::Adult, true) => 120,
            (Self::Pediatric | Self::Neonate, false) => 100,
            (Self::Pediatric | Self::Neonate, true) => 25,
        }
    }
}

/// Charge/discharge state machine.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ChargeState {
    /// No charge in progress.
    Idle,
    /// Charging to the selected energy.
    Charging,
    /// Charged and ready to shock.
    Charged,
}

/// Pacing mode.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PacerMode {
    /// Fixed pacing at the programmed rate.
    Fijo,
    /// Demand pacing: only when patient rate is below programmed rate.
    Demanda,
}

/// Pacer settings.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PacerSettings {
    /// Programmed pacing rate in ppm.
    pub rate_ppm: u16,
    /// Pacing output in mA.
    pub output_ma: u16,
}

impl Default for PacerSettings {
    fn default() -> Self {
        Self {
            rate_ppm: DEFAULT_PACER_RATE_PPM,
            output_ma: DEFAULT_PACER_OUTPUT_MA,
        }
    }
}

/// State of the two paddle discharge buttons.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub struct PaddleButtons {
    /// Left (apex) paddle button pressed.
    pub left: bool,
    /// Right (sternum) paddle button pressed.
    pub right: bool,
}

impl PaddleButtons {
    /// Returns true only when both paddle buttons are pressed.
    #[must_use]
    pub fn both_pressed(self) -> bool {
        self.left && self.right
    }
}

/// A shock delivery request.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ShockRequest {
    /// Active therapy source.
    pub source: Accessory,
    /// Front-panel shock button pressed.
    pub front_button: bool,
    /// Paddle buttons state.
    pub paddles: PaddleButtons,
}

impl ShockRequest {
    /// Creates a front-panel shock request for a non-paddle source.
    #[must_use]
    pub fn front(source: Accessory) -> Self {
        Self {
            source,
            front_button: true,
            paddles: PaddleButtons::default(),
        }
    }

    /// Creates a paddle shock request.
    #[must_use]
    pub fn paddles(left: bool, right: bool) -> Self {
        Self {
            source: Accessory::Palas,
            front_button: false,
            paddles: PaddleButtons { left, right },
        }
    }
}

/// Outcome of a successful shock.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct ShockOutcome {
    /// Rhythm after the shock.
    pub rhythm: Rhythm,
    /// Energy delivered in joules.
    pub energy_j: u16,
    /// Whether the shock was actually delivered at request time.
    ///
    /// `false` for a synchronized cardioversion request that is armed and
    /// pending delivery on the next R-wave (see `take_delivered_shock`).
    pub delivered: bool,
}

/// Errors that prevent a shock or configuration change.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ShockError {
    /// The device is not charged.
    NotCharged,
    /// Paddles source requires both paddle buttons.
    PaddlesRequireBothButtons,
    /// Front button is not allowed when source is paddles.
    FrontButtonBlockedWithPaddles,
}

/// Error when setting an invalid energy value.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct EnergyOutOfRange {
    /// The rejected value.
    pub value: u16,
}

/// Error when setting alarm limits with `high < low` on some channel.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct InvalidAlarmLimits {
    /// The rejected limits.
    pub limits: AlarmLimits,
}

fn clamp_sample(value: f64) -> f64 {
    value.clamp(-2.0, 2.0)
}

/// Therapy mode active in the simulation.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum TherapyMode {
    #[default]
    /// No therapy mode active (monitoring only).
    None,
    /// DEA (AED) mode.
    Dea,
    /// Manual defibrillation mode.
    Manual,
    /// Transcutaneous pacer mode.
    Pacer,
}

/// Deterministic simulation engine.
///
/// All progression happens through explicit ticks; no real time or randomness.
#[derive(Debug, Clone)]
pub struct SimEngine {
    rhythm: Rhythm,
    time_ticks: u64,
    charge_state: ChargeState,
    energy_j: u16,
    charge_elapsed_ticks: u64,
    charge_total_ticks: u64,
    pacer_mode: PacerMode,
    pacer_settings: PacerSettings,
    pacer_enabled: bool,
    /// Active therapy mode.
    therapy_mode: TherapyMode,
    /// DEA engine.
    dea_engine: therapy::dea::DeaEngine,
    /// Manual defibrillation engine.
    manual_engine: therapy::manual::ManualEngine,
    /// Pacer engine.
    pacer_engine: therapy::pacer::PacerEngine,
    /// Audio event engine.
    audio_engine: therapy::audio::AudioEngine,
    /// Current accessory source.
    accessory: Accessory,
    /// Current patient category/profile.
    patient_profile: PatientProfile,
    /// Whether monitor traces are frozen.
    frozen: bool,
    /// Current alarm limits.
    alarm_limits: AlarmLimits,
}

impl Default for SimEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl SimEngine {
    /// Creates a new engine with default training state.
    #[must_use]
    pub fn new() -> Self {
        Self {
            rhythm: Rhythm::Sinusal,
            time_ticks: 0,
            charge_state: ChargeState::Idle,
            energy_j: DEFAULT_ENERGY_J,
            charge_elapsed_ticks: 0,
            charge_total_ticks: seconds_to_ticks(CHARGE_SECS),
            pacer_mode: PacerMode::Demanda,
            pacer_settings: PacerSettings::default(),
            pacer_enabled: false,
            therapy_mode: TherapyMode::None,
            dea_engine: therapy::dea::DeaEngine::new(),
            manual_engine: therapy::manual::ManualEngine::new(),
            pacer_engine: therapy::pacer::PacerEngine::new(),
            audio_engine: therapy::audio::AudioEngine::new(),
            accessory: Accessory::Elect,
            patient_profile: PatientProfile::default(),
            frozen: false,
            alarm_limits: AlarmLimits::default(),
        }
    }

    /// Current rhythm.
    #[must_use]
    pub fn rhythm(&self) -> Rhythm {
        self.rhythm
    }

    /// Sets the current rhythm (instructor control).
    pub fn set_rhythm(&mut self, rhythm: Rhythm) {
        self.rhythm = rhythm;
    }

    /// Current patient category/profile.
    #[must_use]
    pub fn patient_profile(&self) -> PatientProfile {
        self.patient_profile
    }

    /// Sets the patient category/profile and recalculates default energy
    /// according to the new category and current sync state.
    pub fn set_patient_profile(&mut self, profile: PatientProfile) {
        self.patient_profile = profile;
        // Recalculate default energy based on new category and current sync state.
        let sync = self.manual_engine.state().sync;
        let default_energy = profile.default_energy_j(sync);
        self.energy_j = default_energy;
        // Also update the manual engine's energy if in manual mode.
        if self.therapy_mode == TherapyMode::Manual {
            let _ = self.manual_engine.set_energy(default_energy);
        }
    }

    /// Current simulation time in ticks.
    #[must_use]
    pub fn time_ticks(&self) -> u64 {
        self.time_ticks
    }

    /// Current charge state.
    #[must_use]
    pub fn charge_state(&self) -> ChargeState {
        self.charge_state
    }

    /// Selected energy in joules.
    #[must_use]
    pub fn energy_j(&self) -> u16 {
        self.energy_j
    }

    /// Sets manual energy. Only values on the D30 manual ladder (23 steps, 1-360 J) are accepted.
    pub fn set_energy_j(&mut self, value: u16) -> Result<(), EnergyOutOfRange> {
        if !therapy::manual::ENERGY_LADDER.contains(&value) {
            return Err(EnergyOutOfRange { value });
        }
        self.energy_j = value;
        Ok(())
    }

    /// Starts charging if idle.
    pub fn start_charge(&mut self) {
        if self.charge_state == ChargeState::Idle {
            self.charge_state = ChargeState::Charging;
            self.charge_elapsed_ticks = 0;
        }
    }

    /// Advances the simulation by one fixed tick.
    pub fn tick(&mut self) {
        self.time_ticks = self.time_ticks.saturating_add(1);

        // Update base charge state (for backward compat)
        if self.charge_state == ChargeState::Charging {
            self.charge_elapsed_ticks = self.charge_elapsed_ticks.saturating_add(1);
            if self.charge_elapsed_ticks >= self.charge_total_ticks {
                self.charge_state = ChargeState::Charged;
            }
        }

        // Tick therapy engines based on active mode
        match self.therapy_mode {
            TherapyMode::Dea => {
                self.dea_engine.tick(self.rhythm);
                // Emit charge tone during charging
                if matches!(self.dea_engine.state(), therapy::dea::DeaState::Charging) {
                    self.audio_engine.emit_charge_tone();
                }
            }
            TherapyMode::Manual => {
                self.manual_engine.tick(self.rhythm);
                // Emit charge tone during charging
                if matches!(
                    self.manual_engine.state().charge_state,
                    therapy::manual::ManualChargeState::Charging
                ) {
                    self.audio_engine.emit_charge_tone();
                }
            }
            TherapyMode::Pacer => {
                if self.pacer_engine.tick(self.rhythm) {
                    // Pacer spike generated - could emit audio if needed
                }
            }
            TherapyMode::None => {}
        }
    }

    /// Advances the simulation by `n` fixed ticks.
    pub fn tick_n(&mut self, n: u64) {
        for _ in 0..n {
            self.tick();
        }
    }

    /// Returns whether the current rhythm has a palpable pulse.
    #[must_use]
    pub fn has_pulse(&self) -> bool {
        self.rhythm.has_pulse()
    }

    /// Applies a shock request according to charge state and source rules.
    pub fn apply_shock(&mut self, request: ShockRequest) -> Result<ShockOutcome, ShockError> {
        if self.charge_state != ChargeState::Charged {
            return Err(ShockError::NotCharged);
        }

        match request.source {
            Accessory::Palas => {
                if request.front_button {
                    return Err(ShockError::FrontButtonBlockedWithPaddles);
                }
                if !request.paddles.both_pressed() {
                    return Err(ShockError::PaddlesRequireBothButtons);
                }
            }
            Accessory::Elect | Accessory::Parche => {
                // Front button is the normal path; paddle buttons are irrelevant.
            }
        }

        let energy_j = self.energy_j;
        if self.rhythm.is_shockable() {
            self.rhythm = Rhythm::Sinusal;
        }
        self.charge_state = ChargeState::Idle;
        self.charge_elapsed_ticks = 0;
        Ok(ShockOutcome {
            rhythm: self.rhythm,
            energy_j,
            delivered: true,
        })
    }

    /// Current pacer mode.
    #[must_use]
    pub fn pacer_mode(&self) -> PacerMode {
        self.pacer_mode
    }

    /// Sets pacer mode.
    pub fn set_pacer_mode(&mut self, mode: PacerMode) {
        self.pacer_mode = mode;
    }

    /// Current pacer settings.
    #[must_use]
    pub fn pacer_settings(&self) -> PacerSettings {
        self.pacer_settings
    }

    /// Updates pacer settings.
    ///
    /// Rate is clamped into 30..=210 ppm and output is clamped into
    /// 0..=200 mA and rounded down to the nearest 5 mA step
    /// (manual §22.7.2.3).
    pub fn set_pacer_settings(&mut self, settings: PacerSettings) {
        let rate_ppm = settings
            .rate_ppm
            .clamp(MIN_PACER_RATE_PPM, MAX_PACER_RATE_PPM);
        let clamped = settings
            .output_ma
            .clamp(MIN_PACER_OUTPUT_MA, MAX_PACER_OUTPUT_MA);
        let output_ma = clamped - (clamped % PACER_OUTPUT_STEP_MA);
        self.pacer_settings = PacerSettings {
            rate_ppm,
            output_ma,
        };
    }

    /// Enables or disables pacing.
    pub fn set_pacer_enabled(&mut self, enabled: bool) {
        self.pacer_enabled = enabled;
    }

    /// Returns whether the pacer is enabled.
    #[must_use]
    pub fn pacer_enabled(&self) -> bool {
        self.pacer_enabled
    }

    /// Returns whether the pacer should emit a stimulus at the current state.
    ///
    /// In fixed mode it paces at the programmed rate whenever enabled.
    /// In demand mode it paces only when the patient's effective rate is below
    /// the programmed rate.
    #[must_use]
    pub fn should_pace(&self) -> bool {
        if !self.pacer_enabled {
            return false;
        }
        match self.pacer_mode {
            PacerMode::Fijo => self.pacer_settings.rate_ppm > 0,
            PacerMode::Demanda => {
                let patient_rate = self.effective_patient_rate_ppm();
                patient_rate < self.pacer_settings.rate_ppm
            }
        }
    }

    /// Effective patient rate used by pacing logic.
    #[must_use]
    pub fn effective_patient_rate_ppm(&self) -> u16 {
        match self.rhythm {
            Rhythm::Sinusal => 75,
            Rhythm::Tv => 180,
            Rhythm::Pea => 60,
            // No organized perfusing rate; demand pacer should pace.
            Rhythm::Fv | Rhythm::Asistolia => 0,
        }
    }

    /// Returns the alarm limits as a single source of truth.
    #[must_use]
    pub fn alarm_limits(&self) -> AlarmLimits {
        self.alarm_limits
    }

    /// Sets the alarm limits. Every channel requires `high >= low`;
    /// invalid limits are rejected without changing the current ones.
    pub fn set_alarm_limits(&mut self, limits: AlarmLimits) -> Result<(), InvalidAlarmLimits> {
        if !limits.is_valid() {
            return Err(InvalidAlarmLimits { limits });
        }
        self.alarm_limits = limits;
        Ok(())
    }

    /// Whether monitor traces are frozen.
    #[must_use]
    pub fn frozen(&self) -> bool {
        self.frozen
    }

    /// Sets whether monitor traces are frozen.
    pub fn set_frozen(&mut self, frozen: bool) {
        self.frozen = frozen;
    }

    /// Current patient vitals (single source of truth for the server).
    ///
    /// HR is the rhythm nominal rate; SpO2/Resp follow perfusion
    /// (`Rhythm::has_pulse`): only Sinusal is measurable, every other
    /// rhythm reports 0 (not measurable), matching the flat pleth/resp
    /// waveform buffers.
    #[must_use]
    pub fn vitals(&self) -> Vitals {
        let hr_ppm = self.rhythm.nominal_rate_ppm();
        if self.rhythm.has_pulse() {
            Vitals {
                hr_ppm,
                spo2_percent: 97,
                resp_rpm: self.rhythm.resp_rpm(),
            }
        } else {
            Vitals {
                hr_ppm,
                spo2_percent: 0,
                resp_rpm: 0,
            }
        }
    }

    /// Current therapy mode.
    #[must_use]
    pub fn therapy_mode(&self) -> TherapyMode {
        self.therapy_mode
    }

    /// Sets the active therapy mode.
    pub fn set_therapy_mode(&mut self, mode: TherapyMode) {
        self.therapy_mode = mode;
        match mode {
            TherapyMode::Dea => {
                self.dea_engine = therapy::dea::DeaEngine::new();
                self.dea_engine.on_accessory_change(self.accessory);
            }
            TherapyMode::Manual => {
                self.manual_engine = therapy::manual::ManualEngine::new();
                self.manual_engine.set_energy(self.energy_j).ok();
                // Align the manual engine to the absolute engine clock so
                // R-wave marks/delivery match the ECG phase (ecg_sample_at).
                self.manual_engine.sync_time_ticks(self.time_ticks);
            }
            TherapyMode::Pacer => {
                self.pacer_engine = therapy::pacer::PacerEngine::new();
                self.pacer_engine.set_accessory(self.accessory);
            }
            TherapyMode::None => {}
        }
    }

    /// Current DEA state (only valid in DEA mode).
    #[must_use]
    pub fn dea_state(&self) -> therapy::dea::DeaState {
        self.dea_engine.state()
    }

    /// Number of shocks delivered by the DEA engine in this session.
    #[must_use]
    pub fn dea_shock_count(&self) -> u16 {
        self.dea_engine.shock_count()
    }

    /// Cancels the DEA sequence (state becomes `Cancelled`).
    pub fn dea_cancel(&mut self) {
        if self.therapy_mode == TherapyMode::Dea {
            self.dea_engine.cancel();
        }
    }

    /// Current manual state (only valid in Manual mode).
    #[must_use]
    pub fn manual_state(&self) -> therapy::manual::ManualState {
        self.manual_engine.state()
    }

    /// Current pacer state (only valid in Pacer mode).
    #[must_use]
    pub fn pacer_state(&self) -> therapy::pacer::PacerState {
        self.pacer_engine.state()
    }

    /// Current accessory source.
    #[must_use]
    pub fn accessory(&self) -> Accessory {
        self.accessory
    }

    /// Sets the accessory source.
    pub fn set_accessory(&mut self, accessory: Accessory) {
        self.accessory = accessory;
        match self.therapy_mode {
            TherapyMode::Dea => self.dea_engine.on_accessory_change(accessory),
            TherapyMode::Pacer => self.pacer_engine.set_accessory(accessory),
            _ => {}
        }
    }

    /// Starts DEA analysis.
    pub fn dea_start_analysis(&mut self) {
        if self.therapy_mode == TherapyMode::Dea {
            self.dea_engine.start_analysis(self.rhythm);
        }
    }

    /// Starts charging in the active therapy mode.
    pub fn start_charge_therapy(&mut self) {
        match self.therapy_mode {
            TherapyMode::Dea => {
                self.dea_engine.start_charge();
            }
            TherapyMode::Manual => {
                self.manual_engine.start_charge();
            }
            TherapyMode::Pacer => {}
            TherapyMode::None => {}
        }
    }

    /// Requests a shock in the active therapy mode.
    pub fn request_shock_therapy(
        &mut self,
        request: ShockRequest,
    ) -> Result<ShockOutcome, ShockError> {
        match self.therapy_mode {
            TherapyMode::Dea => {
                let outcome = self.dea_engine.deliver_shock(request)?;
                // DEA shock always converts shockable rhythm to Sinusal
                if self.rhythm.is_shockable() {
                    self.rhythm = Rhythm::Sinusal;
                }
                self.audio_engine.emit_shock_delivered();
                // Don't reset immediately - let DEA engine stay in Delivered state
                // until next analysis or mode change
                self.charge_state = ChargeState::Idle;
                self.charge_elapsed_ticks = 0;
                Ok(outcome)
            }
            TherapyMode::Manual => {
                let outcome = self.manual_engine.request_shock(request)?;
                // A synced request only arms a pending shock: neither the
                // ShockDelivered beep nor any reset may happen until the
                // deferred delivery on the next R-wave (take_delivered_shock).
                if outcome.delivered {
                    self.audio_engine.emit_shock_delivered();
                    self.manual_engine.reset_after_shock();
                    self.charge_state = ChargeState::Idle;
                    self.charge_elapsed_ticks = 0;
                }
                Ok(outcome)
            }
            _ => Err(ShockError::NotCharged),
        }
    }

    /// Takes a deferred synchronized shock delivered on an R-wave, if any.
    ///
    /// Taking the outcome emits the `ShockDelivered` audio marker and resets
    /// the legacy charge state.
    pub fn take_delivered_shock(&mut self) -> Option<ShockOutcome> {
        let outcome = self.manual_engine.take_delivered_shock()?;
        self.audio_engine.emit_shock_delivered();
        self.charge_state = ChargeState::Idle;
        self.charge_elapsed_ticks = 0;
        Some(outcome)
    }

    /// Sets manual energy (validated against ENERGY_LADDER).
    pub fn set_manual_energy(
        &mut self,
        energy_j: u16,
    ) -> Result<(), therapy::manual::EnergyOutOfRange> {
        self.manual_engine.set_energy(energy_j)?;
        self.energy_j = energy_j; // Keep base energy in sync
        Ok(())
    }

    /// Sets manual sync mode and recalculates default energy
    /// based on current patient profile and new sync state.
    pub fn set_manual_sync(&mut self, sync: bool) {
        self.manual_engine.set_sync(sync);
        let default_energy = self.patient_profile.default_energy_j(sync);
        self.energy_j = default_energy;
        let _ = self.manual_engine.set_energy(default_energy);
    }

    /// Sets manual impedance (validated against range 0..=300 Ω).
    ///
    /// Delegates to the manual engine; returns error without state change if out of range.
    pub fn set_impedance(&mut self, ohm: u16) -> Result<(), therapy::manual::ImpedanceOutOfRange> {
        self.manual_engine.set_impedance(ohm)
    }

    /// Sets pacer mode.
    pub fn set_pacer_mode_therapy(&mut self, mode: therapy::pacer::PacerMode) {
        self.pacer_engine.set_mode(mode);
    }

    /// Sets pacer rate.
    pub fn set_pacer_rate(&mut self, rate_ppm: u16) -> Result<(), therapy::pacer::RateOutOfRange> {
        self.pacer_engine.set_rate(rate_ppm)
    }

    /// Sets pacer output.
    pub fn set_pacer_output(
        &mut self,
        output_ma: u16,
    ) -> Result<(), therapy::pacer::OutputOutOfRange> {
        self.pacer_engine.set_output(output_ma)
    }

    /// Enables or disables pacer.
    pub fn set_pacer_enabled_therapy(&mut self, enabled: bool) {
        self.pacer_engine.set_enabled(enabled);
    }

    /// Drains pending audio events.
    #[must_use]
    pub fn drain_audio_events(&mut self) -> Vec<therapy::audio::AudioEvent> {
        self.audio_engine.drain_events()
    }

    /// Gets R-wave marks for ECG buffer (Manual mode with sync).
    ///
    /// Marks start at the current absolute `time_ticks`, using the same
    /// phase base as `ecg_sample_at`, so they align with the real R peaks.
    #[must_use]
    pub fn r_wave_marks(&self, samples: usize) -> Vec<bool> {
        if self.therapy_mode == TherapyMode::Manual && self.manual_engine.state().sync {
            (0..samples)
                .map(|i| is_r_wave_tick(self.time_ticks.saturating_add(i as u64), self.rhythm))
                .collect()
        } else {
            vec![false; samples]
        }
    }

    /// Gets pacing spikes for ECG buffer overlay (Pacer mode).
    #[must_use]
    pub fn pacing_spikes(&self, samples: usize) -> Vec<f64> {
        if self.therapy_mode == TherapyMode::Pacer {
            self.pacer_engine.pacing_spikes(samples, self.rhythm)
        } else {
            vec![0.0; samples]
        }
    }

    /// Generates an ECG buffer of `samples` starting at the current time.
    ///
    /// The buffer is a pure function of the current engine state and does not
    /// advance simulation time.
    #[must_use]
    pub fn ecg_buffer(&self, samples: usize) -> Vec<f64> {
        let mut out = Vec::with_capacity(samples);
        for i in 0..samples {
            let t = (self.time_ticks as f64 + i as f64) * TICK_SECS;
            out.push(self.ecg_sample_at(t));
        }
        out
    }

    /// Generates a plethysmography (SpO2/Plet) buffer of `samples` starting at the current time.
    ///
    /// The buffer is a pure function of the current engine state and does not
    /// advance simulation time. Produces a pulsatile waveform for perfusing rhythms
    /// and a flat line when there is no pulse.
    #[must_use]
    pub fn pleth_buffer(&self, samples: usize) -> Vec<f64> {
        let mut out = Vec::with_capacity(samples);
        for i in 0..samples {
            let t = (self.time_ticks as f64 + i as f64) * TICK_SECS;
            out.push(self.pleth_sample_at(t));
        }
        out
    }

    /// Generates a respiration (Resp) buffer of `samples` starting at the current time.
    ///
    /// The buffer is a pure function of the current engine state and does not
    /// advance simulation time. Produces a slow periodic waveform at respiratory rate.
    #[must_use]
    pub fn resp_buffer(&self, samples: usize) -> Vec<f64> {
        let mut out = Vec::with_capacity(samples);
        for i in 0..samples {
            let t = (self.time_ticks as f64 + i as f64) * TICK_SECS;
            out.push(self.resp_sample_at(t));
        }
        out
    }

    fn ecg_sample_at(&self, t: f64) -> f64 {
        match self.rhythm {
            Rhythm::Asistolia => 0.0,
            Rhythm::Sinusal => clamp_sample(sinusoidal_beat(t, 75.0, 1.0)),
            Rhythm::Pea => clamp_sample(sinusoidal_beat(t, 60.0, 0.8)),
            Rhythm::Tv => clamp_sample(tv_wave(t, 180.0)),
            Rhythm::Fv => clamp_sample(vf_wave(t)),
        }
    }

    fn pleth_sample_at(&self, t: f64) -> f64 {
        // Pletismografía: pulso periódico sincronizado con el latido cuando hay perfusión.
        // Solo Sinusal tiene pulso (has_pulse); el resto -> línea plana.
        if !self.rhythm.has_pulse() {
            return 0.0;
        }
        let bpm = f64::from(self.rhythm.nominal_rate_ppm());
        clamp_sample(pleth_wave(t, bpm))
    }

    fn resp_sample_at(&self, t: f64) -> f64 {
        // Respiración: sinusoide lenta solo cuando hay perfusión (has_pulse).
        let resp_rpm = self.rhythm.resp_rpm();
        if resp_rpm == 0 {
            return 0.0;
        }
        let freq_hz = f64::from(resp_rpm) / 60.0;
        let amplitude = 0.5;
        clamp_sample(amplitude * (2.0 * PI * freq_hz * t).sin())
    }
}

fn seconds_to_ticks(secs: f64) -> u64 {
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let ticks = (secs / TICK_SECS).round() as u64;
    ticks
}

fn sinusoidal_beat(t: f64, bpm: f64, amplitude: f64) -> f64 {
    let freq = bpm / 60.0;
    let phase = (t * freq).fract();
    // Simple parametric P-QRS-T-like morphology.
    let p = 0.12 * gaussian(phase, 0.18, 0.03);
    let q = -0.08 * gaussian(phase, 0.44, 0.01);
    let r = 1.0 * gaussian(phase, 0.47, 0.012);
    let s = -0.25 * gaussian(phase, 0.50, 0.012);
    let t_wave = 0.28 * gaussian(phase, 0.72, 0.05);
    let baseline = 0.02 * (2.0 * PI * freq * t).sin();
    amplitude * (p + q + r + s + t_wave + baseline)
}

fn tv_wave(t: f64, bpm: f64) -> f64 {
    let freq = bpm / 60.0;
    let phase = (t * freq).fract();
    // Wide, fast, regular ventricular complexes.
    let main = (2.0 * PI * phase).sin();
    let harmonic = 0.25 * (4.0 * PI * phase).sin();
    1.2 * (main + harmonic)
}

fn pleth_wave(t: f64, bpm: f64) -> f64 {
    // Pletismografía: onda de pulso simplificada (sistólica + diástica + notch)
    let freq = bpm / 60.0;
    let phase = (t * freq).fract();
    // Morfología tipo pulso arterial: subida rápida, pico, notch dicroto, descenso
    let systolic = 1.0 * gaussian(phase, 0.15, 0.04);
    let diastolic = 0.3 * gaussian(phase, 0.45, 0.08);
    let notch = -0.15 * gaussian(phase, 0.35, 0.02);
    systolic + diastolic + notch
}

fn vf_wave(t: f64) -> f64 {
    // Deterministic chaotic-looking fibrillation: sum of inharmonic sines.
    let a = (2.0 * PI * 6.3 * t).sin();
    let b = (2.0 * PI * 9.7 * t + 0.7).sin();
    let c = (2.0 * PI * 14.1 * t + 1.9).sin();
    let d = (2.0 * PI * 3.1 * t + 0.2).sin();
    0.35 * a + 0.30 * b + 0.25 * c + 0.15 * d
}

fn gaussian(x: f64, mean: f64, sigma: f64) -> f64 {
    let d = (x - mean) / sigma;
    (-0.5 * d * d).exp()
}

/// Therapy mode implementations (DEA, Manual, Pacer, Audio).
pub mod therapy {
    pub mod audio;
    pub mod dea;
    pub mod manual;
    pub mod pacer;
}

// Re-export therapy types for convenience
pub use therapy::audio::{AudioEngine, AudioEvent};
pub use therapy::dea::{DeaEngine, DeaState};
pub use therapy::manual::{ManualEngine, ManualState, ENERGY_LADDER};
pub use therapy::pacer::{PacerEngine, PacerMode as TherapyPacerMode, PacerState};

pub mod theme;
pub use crate::theme::VisualTheme;

#[cfg(test)]
mod tests {
    use super::therapy::audio::AudioEvent;
    use super::therapy::dea::DeaState;
    use super::therapy::manual::{ManualChargeState, ENERGY_LADDER};
    use super::therapy::pacer::{PacerEngine as TherapyPacerEngine, PacerMode as TherapyPacerMode};
    use super::{
        Accessory, AlarmLimits, ChargeState, EnergyOutOfRange, PacerMode, PacerSettings,
        PatientProfile, Rhythm, ShockError, ShockRequest, SimEngine, TherapyMode, CHARGE_SECS,
        DEFAULT_PACER_OUTPUT_MA, DEFAULT_PACER_RATE_PPM, HR_LIMITS, MAX_ENERGY_J,
        MAX_PACER_OUTPUT_MA, MAX_PACER_RATE_PPM, MIN_ENERGY_J, MIN_PACER_OUTPUT_MA,
        MIN_PACER_RATE_PPM, PACER_OUTPUT_STEP_MA, RESP_LIMITS, TICK_SECS,
    };

    fn approx_eq(a: f64, b: f64, eps: f64) -> bool {
        (a - b).abs() <= eps
    }

    fn is_periodic(samples: &[f64], min_period: usize, max_period: usize, tol: f64) -> bool {
        if samples.len() < max_period * 2 {
            return false;
        }
        (min_period..=max_period).any(|period| {
            samples
                .iter()
                .take(samples.len() - period)
                .zip(samples.iter().skip(period))
                .all(|(a, b)| (*a - *b).abs() <= tol)
        })
    }

    fn charged_engine(rhythm: Rhythm) -> SimEngine {
        let mut eng = SimEngine::new();
        eng.set_rhythm(rhythm);
        eng.start_charge();
        eng.tick_n(seconds_to_ticks_ceil(CHARGE_SECS));
        eng
    }

    fn seconds_to_ticks_ceil(secs: f64) -> u64 {
        (secs / TICK_SECS).ceil() as u64
    }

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

    #[test]
    fn deterministic_engines_produce_identical_ecg_buffers() {
        let mut a = SimEngine::new();
        let mut b = SimEngine::new();
        a.set_rhythm(Rhythm::Tv);
        b.set_rhythm(Rhythm::Tv);
        a.start_charge();
        b.start_charge();
        a.tick_n(150);
        b.tick_n(150);
        let buf_a = a.ecg_buffer(400);
        let buf_b = b.ecg_buffer(400);
        assert_eq!(buf_a, buf_b);
    }

    #[test]
    fn asystole_ecg_is_flat_near_zero() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Asistolia);
        let buf = eng.ecg_buffer(500);
        assert!(buf.iter().all(|v| approx_eq(*v, 0.0, 1e-9)));
    }

    #[test]
    fn sinus_rhythm_ecg_is_periodic_bounded_and_non_constant() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Sinusal);
        let buf = eng.ecg_buffer(240);
        assert!(buf.iter().all(|v| v.is_finite() && *v >= -2.0 && *v <= 2.0));
        let min = buf.iter().copied().fold(f64::INFINITY, f64::min);
        let max = buf.iter().copied().fold(f64::NEG_INFINITY, f64::max);
        assert!(max - min > 0.2, "sinus waveform should not be constant");
        assert!(
            is_periodic(&buf, 70, 90, 0.15),
            "expected periodic sinus waveform"
        );
    }

    #[test]
    fn tv_ecg_is_periodic_bounded_and_non_constant() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Tv);
        let buf = eng.ecg_buffer(200);
        assert!(buf.iter().all(|v| v.is_finite() && *v >= -2.0 && *v <= 2.0));
        let min = buf.iter().copied().fold(f64::INFINITY, f64::min);
        let max = buf.iter().copied().fold(f64::NEG_INFINITY, f64::max);
        assert!(max - min > 0.2);
        assert!(is_periodic(&buf, 28, 40, 0.2));
    }

    #[test]
    fn pea_has_organized_ecg_and_no_pulse() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Pea);
        let buf = eng.ecg_buffer(240);
        assert!(buf.iter().all(|v| v.is_finite() && *v >= -2.0 && *v <= 2.0));
        let min = buf.iter().copied().fold(f64::INFINITY, f64::min);
        let max = buf.iter().copied().fold(f64::NEG_INFINITY, f64::max);
        assert!(
            max - min > 0.1,
            "PEA should have organized electrical activity"
        );
        assert!(
            is_periodic(&buf, 90, 110, 0.2),
            "PEA should be organized/periodic"
        );
        assert!(!eng.has_pulse());
        assert!(Rhythm::Pea.is_organized());
        assert!(!Rhythm::Pea.has_pulse());
    }

    #[test]
    fn sinus_has_pulse() {
        let eng = SimEngine::new();
        assert!(eng.has_pulse());
        assert!(Rhythm::Sinusal.has_pulse());
    }

    #[test]
    fn shock_on_shockable_rhythm_transitions_to_sinus() {
        for rhythm in [Rhythm::Fv, Rhythm::Tv] {
            let mut eng = charged_engine(rhythm);
            assert_eq!(eng.charge_state(), ChargeState::Charged);
            let outcome = eng
                .apply_shock(ShockRequest::front(Accessory::Parche))
                .expect("shock should be delivered");
            assert_eq!(outcome.rhythm, Rhythm::Sinusal);
            assert_eq!(eng.rhythm(), Rhythm::Sinusal);
            assert_eq!(eng.charge_state(), ChargeState::Idle);
        }
    }

    #[test]
    fn shock_on_non_shockable_rhythm_keeps_rhythm() {
        let mut eng = charged_engine(Rhythm::Asistolia);
        let outcome = eng
            .apply_shock(ShockRequest::front(Accessory::Parche))
            .expect("charged shock is mechanically deliverable");
        assert_eq!(outcome.rhythm, Rhythm::Asistolia);
        assert_eq!(eng.rhythm(), Rhythm::Asistolia);
    }

    #[test]
    fn energy_out_of_range_is_rejected() {
        let mut eng = SimEngine::new();
        assert_eq!(eng.set_energy_j(0), Err(EnergyOutOfRange { value: 0 }));
        // 11 está dentro del rango pero fuera de la escalera del manual
        assert_eq!(eng.set_energy_j(11), Err(EnergyOutOfRange { value: 11 }));
        assert_eq!(eng.set_energy_j(361), Err(EnergyOutOfRange { value: 361 }));
        // 9 J es válido: escalera fina del manual (1-10)
        assert!(eng.set_energy_j(9).is_ok());
        assert!(eng.set_energy_j(10).is_ok());
        assert!(eng.set_energy_j(360).is_ok());
    }

    #[test]
    fn shock_requires_charged_state() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Fv);
        let err = eng
            .apply_shock(ShockRequest::front(Accessory::Parche))
            .unwrap_err();
        assert_eq!(err, ShockError::NotCharged);
        assert_eq!(eng.rhythm(), Rhythm::Fv);
        eng.start_charge();
        let err = eng
            .apply_shock(ShockRequest::front(Accessory::Parche))
            .unwrap_err();
        assert_eq!(err, ShockError::NotCharged);
    }

    #[test]
    fn full_charge_cycle_idle_charging_charged_then_idle() {
        let mut eng = SimEngine::new();
        assert_eq!(eng.charge_state(), ChargeState::Idle);
        eng.start_charge();
        assert_eq!(eng.charge_state(), ChargeState::Charging);
        eng.tick();
        assert_eq!(eng.charge_state(), ChargeState::Charging);
        eng.tick_n(seconds_to_ticks_ceil(CHARGE_SECS));
        assert_eq!(eng.charge_state(), ChargeState::Charged);
        eng.set_rhythm(Rhythm::Fv);
        eng.apply_shock(ShockRequest::front(Accessory::Parche))
            .expect("should shock");
        assert_eq!(eng.charge_state(), ChargeState::Idle);
    }

    #[test]
    fn paddles_require_both_buttons() {
        let mut eng = charged_engine(Rhythm::Fv);
        let err = eng
            .apply_shock(ShockRequest::paddles(true, false))
            .unwrap_err();
        assert_eq!(err, ShockError::PaddlesRequireBothButtons);
        assert_eq!(eng.charge_state(), ChargeState::Charged);
        assert_eq!(eng.rhythm(), Rhythm::Fv);
    }

    #[test]
    fn paddles_front_button_is_blocked() {
        let mut eng = charged_engine(Rhythm::Fv);
        let req = ShockRequest {
            source: Accessory::Palas,
            front_button: true,
            paddles: super::PaddleButtons {
                left: true,
                right: true,
            },
        };
        let err = eng.apply_shock(req).unwrap_err();
        assert_eq!(err, ShockError::FrontButtonBlockedWithPaddles);
    }

    #[test]
    fn paddles_with_both_buttons_delivers_shock_when_charged() {
        let mut eng = charged_engine(Rhythm::Fv);
        let outcome = eng
            .apply_shock(ShockRequest::paddles(true, true))
            .expect("both paddle buttons should deliver");
        assert_eq!(outcome.rhythm, Rhythm::Sinusal);
        assert_eq!(eng.rhythm(), Rhythm::Sinusal);
        assert_eq!(eng.charge_state(), ChargeState::Idle);
    }

    #[test]
    fn pacer_defaults_are_70_ppm_and_30_ma() {
        let eng = SimEngine::new();
        let settings = eng.pacer_settings();
        assert_eq!(settings.rate_ppm, DEFAULT_PACER_RATE_PPM);
        assert_eq!(settings.rate_ppm, 70);
        assert_eq!(settings.output_ma, DEFAULT_PACER_OUTPUT_MA);
        assert_eq!(settings.output_ma, 30);
        assert_eq!(PacerSettings::default(), settings);
    }

    #[test]
    fn pacer_range_constants_match_manual() {
        assert_eq!(MIN_PACER_RATE_PPM, 30);
        assert_eq!(MAX_PACER_RATE_PPM, 210);
        assert_eq!(MIN_PACER_OUTPUT_MA, 0);
        assert_eq!(MAX_PACER_OUTPUT_MA, 200);
        assert_eq!(PACER_OUTPUT_STEP_MA, 5);
    }

    #[test]
    fn pacer_settings_clamp_out_of_range_values() {
        let mut eng = SimEngine::new();
        eng.set_pacer_settings(PacerSettings {
            rate_ppm: 10,
            output_ma: 250,
        });
        let s = eng.pacer_settings();
        assert_eq!(s.rate_ppm, 30);
        assert_eq!(s.output_ma, 200);

        eng.set_pacer_settings(PacerSettings {
            rate_ppm: 300,
            output_ma: 0,
        });
        let s = eng.pacer_settings();
        assert_eq!(s.rate_ppm, 210);
        assert_eq!(s.output_ma, 0);
    }

    #[test]
    fn pacer_settings_round_output_down_to_step_5ma() {
        let mut eng = SimEngine::new();
        eng.set_pacer_settings(PacerSettings {
            rate_ppm: 70,
            output_ma: 33,
        });
        assert_eq!(eng.pacer_settings().output_ma, 30);

        eng.set_pacer_settings(PacerSettings {
            rate_ppm: 70,
            output_ma: 199,
        });
        assert_eq!(eng.pacer_settings().output_ma, 195);

        eng.set_pacer_settings(PacerSettings {
            rate_ppm: 70,
            output_ma: 200,
        });
        assert_eq!(eng.pacer_settings().output_ma, 200);
    }

    #[test]
    fn pacer_rate_at_boundaries_is_accepted_by_therapy_engine() {
        let mut eng = SimEngine::new();
        assert!(eng.set_pacer_rate(30).is_ok());
        assert!(eng.set_pacer_rate(210).is_ok());
        assert!(eng.set_pacer_rate(29).is_err());
        assert!(eng.set_pacer_rate(211).is_err());
    }

    #[test]
    fn pacer_output_out_of_range_and_off_step_are_rejected() {
        let mut eng = SimEngine::new();
        assert!(eng.set_pacer_output(0).is_ok());
        assert!(eng.set_pacer_output(30).is_ok());
        assert!(eng.set_pacer_output(200).is_ok());
        assert!(eng.set_pacer_output(33).is_err());
        assert!(eng.set_pacer_output(201).is_err());
    }

    #[test]
    fn demand_mode_paces_only_below_programmed_rate() {
        let mut eng = SimEngine::new();
        eng.set_pacer_mode(PacerMode::Demanda);
        eng.set_pacer_enabled(true);
        eng.set_pacer_settings(PacerSettings {
            rate_ppm: 70,
            output_ma: 30,
        });
        eng.set_rhythm(Rhythm::Sinusal);
        assert!(!eng.should_pace());
        eng.set_rhythm(Rhythm::Pea);
        assert!(eng.should_pace());
        eng.set_rhythm(Rhythm::Asistolia);
        assert!(eng.should_pace());
        eng.set_rhythm(Rhythm::Sinusal);
        eng.set_pacer_settings(PacerSettings {
            rate_ppm: 75,
            output_ma: 30,
        });
        assert!(!eng.should_pace());
    }

    #[test]
    fn fixed_mode_paces_when_enabled() {
        let mut eng = SimEngine::new();
        eng.set_pacer_mode(PacerMode::Fijo);
        eng.set_pacer_settings(PacerSettings::default());
        eng.set_rhythm(Rhythm::Sinusal);
        assert!(!eng.should_pace());
        eng.set_pacer_enabled(true);
        assert!(eng.should_pace());
    }

    #[test]
    fn alarm_limits_match_domain_constants() {
        assert_eq!(HR_LIMITS, (120, 50));
        assert_eq!(RESP_LIMITS, (30, 8));
    }

    #[test]
    fn energy_constants_match_manual_ladder() {
        assert_eq!(MIN_ENERGY_J, 1);
        assert_eq!(MAX_ENERGY_J, 360);
    }

    #[test]
    fn set_energy_j_validates_against_manual_ladder() {
        let mut eng = SimEngine::new();
        // Valores de la escalera fina del manual (1-10 J): ahora válidos
        assert!(eng.set_energy_j(1).is_ok());
        assert!(eng.set_energy_j(5).is_ok());
        assert!(eng.set_energy_j(10).is_ok());
        // Fuera de escalera: rechazados
        assert!(eng.set_energy_j(11).is_err());
        assert!(eng.set_energy_j(0).is_err());
        assert!(eng.set_energy_j(400).is_err());
    }

    #[test]
    fn default_energy_adult_without_sync_is_200() {
        let mut eng = SimEngine::new();
        eng.set_patient_profile(PatientProfile::Adult);
        eng.set_therapy_mode(TherapyMode::Manual);
        assert_eq!(eng.energy_j(), 200);
        assert_eq!(eng.manual_state().energy_j, 200);
    }

    #[test]
    fn default_energy_pediatric_without_sync_is_100() {
        let mut eng = SimEngine::new();
        eng.set_patient_profile(PatientProfile::Pediatric);
        eng.set_therapy_mode(TherapyMode::Manual);
        assert_eq!(eng.energy_j(), 100);
        assert_eq!(eng.manual_state().energy_j, 100);
    }

    #[test]
    fn default_energy_neonate_without_sync_is_100() {
        let mut eng = SimEngine::new();
        eng.set_patient_profile(PatientProfile::Neonate);
        eng.set_therapy_mode(TherapyMode::Manual);
        assert_eq!(eng.energy_j(), 100);
        assert_eq!(eng.manual_state().energy_j, 100);
    }

    #[test]
    fn default_energy_adult_with_sync_is_120() {
        let mut eng = SimEngine::new();
        eng.set_patient_profile(PatientProfile::Adult);
        eng.set_therapy_mode(TherapyMode::Manual);
        eng.set_manual_sync(true);
        assert_eq!(eng.energy_j(), 120);
        assert_eq!(eng.manual_state().energy_j, 120);
    }

    #[test]
    fn default_energy_pediatric_with_sync_is_25() {
        let mut eng = SimEngine::new();
        eng.set_patient_profile(PatientProfile::Pediatric);
        eng.set_therapy_mode(TherapyMode::Manual);
        eng.set_manual_sync(true);
        assert_eq!(eng.energy_j(), 25);
        assert_eq!(eng.manual_state().energy_j, 25);
    }

    #[test]
    fn default_energy_neonate_with_sync_is_25() {
        let mut eng = SimEngine::new();
        eng.set_patient_profile(PatientProfile::Neonate);
        eng.set_therapy_mode(TherapyMode::Manual);
        eng.set_manual_sync(true);
        assert_eq!(eng.energy_j(), 25);
        assert_eq!(eng.manual_state().energy_j, 25);
    }

    #[test]
    fn changing_category_recalculates_default_energy() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Manual);
        // Start as Adult (default) - 200 J
        assert_eq!(eng.energy_j(), 200);

        eng.set_patient_profile(PatientProfile::Pediatric);
        assert_eq!(eng.energy_j(), 100);
        assert_eq!(eng.manual_state().energy_j, 100);

        eng.set_patient_profile(PatientProfile::Neonate);
        assert_eq!(eng.energy_j(), 100);
        assert_eq!(eng.manual_state().energy_j, 100);

        eng.set_patient_profile(PatientProfile::Adult);
        assert_eq!(eng.energy_j(), 200);
        assert_eq!(eng.manual_state().energy_j, 200);
    }

    #[test]
    fn toggling_sync_recalculates_default_energy() {
        let mut eng = SimEngine::new();
        eng.set_patient_profile(PatientProfile::Adult);
        eng.set_therapy_mode(TherapyMode::Manual);
        assert_eq!(eng.energy_j(), 200);

        eng.set_manual_sync(true);
        assert_eq!(eng.energy_j(), 120);
        assert_eq!(eng.manual_state().energy_j, 120);

        eng.set_manual_sync(false);
        assert_eq!(eng.energy_j(), 200);
        assert_eq!(eng.manual_state().energy_j, 200);
    }

    #[test]
    fn toggling_sync_pediatric_recalculates_default_energy() {
        let mut eng = SimEngine::new();
        eng.set_patient_profile(PatientProfile::Pediatric);
        eng.set_therapy_mode(TherapyMode::Manual);
        assert_eq!(eng.energy_j(), 100);

        eng.set_manual_sync(true);
        assert_eq!(eng.energy_j(), 25);

        eng.set_manual_sync(false);
        assert_eq!(eng.energy_j(), 100);
    }

    #[test]
    fn neonate_energy_defaults_are_pediatric_equivalents() {
        // Neonate reuses pediatric energies per user decision
        let mut eng = SimEngine::new();
        eng.set_patient_profile(PatientProfile::Neonate);
        eng.set_therapy_mode(TherapyMode::Manual);
        assert_eq!(eng.energy_j(), 100, "Neonate unsynced = 100 J (pediatric)");

        eng.set_manual_sync(true);
        assert_eq!(eng.energy_j(), 25, "Neonate sync = 25 J (pediatric)");
    }

    #[test]
    fn alarm_limits_includes_spo2() {
        let eng = SimEngine::new();
        let limits = eng.alarm_limits();
        assert_eq!(limits.hr, (120, 50));
        assert_eq!(limits.spo2, (100, 90));
        assert_eq!(limits.resp, (30, 8));
    }

    #[test]
    fn therapy_mode_defaults_to_none() {
        let eng = SimEngine::new();
        assert_eq!(eng.therapy_mode(), TherapyMode::None);
    }

    #[test]
    fn set_therapy_mode_dea_initializes_engine() {
        let mut eng = SimEngine::new();
        eng.set_accessory(Accessory::Parche);
        eng.set_therapy_mode(TherapyMode::Dea);
        assert_eq!(eng.therapy_mode(), TherapyMode::Dea);
        assert_eq!(eng.dea_state(), DeaState::PadsConnect);
    }

    #[test]
    fn set_therapy_mode_manual_initializes_engine() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Manual);
        assert_eq!(eng.therapy_mode(), TherapyMode::Manual);
        assert_eq!(eng.manual_state().energy_j, 200);
        assert_eq!(eng.manual_state().charge_state, ManualChargeState::Idle);
    }

    #[test]
    fn set_therapy_mode_pacer_initializes_engine() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Pacer);
        assert_eq!(eng.therapy_mode(), TherapyMode::Pacer);
        assert_eq!(eng.pacer_state().mode, TherapyPacerMode::Demanda);
        assert_eq!(eng.pacer_state().rate_ppm, 70);
        assert_eq!(eng.pacer_state().output_ma, 30);
    }

    #[test]
    fn dea_flow_analyze_shock() {
        let mut eng = SimEngine::new();
        eng.set_accessory(Accessory::Parche);
        eng.set_rhythm(Rhythm::Fv);
        eng.set_therapy_mode(TherapyMode::Dea);

        // Start analysis
        eng.dea_start_analysis();

        // Tick through analysis (80 ticks)
        for _ in 0..80 {
            eng.tick();
        }
        assert_eq!(eng.dea_state(), DeaState::ShockAdvised);

        // Tick through charging (300 ticks to armed)
        for _ in 0..301 {
            eng.tick();
        }
        assert_eq!(eng.dea_state(), DeaState::Armed);

        // Deliver shock
        let outcome = eng
            .request_shock_therapy(ShockRequest::front(Accessory::Parche))
            .expect("shock should deliver");
        assert_eq!(outcome.energy_j, 200);
        assert_eq!(eng.rhythm(), Rhythm::Sinusal);
        assert_eq!(eng.dea_state(), DeaState::Delivered);
    }

    #[test]
    fn dea_no_shock_on_asystole() {
        let mut eng = SimEngine::new();
        eng.set_accessory(Accessory::Parche);
        eng.set_rhythm(Rhythm::Asistolia);
        eng.set_therapy_mode(TherapyMode::Dea);

        eng.dea_start_analysis();

        for _ in 0..80 {
            eng.tick();
        }
        assert_eq!(eng.dea_state(), DeaState::NoShockAdvised);
    }

    #[test]
    fn manual_charge_shock_cycle() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Manual);
        eng.set_manual_energy(200).unwrap();

        eng.start_charge_therapy();
        assert_eq!(eng.manual_state().charge_state, ManualChargeState::Charging);

        for _ in 0..301 {
            eng.tick();
        }
        assert_eq!(eng.manual_state().charge_state, ManualChargeState::Armed);

        let outcome = eng
            .request_shock_therapy(ShockRequest::front(Accessory::Parche))
            .expect("shock should deliver");
        assert_eq!(outcome.energy_j, 200);
        assert_eq!(eng.manual_state().charge_state, ManualChargeState::Idle);
    }

    #[test]
    fn manual_sync_marks_r_waves() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Manual);
        eng.set_manual_sync(true);

        for _ in 0..100 {
            eng.tick();
        }

        // Marks align with the absolute engine tick: after 100 ticks the
        // buffer starts at tick 100, so R-waves (tick % 80 == 38) land at
        // offsets 18, 98, 178 and coincide with local ECG maxima.
        let marks = eng.r_wave_marks(200);
        assert_eq!(marks.iter().filter(|&&m| m).count(), 3);
        assert!(marks[18], "R-wave at offset 18 (abs tick 118)");
        assert!(marks[98], "R-wave at offset 98 (abs tick 198)");
        assert!(marks[178], "R-wave at offset 178 (abs tick 278)");

        let ecg = eng.ecg_buffer(200);
        for (i, &mark) in marks.iter().enumerate() {
            if mark {
                let prev = ecg[i - 1];
                let next = ecg[i + 1];
                assert!(
                    ecg[i] > prev && ecg[i] >= next,
                    "mark at {i} must align with the real R peak (prev={prev}, peak={}, next={next})",
                    ecg[i]
                );
            }
        }
    }

    #[test]
    fn manual_sync_shock_waits_for_r_wave() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Manual);
        eng.set_manual_sync(true);
        // Setting sync recalculates default energy (Adult+sync => 120 J).
        // This test is about sync timing, so set desired energy explicitly.
        eng.set_manual_energy(200).unwrap();

        eng.start_charge_therapy();
        for _ in 0..301 {
            eng.tick();
        }
        assert_eq!(eng.manual_state().charge_state, ManualChargeState::Armed);
        let _ = eng.drain_audio_events();

        // Request shock: accepted and pending, but NOT delivered yet.
        let outcome = eng
            .request_shock_therapy(ShockRequest::front(Accessory::Parche))
            .expect("shock request accepted");
        assert!(!outcome.delivered, "no delivery may be reported on request");
        assert_eq!(eng.manual_state().charge_state, ManualChargeState::Armed);
        assert!(eng.manual_state().pending_synced_shock);
        assert!(eng.take_delivered_shock().is_none());
        let events = eng.drain_audio_events();
        assert!(
            !events.contains(&AudioEvent::ShockDelivered),
            "no ShockDelivered beep before the R-wave"
        );

        // Delivery happens deterministically on the next R-wave (<= 80 ticks).
        let mut delivered = None;
        for _ in 0..80 {
            eng.tick();
            if let Some(outcome) = eng.take_delivered_shock() {
                delivered = Some(outcome);
                break;
            }
        }
        let delivered = delivered.expect("synced shock delivered on next R-wave");
        assert!(delivered.delivered);
        assert_eq!(delivered.energy_j, 200);
        assert_eq!(eng.manual_state().charge_state, ManualChargeState::Idle);
        assert!(!eng.manual_state().pending_synced_shock);
        let events = eng.drain_audio_events();
        assert!(events.contains(&AudioEvent::ShockDelivered));
    }

    #[test]
    fn vitals_come_from_engine_rhythm() {
        let mut eng = SimEngine::new();
        let vitals = eng.vitals();
        assert_eq!(
            (vitals.hr_ppm, vitals.spo2_percent, vitals.resp_rpm),
            (75, 97, 14)
        );

        eng.set_rhythm(Rhythm::Tv);
        let vitals = eng.vitals();
        // TV has no pulse: HR is measurable, SpO2/Resp are not (0).
        assert_eq!(
            (vitals.hr_ppm, vitals.spo2_percent, vitals.resp_rpm),
            (180, 0, 0)
        );

        eng.set_rhythm(Rhythm::Asistolia);
        let vitals = eng.vitals();
        assert_eq!(vitals.hr_ppm, 0);
        assert_eq!(
            vitals.spo2_percent, 0,
            "asystole SpO2 is not measurable (0)"
        );
        assert_eq!(vitals.resp_rpm, 0);
    }

    #[test]
    fn alarm_limits_default_matches_engine() {
        let eng = SimEngine::new();
        assert_eq!(eng.alarm_limits(), AlarmLimits::default());
    }

    #[test]
    fn dea_shock_count_and_cancel_are_exposed() {
        let mut eng = SimEngine::new();
        eng.set_accessory(Accessory::Parche);
        eng.set_rhythm(Rhythm::Fv);
        eng.set_therapy_mode(TherapyMode::Dea);
        eng.dea_start_analysis();
        eng.tick_n(381);
        assert_eq!(eng.dea_state(), DeaState::Armed);

        eng.request_shock_therapy(ShockRequest::front(Accessory::Parche))
            .expect("shock should deliver");
        assert_eq!(eng.dea_shock_count(), 1);

        eng.dea_cancel();
        assert_eq!(eng.dea_state(), DeaState::Cancelled);
        assert_eq!(eng.dea_shock_count(), 1, "counter survives cancel");
    }

    #[test]
    fn pacer_demand_mode_in_sim_engine() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Pacer);
        eng.set_pacer_enabled_therapy(true);
        eng.set_pacer_mode_therapy(TherapyPacerMode::Demanda);
        eng.set_pacer_rate(70).unwrap();
        eng.set_pacer_output(50).unwrap(); // Above capture threshold

        // Advance to pace tick
        let interval = TherapyPacerEngine::rate_to_ticks(70);
        for _ in 0..interval {
            eng.tick();
        }

        // Sinusal 75 > 70 = no pace
        eng.set_rhythm(Rhythm::Sinusal);
        assert!(!eng.pacer_engine.tick(Rhythm::Sinusal));

        // PEA 60 < 70 = pace
        eng.set_rhythm(Rhythm::Pea);
        for _ in 0..interval {
            eng.tick();
        }
        assert!(eng.pacer_engine.tick(Rhythm::Pea));
    }

    #[test]
    fn pacer_spikes_in_ecg_buffer() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Pacer);
        eng.set_pacer_enabled_therapy(true);
        eng.set_pacer_mode_therapy(TherapyPacerMode::Fijo);
        eng.set_pacer_rate(70).unwrap();
        eng.set_pacer_output(50).unwrap();

        // Advance to just before spike
        let interval = TherapyPacerEngine::rate_to_ticks(70);
        for _ in 0..interval - 1 {
            eng.tick();
        }

        let spikes = eng.pacing_spikes(200);
        assert!(spikes.iter().any(|&s| s > 0.0), "should have pacing spikes");
    }

    #[test]
    fn audio_events_charge_tone_during_charging() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Manual);
        eng.set_manual_energy(200).unwrap();

        eng.start_charge_therapy();
        // Tick during charging
        for _ in 0..10 {
            eng.tick();
        }

        let events = eng.drain_audio_events();
        assert!(events.iter().all(|e| *e == AudioEvent::ChargeTone));
        assert_eq!(events.len(), 10);
    }

    #[test]
    fn audio_events_shock_delivered() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Manual);
        eng.set_manual_energy(200).unwrap();

        eng.start_charge_therapy();
        for _ in 0..301 {
            eng.tick();
        }

        eng.request_shock_therapy(ShockRequest::front(Accessory::Parche))
            .unwrap();

        let events = eng.drain_audio_events();
        assert!(events.contains(&AudioEvent::ShockDelivered));
    }

    #[test]
    fn manual_energy_ladder_validation() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Manual);

        // Valid energies from ladder
        for &e in ENERGY_LADDER {
            assert!(
                eng.set_manual_energy(e).is_ok(),
                "energy {e} should be valid"
            );
            assert_eq!(eng.manual_state().energy_j, e);
        }

        // Invalid energies (no longer on ladder / out of range)
        assert!(eng.set_manual_energy(0).is_err());
        assert!(eng.set_manual_energy(11).is_err());
        assert!(eng.set_manual_energy(12).is_err());
        assert!(eng.set_manual_energy(16).is_err());
        assert!(eng.set_manual_energy(40).is_err());
        assert!(eng.set_manual_energy(400).is_err());
    }

    #[test]
    fn manual_impedance_configurable_via_sim_engine() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Manual);
        assert_eq!(eng.manual_state().impedance_ohm, 51);

        eng.set_impedance(250).unwrap();
        assert_eq!(eng.manual_state().impedance_ohm, 250);

        assert!(eng.set_impedance(0).is_ok());
        assert_eq!(eng.manual_state().impedance_ohm, 0);

        assert!(eng.set_impedance(301).is_err());
        assert_eq!(eng.manual_state().impedance_ohm, 0);
    }

    #[test]
    fn pacer_ecg_electrodes_warning_in_sim() {
        let mut eng = SimEngine::new();
        eng.set_therapy_mode(TherapyMode::Pacer);
        eng.set_pacer_enabled_therapy(true);

        eng.set_accessory(Accessory::Elect);
        assert!(!eng.pacer_state().ecg_electrodes_warning);

        eng.set_accessory(Accessory::Parche);
        assert!(eng.pacer_state().ecg_electrodes_warning);

        eng.set_accessory(Accessory::Palas);
        assert!(eng.pacer_state().ecg_electrodes_warning);
    }

    #[test]
    fn pleth_buffer_sinus_is_periodic_bounded_and_non_constant() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Sinusal);
        let buf = eng.pleth_buffer(500);
        // Acotado
        assert!(buf.iter().all(|v| v.is_finite() && *v >= -2.0 && *v <= 2.0));
        // No constante
        let min = buf.iter().copied().fold(f64::INFINITY, f64::min);
        let max = buf.iter().copied().fold(f64::NEG_INFINITY, f64::max);
        assert!(max - min > 0.1, "sinus pleth should not be constant");
        // Periódico a frecuencia cardiaca (~75 ppm => ~1.25 Hz => periodo ~80 ticks @ 100 Hz)
        assert!(
            is_periodic(&buf, 70, 90, 0.15),
            "expected periodic sinus pleth waveform"
        );
    }

    #[test]
    fn pleth_buffer_asystole_is_flat() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Asistolia);
        let buf = eng.pleth_buffer(500);
        assert!(buf.iter().all(|v| approx_eq(*v, 0.0, 1e-9)));
    }

    #[test]
    fn resp_buffer_is_periodic_bounded_and_slower_than_cardiac() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Sinusal);
        let buf = eng.resp_buffer(1000);
        // Acotado
        assert!(buf.iter().all(|v| v.is_finite() && *v >= -2.0 && *v <= 2.0));
        // No constante
        let min = buf.iter().copied().fold(f64::INFINITY, f64::min);
        let max = buf.iter().copied().fold(f64::NEG_INFINITY, f64::max);
        assert!(max - min > 0.05, "resp should not be constant");
        // Frecuencia respiratoria inferior a cardiaca: ~12-16 rpm => 0.2-0.27 Hz => periodo > 300 ticks @ 100 Hz
        assert!(
            is_periodic(&buf, 300, 500, 0.1),
            "expected slow periodic respiration waveform"
        );
    }

    #[test]
    fn vitals_sinus_returns_spo2_90_100_and_positive_rpm() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Sinusal);
        let v = eng.vitals();
        assert!(
            (90..=100).contains(&v.spo2_percent),
            "SpO2 should be 90-100 in sinus"
        );
        assert!(v.resp_rpm > 0, "resp_rpm should be positive in sinus");
    }

    #[test]
    fn vitals_asystole_returns_spo2_zero() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Asistolia);
        let v = eng.vitals();
        assert_eq!(
            v.spo2_percent, 0,
            "SpO2 should be 0 (not measurable) in asystole"
        );
        assert_eq!(v.resp_rpm, 0, "resp_rpm should be 0 in asystole");
    }

    #[test]
    fn pleth_buffer_fv_is_flat() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Fv);
        let buf = eng.pleth_buffer(500);
        assert!(buf.iter().all(|v| approx_eq(*v, 0.0, 1e-9)));
    }

    #[test]
    fn pleth_buffer_tv_is_flat() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Tv);
        let buf = eng.pleth_buffer(500);
        assert!(buf.iter().all(|v| approx_eq(*v, 0.0, 1e-9)));
    }

    #[test]
    fn pleth_buffer_pea_is_flat() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Pea);
        let buf = eng.pleth_buffer(500);
        assert!(buf.iter().all(|v| approx_eq(*v, 0.0, 1e-9)));
    }

    #[test]
    fn resp_buffer_non_perfusing_is_flat() {
        for rhythm in [Rhythm::Fv, Rhythm::Tv, Rhythm::Pea, Rhythm::Asistolia] {
            let mut eng = SimEngine::new();
            eng.set_rhythm(rhythm);
            let buf = eng.resp_buffer(1000);
            assert!(
                buf.iter().all(|v| approx_eq(*v, 0.0, 1e-9)),
                "rhythm {rhythm:?} should have flat resp"
            );
        }
    }

    #[test]
    fn vitals_fv_returns_spo2_zero_and_rpm_zero() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Fv);
        let v = eng.vitals();
        assert_eq!(v.spo2_percent, 0, "FV should have SpO2 0");
        assert_eq!(v.resp_rpm, 0, "FV should have resp_rpm 0");
    }

    #[test]
    fn vitals_tv_returns_spo2_zero_and_rpm_zero() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Tv);
        let v = eng.vitals();
        assert_eq!(v.spo2_percent, 0, "TV should have SpO2 0");
        assert_eq!(v.resp_rpm, 0, "TV should have resp_rpm 0");
    }

    #[test]
    fn vitals_pea_returns_spo2_zero_and_rpm_zero() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Pea);
        let v = eng.vitals();
        assert_eq!(v.spo2_percent, 0, "PEA should have SpO2 0");
        assert_eq!(v.resp_rpm, 0, "PEA should have resp_rpm 0");
    }

    #[test]
    fn pleth_buffer_does_not_advance_time() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Sinusal);
        let before = eng.time_ticks();
        let _ = eng.pleth_buffer(100);
        let after = eng.time_ticks();
        assert_eq!(before, after, "pleth_buffer must not advance time_ticks");
    }

    #[test]
    fn resp_buffer_does_not_advance_time() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Sinusal);
        let before = eng.time_ticks();
        let _ = eng.resp_buffer(100);
        let after = eng.time_ticks();
        assert_eq!(before, after, "resp_buffer must not advance time_ticks");
    }

    #[test]
    fn vitals_does_not_advance_time() {
        let mut eng = SimEngine::new();
        eng.set_rhythm(Rhythm::Sinusal);
        let before = eng.time_ticks();
        let _ = eng.vitals();
        let after = eng.time_ticks();
        assert_eq!(before, after, "vitals must not advance time_ticks");
    }

    #[test]
    fn deterministic_engines_produce_identical_pleth_buffers() {
        let mut a = SimEngine::new();
        let mut b = SimEngine::new();
        a.set_rhythm(Rhythm::Sinusal);
        b.set_rhythm(Rhythm::Sinusal);
        a.tick_n(50);
        b.tick_n(50);
        let buf_a = a.pleth_buffer(200);
        let buf_b = b.pleth_buffer(200);
        assert_eq!(buf_a, buf_b);
    }

    #[test]
    fn deterministic_engines_produce_identical_resp_buffers() {
        let mut a = SimEngine::new();
        let mut b = SimEngine::new();
        a.set_rhythm(Rhythm::Sinusal);
        b.set_rhythm(Rhythm::Sinusal);
        a.tick_n(50);
        b.tick_n(50);
        let buf_a = a.resp_buffer(200);
        let buf_b = b.resp_buffer(200);
        assert_eq!(buf_a, buf_b);
    }

    #[test]
    fn deterministic_engines_produce_identical_vitals() {
        let mut a = SimEngine::new();
        let mut b = SimEngine::new();
        a.set_rhythm(Rhythm::Sinusal);
        b.set_rhythm(Rhythm::Sinusal);
        a.tick_n(50);
        b.tick_n(50);
        let v_a = a.vitals();
        let v_b = b.vitals();
        assert_eq!(v_a, v_b);
    }

    #[test]
    fn frozen_defaults_to_false_and_toggles() {
        let mut eng = SimEngine::new();
        assert!(!eng.frozen());
        eng.set_frozen(true);
        assert!(eng.frozen());
        eng.set_frozen(false);
        assert!(!eng.frozen());
    }

    #[test]
    fn set_alarm_limits_updates_state_when_valid() {
        let mut eng = SimEngine::new();
        let limits = AlarmLimits {
            hr: (130, 45),
            spo2: (98, 85),
            resp: (25, 10),
        };
        eng.set_alarm_limits(limits).expect("valid limits");
        assert_eq!(eng.alarm_limits(), limits);
    }

    #[test]
    fn set_alarm_limits_rejects_invalid_without_mutating() {
        let mut eng = SimEngine::new();
        let before = eng.alarm_limits();
        let invalid = AlarmLimits {
            hr: (40, 50),
            spo2: (100, 90),
            resp: (30, 8),
        };
        let err = eng
            .set_alarm_limits(invalid)
            .expect_err("invalid limits must be rejected");
        assert_eq!(err.limits, invalid);
        assert_eq!(eng.alarm_limits(), before);
    }
}
