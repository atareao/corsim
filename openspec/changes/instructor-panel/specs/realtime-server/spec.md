# Spec Delta: realtime-server

## ADDED Requirements

### Requirement: Impedance command
The server SHALL accept `ClientCommand::SetImpedance { ohm }` (range 0..=300 Ω; `0` = open circuit / bad contact) and apply it to the room Manual engine, broadcasting the resulting `State`. The command SHALL be **instructor-only**: with role `monitor` the server SHALL reply with `Error` and leave the state unchanged. Out-of-range values SHALL be rejected with `Error` without mutating state.

#### Scenario: Instructor sets impedance
- **WHEN** un cliente con rol `instructor` envía `SetImpedance { ohm: 250 }`
- **THEN** la respuesta es un `State` con `manualState.impedanceOhm == 250`, difundido a la sala

#### Scenario: Monitor cannot set impedance
- **WHEN** un cliente con rol `monitor` envía `SetImpedance`
- **THEN** recibe un `Error` y la impedancia no cambia

#### Scenario: Out-of-range impedance rejected
- **WHEN** se envía `SetImpedance { ohm: 500 }`
- **THEN** la respuesta es un `Error` y el estado no cambia
