//! Audio event markers for the BeneHeart D30 simulator.
//!
//! These are event markers only; actual audio synthesis is a frontend concern.

/// Audio event types emitted by the simulation engine.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AudioEvent {
    /// Charge tone - emitted each tick during charging (ascending frequency).
    ChargeTone,
    /// Shock delivered beep - emitted once when shock is delivered.
    ShockDelivered,
}

/// Audio engine that collects and drains audio events per tick.
#[derive(Debug, Clone, Default)]
pub struct AudioEngine {
    events: Vec<AudioEvent>,
}

impl AudioEngine {
    /// Creates a new audio engine.
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Emits a charge tone event (called each tick during charging).
    pub fn emit_charge_tone(&mut self) {
        self.events.push(AudioEvent::ChargeTone);
    }

    /// Emits a shock delivered event.
    pub fn emit_shock_delivered(&mut self) {
        self.events.push(AudioEvent::ShockDelivered);
    }

    /// Drains and returns all pending audio events, clearing the buffer.
    #[must_use]
    pub fn drain_events(&mut self) -> Vec<AudioEvent> {
        std::mem::take(&mut self.events)
    }

    /// Returns pending events without clearing (for inspection).
    #[must_use]
    pub fn pending_events(&self) -> &[AudioEvent] {
        &self.events
    }
}

#[cfg(test)]
mod tests {
    use super::{AudioEngine, AudioEvent};

    #[test]
    fn audio_engine_drains_charge_tones() {
        let mut audio = AudioEngine::new();
        assert!(audio.drain_events().is_empty());

        audio.emit_charge_tone();
        audio.emit_charge_tone();
        audio.emit_charge_tone();

        let events = audio.drain_events();
        assert_eq!(events.len(), 3);
        assert!(events.iter().all(|e| *e == AudioEvent::ChargeTone));

        // Buffer should be empty after drain
        assert!(audio.drain_events().is_empty());
    }

    #[test]
    fn audio_engine_drains_shock_delivered() {
        let mut audio = AudioEngine::new();

        audio.emit_shock_delivered();

        let events = audio.drain_events();
        assert_eq!(events.len(), 1);
        assert_eq!(events[0], AudioEvent::ShockDelivered);
    }

    #[test]
    fn audio_engine_mixed_events() {
        let mut audio = AudioEngine::new();

        audio.emit_charge_tone();
        audio.emit_shock_delivered();
        audio.emit_charge_tone();

        let events = audio.drain_events();
        assert_eq!(events.len(), 3);
        assert_eq!(events[0], AudioEvent::ChargeTone);
        assert_eq!(events[1], AudioEvent::ShockDelivered);
        assert_eq!(events[2], AudioEvent::ChargeTone);
    }

    #[test]
    fn audio_engine_pending_events_inspection() {
        let mut audio = AudioEngine::new();
        assert!(audio.pending_events().is_empty());

        audio.emit_charge_tone();
        assert_eq!(audio.pending_events().len(), 1);

        audio.emit_shock_delivered();
        assert_eq!(audio.pending_events().len(), 2);

        // Pending should not clear
        assert_eq!(audio.pending_events().len(), 2);

        // Drain returns every pending event and clears the buffer
        let drained = audio.drain_events();
        assert_eq!(
            drained,
            vec![AudioEvent::ChargeTone, AudioEvent::ShockDelivered]
        );
        assert!(audio.pending_events().is_empty());
    }
}
