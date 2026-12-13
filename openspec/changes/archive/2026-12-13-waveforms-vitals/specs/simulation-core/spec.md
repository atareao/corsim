# Spec Delta: simulation-core

## ADDED Requirements

### Requirement: Plethysmography waveform generation
The engine SHALL generate a bounded plethysmography (SpO2/Plet) sample for a given rhythm and time, producing an organized pulsatile waveform only for perfusing rhythms — those with a palpable pulse per `Rhythm::has_pulse()` (i.e. Sinusal) — and a flat line for every non-perfusing rhythm (Asistolia, FV, TV, PEA).

#### Scenario: Organized pulse produces periodic pleth
- **WHEN** el ritmo es Sinusal y se pide un buffer de pletismografía de al menos un ciclo
- **THEN** el buffer es periódico, acotado y no constante

#### Scenario: Non-perfusing rhythms are flat
- **WHEN** el ritmo es Asistolia, FV, TV o PEA (sin pulso) y se pide un buffer de pletismografía
- **THEN** todas las muestras son ~0 (línea plana dentro de tolerancia)

### Requirement: Respiration waveform generation
The engine SHALL generate a bounded respiration (Resp) sample for a given time, producing a slow periodic waveform when the rhythm is perfusing and a flat line otherwise; its rate SHALL be clearly lower than the cardiac rate.

#### Scenario: Respiration is periodic and slow
- **WHEN** el ritmo es Sinusal y se pide un buffer de respiración de al menos un ciclo
- **THEN** el buffer es periódico, acotado y de frecuencia respiratoria inferior a la cardiaca

#### Scenario: Non-perfusing rhythm is flat
- **WHEN** el ritmo no perfunde (Asistolia, FV, TV o PEA)
- **THEN** el buffer de respiración es plano (~0)

### Requirement: Clinical vitals snapshot
The engine SHALL expose a vitals snapshot with `spo2_percent` (90–100 for perfusing rhythms, 0 = no medible otherwise) and `resp_rpm` (> 0 for perfusing rhythms, 0 otherwise), consistent with `Rhythm::has_pulse()`.

#### Scenario: Sinus vitals
- **WHEN** el ritmo es Sinusal
- **THEN** el snapshot informa de una SpO2 dentro de 90–100 % y una frecuencia respiratoria positiva

#### Scenario: Non-perfusing vitales
- **WHEN** el ritmo es Asistolia, FV, TV o PEA (sin pulso)
- **THEN** la SpO2 no es medible (0) y la frecuencia respiratoria es 0, coherente con la ausencia de pulso

### Requirement: Deterministic perfusing signals
The new signal buffers and the vitals snapshot SHALL be pure functions of the engine state: they SHALL NOT advance simulation time and SHALL be reproducible across identical engines.

#### Scenario: Pure functions do not advance time
- **WHEN** se solicitan `pleth_buffer`/`resp_buffer`/`vitals` sobre un motor
- **THEN** `time_ticks` no cambia y dos motores idénticos producen exactamente los mismos buffers
