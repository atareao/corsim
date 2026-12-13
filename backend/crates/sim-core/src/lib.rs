//! Pure simulation core for the BeneHeart D30 training simulator.
//!
//! This crate contains domain logic with no I/O, no async runtime, and no
//! framework dependencies so it can be tested deterministically.

use std::f64::consts::PI;

/// Fixed simulation timestep in seconds (10 ms).
pub const TICK_SECS: f64 = 0.01;
/// Heart-rate alarm limits: (high, low) in ppm.
pub const HR_LIMITS: (u16, u16) = (120, 50);
/// Respiration alarm limits: (high, low) in rpm.
pub const RESP_LIMITS: (u16, u16) = (30, 8);
/// Minimum manual defibrillation energy in joules.
pub const MIN_ENERGY_J: u16 = 1;
/// Maximum manual defibrillation energy in joules.
pub const MAX_ENERGY_J: u16 = 360;
/// Default pacer rate in ppm.
pub const DEFAULT_PACER_RATE_PPM: u16 = 70;
/// Default pacer output in mA.
pub const DEFAULT_PACER_OUTPUT_MA: u16 = 30;
/// Default manual energy selection in joules.
pub const DEFAULT_ENERGY_J: u16 = 200;
/// Default charge time in seconds (deterministic).
pub const CHARGE_SECS: f64 = 3.0;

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
}

/// Clinical vitals snapshot.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Vitals {
    /// Peripheral oxygen saturation in percent (0 = not measurable).
    pub spo2_percent: u16,
    /// Respiratory rate in breaths per minute.
    pub resp_rpm: u16,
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

fn clamp_sample(value: f64) -> f64 {
    value.clamp(-2.0, 2.0)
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

    /// Sets manual energy. Only values in 1..=360 J are accepted.
    pub fn set_energy_j(&mut self, value: u16) -> Result<(), EnergyOutOfRange> {
        if !(MIN_ENERGY_J..=MAX_ENERGY_J).contains(&value) {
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
        if self.charge_state == ChargeState::Charging {
            self.charge_elapsed_ticks = self.charge_elapsed_ticks.saturating_add(1);
            if self.charge_elapsed_ticks >= self.charge_total_ticks {
                self.charge_state = ChargeState::Charged;
            }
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
    pub fn set_pacer_settings(&mut self, settings: PacerSettings) {
        self.pacer_settings = settings;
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

    /// Returns a snapshot of clinical vitals consistent with the current rhythm.
    /// Perfusion is determined by `Rhythm::has_pulse()` — only Sinusal perfuses.
    #[must_use]
    pub fn vitals(&self) -> Vitals {
        if self.rhythm.has_pulse() {
            Vitals {
                spo2_percent: 97,
                resp_rpm: self.rhythm.resp_rpm(),
            }
        } else {
            Vitals {
                spo2_percent: 0,
                resp_rpm: 0,
            }
        }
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

#[cfg(test)]
mod tests {
    use super::{
        Accessory, ChargeState, EnergyOutOfRange, PacerMode, PacerSettings, Rhythm, ShockError,
        ShockRequest, SimEngine, CHARGE_SECS, DEFAULT_PACER_OUTPUT_MA, DEFAULT_PACER_RATE_PPM,
        HR_LIMITS, RESP_LIMITS, TICK_SECS,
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
        assert_eq!(eng.set_energy_j(361), Err(EnergyOutOfRange { value: 361 }));
        assert!(eng.set_energy_j(1).is_ok());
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
}
