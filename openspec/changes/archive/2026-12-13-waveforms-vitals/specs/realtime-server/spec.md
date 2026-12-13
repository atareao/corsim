# Spec Delta: realtime-server

## MODIFIED Requirements

### Requirement: Wave streaming
The server SHALL drive a per-room simulation tick and stream `WaveChunk` events at a steady rate, where each chunk carries the three monitoring signals — `ecg`, `pleth` (SpO2) and `resp` — aligned by `start_tick` and `sample_rate_hz`.

#### Scenario: Chunks flowing
- **WHEN** una sala tiene al menos un suscriptor y el motor avanza
- **THEN** los suscriptores reciben `WaveChunk` con muestras periódicas de ECG, Plet y Resp

#### Scenario: Signals aligned within a chunk
- **WHEN** se recibe un `WaveChunk`
- **THEN** `ecg`, `pleth` y `resp` tienen la misma longitud y comparten `start_tick` y `sample_rate_hz`

## ADDED Requirements

### Requirement: Vitals in broadcast state
The broadcast `State` event SHALL include the clinical vitals `spo2_percent` and `resp_rpm` alongside the existing `hr_ppm`, consistent with the engine snapshot.

#### Scenario: Vitals broadcast
- **WHEN** el servidor difunde un `State` de la sala
- **THEN** el estado incluye `hr_ppm`, `spo2_percent` y `resp_rpm` coherentes con la simulación
