//! SSE (Server-Sent Events) parser agnostic of the transport layer.
//!
//! Receives byte chunks from an SSE stream and emits structured events.
//! Handles: `event:` / `data:` lines, multiline `data:`, chunks split
//! mid-frame (including UTF-8 codepoints split across chunks), and ignores
//! unknown event names. Also provides exponential backoff for reconnection.

use serde::de::DeserializeOwned;
use std::time::Duration;

/// A parsed SSE event.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SseEvent {
    /// SSE event name (e.g. "state", "wave", "log", "error", "alarmLimits", "alarms").
    pub event: String,
    /// Raw JSON data payload.
    pub data: String,
}

impl SseEvent {
    /// Deserialize the JSON data payload into a typed value.
    pub fn json<T: DeserializeOwned>(&self) -> Result<T, serde_json::Error> {
        serde_json::from_str(&self.data)
    }
}

/// Known SSE event names emitted by the corsim server.
pub const KNOWN_EVENTS: &[&str] = &["state", "wave", "log", "error", "alarmLimits", "alarms"];

/// Stateful SSE frame parser.
///
/// Feed chunks with [`SseParser::feed`]; it returns any complete events found.
/// The parser is transport-agnostic: it only consumes bytes.
///
/// Buffering is byte-oriented so a multibyte UTF-8 codepoint split across
/// chunks is not corrupted (we only decode complete lines).
#[derive(Debug, Default, Clone)]
pub struct SseParser {
    /// Buffer for incomplete bytes across chunks.
    buffer: Vec<u8>,
    /// Current event name being accumulated.
    current_event: Option<String>,
    /// Accumulated data lines for the current event.
    current_data: Vec<String>,
}

impl SseParser {
    /// Create a new empty parser.
    #[must_use]
    pub fn new() -> Self {
        Self::default()
    }

    /// Feed a chunk of bytes and return all complete events parsed from it.
    ///
    /// Unknown event names are ignored (not emitted). Events with missing
    /// data are discarded. The corsim server always sends both `event:` and
    /// `data:`; a missing `event:` line is treated as the SSE default
    /// `"message"` only when flushing via [`Self::finish`].
    pub fn feed(&mut self, chunk: &[u8]) -> Vec<SseEvent> {
        self.buffer.extend_from_slice(chunk);
        self.drain_events()
    }

    /// Feed a string chunk (convenience for tests).
    pub fn feed_str(&mut self, chunk: &str) -> Vec<SseEvent> {
        self.feed(chunk.as_bytes())
    }

    /// Flush any pending event at EOF/stream end.
    ///
    /// The corsim server terminates frames with a blank line, so this is
    /// normally unnecessary; it exists to avoid losing a well-formed frame that
    /// lacks a trailing blank line at EOF.
    pub fn finish(&mut self) -> Vec<SseEvent> {
        // If the buffer contains a trailing partial line without '\n', treat it
        // as a complete line at EOF.
        if !self.buffer.is_empty() {
            let line_bytes = std::mem::take(&mut self.buffer);
            self.process_line_bytes(line_bytes);
        }
        self.dispatch_pending(true)
    }

    fn drain_events(&mut self) -> Vec<SseEvent> {
        let mut events = Vec::new();

        while let Some(newline_pos) = self.buffer.iter().position(|b| *b == b'\n') {
            // Drain line including '\n'.
            let mut line_bytes: Vec<u8> = self.buffer.drain(..=newline_pos).collect();
            // Remove '\n'
            line_bytes.pop();
            // Remove trailing '\r'
            if line_bytes.last() == Some(&b'\r') {
                line_bytes.pop();
            }

            if line_bytes.is_empty() {
                // Blank line = dispatch accumulated event.
                events.extend(self.dispatch_pending(false));
                continue;
            }

            self.process_line_bytes(line_bytes);
        }

        events
    }

    fn process_line_bytes(&mut self, line_bytes: Vec<u8>) {
        // Decode the full line as UTF-8. Using lossy here is safe because we
        // only call this on complete lines (split on '\n'), so no multibyte
        // codepoint can be split across calls.
        let line = String::from_utf8_lossy(&line_bytes);

        if let Some(rest) = line.strip_prefix("event:") {
            let name = rest.trim_start().trim_end().to_string();
            self.current_event = Some(name);
            return;
        }

        if let Some(rest) = line.strip_prefix("data:") {
            // Per SSE spec: strip a single leading space if present.
            let value = rest.strip_prefix(' ').unwrap_or(rest);
            self.current_data.push(value.to_string());
        }

        // Ignore other fields (id:, retry:, comments starting with ':').
    }

    fn dispatch_pending(&mut self, allow_default_name: bool) -> Vec<SseEvent> {
        let mut events = Vec::new();
        let event_name = self.current_event.take().or_else(|| {
            if allow_default_name && !self.current_data.is_empty() {
                Some("message".to_string())
            } else {
                None
            }
        });

        if let Some(name) = event_name {
            if !self.current_data.is_empty() {
                let data = self.current_data.join("\n");
                self.current_data.clear();
                if KNOWN_EVENTS.contains(&name.as_str()) {
                    events.push(SseEvent { event: name, data });
                }
                // Unknown event: ignored silently.
            } else {
                // event name but no data: discard
                self.current_data.clear();
            }
        } else {
            // No event name pending; discard any stray data
            self.current_data.clear();
        }
        events
    }
}

/// Exponential backoff for reconnection attempts.
///
/// Starts at `initial` and doubles each time up to `max`.
#[derive(Debug, Clone)]
pub struct ExponentialBackoff {
    initial: Duration,
    max: Duration,
    current: Duration,
}

impl ExponentialBackoff {
    /// Create a new backoff with the given initial and max durations.
    #[must_use]
    pub fn new(initial: Duration, max: Duration) -> Self {
        Self {
            initial,
            max,
            current: initial,
        }
    }

    /// Default backoff for the firmware client: 500ms initial, 30s max.
    #[must_use]
    pub fn default_firmware() -> Self {
        Self::new(Duration::from_millis(500), Duration::from_secs(30))
    }

    /// Returns the current delay and advances to the next (doubled, capped).
    pub fn next_delay(&mut self) -> Duration {
        let delay = self.current;
        let doubled = self.current.saturating_mul(2);
        self.current = if doubled > self.max {
            self.max
        } else {
            doubled
        };
        delay
    }

    /// Reset backoff to the initial delay (call after a successful connection).
    pub fn reset(&mut self) {
        self.current = self.initial;
    }

    /// Current delay without advancing.
    #[must_use]
    pub fn current(&self) -> Duration {
        self.current
    }

    /// Maximum delay cap.
    #[must_use]
    pub fn max(&self) -> Duration {
        self.max
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parse_complete_state_frame() {
        let mut parser = SseParser::new();
        let events =
            parser.feed_str("event: state\ndata: {\"state\":{\"rhythm\":\"Sinusal\"}}\n\n");
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].event, "state");
        let v: serde_json::Value = serde_json::from_str(&events[0].data).unwrap();
        assert_eq!(v["state"]["rhythm"], "Sinusal");
    }

    #[test]
    fn parse_multiline_data() {
        let mut parser = SseParser::new();
        let chunk = "event: state\ndata: {\ndata:   \"state\": {\ndata:     \"rhythm\": \"Sinusal\"\ndata:   }\ndata: }\n\n";
        let events = parser.feed_str(chunk);
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].event, "state");
        let v: serde_json::Value = serde_json::from_str(&events[0].data).unwrap();
        assert_eq!(v["state"]["rhythm"], "Sinusal");
    }

    #[test]
    fn parse_split_chunk() {
        let mut parser = SseParser::new();
        // First half: incomplete frame
        let ev1 = parser.feed_str("event: state\ndata: {\"state\":{\"rhythm\":\"");
        assert!(ev1.is_empty(), "incomplete frame must not emit");
        // Second half completes the frame
        let ev2 = parser.feed_str("Fv\"}}\n\n");
        assert_eq!(ev2.len(), 1);
        assert_eq!(ev2[0].event, "state");
        let v: serde_json::Value = serde_json::from_str(&ev2[0].data).unwrap();
        assert_eq!(v["state"]["rhythm"], "Fv");
    }

    #[test]
    fn unknown_event_is_ignored() {
        let mut parser = SseParser::new();
        let events = parser.feed_str("event: unknownThing\ndata: {\"foo\":1}\n\n");
        assert!(events.is_empty(), "unknown event must be ignored");
        // A known event after must still parse.
        let events2 = parser.feed_str("event: error\ndata: {\"message\":\"oops\"}\n\n");
        assert_eq!(events2.len(), 1);
        assert_eq!(events2[0].event, "error");
    }

    #[test]
    fn multibyte_utf8_split_across_chunks_is_not_corrupted() {
        // "ó" is U+00F3, encoded as UTF-8 bytes [0xC3, 0xB3].
        let payload = r#"{"message":"conexión"}"#;
        let frame = format!("event: error\ndata: {payload}\n\n");
        let bytes = frame.as_bytes();
        // Split exactly inside the 'ó' (bytes C3 B3) to simulate a chunk boundary.
        let split_at = frame.find('ó').expect("contains ó") + 1; // between 0xC3 and 0xB3
        assert_eq!(bytes[split_at - 1], 0xC3);
        assert_eq!(bytes[split_at], 0xB3);

        let mut parser = SseParser::new();
        let ev1 = parser.feed(&bytes[..split_at]);
        assert!(ev1.is_empty(), "incomplete split frame must not emit");
        let ev2 = parser.feed(&bytes[split_at..]);
        assert_eq!(ev2.len(), 1);
        assert_eq!(ev2[0].event, "error");
        let v: serde_json::Value = serde_json::from_str(&ev2[0].data).unwrap();
        assert_eq!(v["message"], "conexión");
    }

    #[test]
    fn finish_flushes_frame_without_trailing_blank_line() {
        let mut parser = SseParser::new();
        let ev = parser.feed_str("event: error\ndata: {\"message\":\"eof\"}");
        assert!(ev.is_empty(), "no blank line yet");
        let flushed = parser.finish();
        assert_eq!(flushed.len(), 1);
        assert_eq!(flushed[0].event, "error");
        let v: serde_json::Value = serde_json::from_str(&flushed[0].data).unwrap();
        assert_eq!(v["message"], "eof");
    }

    #[test]
    fn backoff_doubles_and_caps_at_30s() {
        let mut b = ExponentialBackoff::default_firmware();
        assert_eq!(b.next_delay(), Duration::from_millis(500));
        assert_eq!(b.next_delay(), Duration::from_secs(1));
        assert_eq!(b.next_delay(), Duration::from_secs(2));
        assert_eq!(b.next_delay(), Duration::from_secs(4));
        assert_eq!(b.next_delay(), Duration::from_secs(8));
        assert_eq!(b.next_delay(), Duration::from_secs(16));
        assert_eq!(b.next_delay(), Duration::from_secs(30)); // capped
        assert_eq!(b.next_delay(), Duration::from_secs(30)); // stays capped
        b.reset();
        assert_eq!(b.next_delay(), Duration::from_millis(500));
    }
}
