# simulation-core Specification

## Purpose
TBD - created by archiving change simulation-core. Update Purpose after archive.

## Requirements

### Requirement: Rhythm classification
The engine SHALL classify each rhythm as shockable or non-shockable, where only FV (fibrilación ventricular) and TV (taquicardia ventricular) are shockable.

#### Scenario: Shockable rhythms
- **WHEN** el ritmo es FV o TV
- **THEN** el motor lo marca como desfibrilable

#### Scenario: Non-shockable rhythms
- **WHEN** el ritmo es Sinusal, Asistolia o PEA
- **THEN** el motor lo marca como no desfibrilable

### Requirement: Deterministic tick
The engine SHALL advance only through an explicit fixed timestep, and the same sequence of inputs SHALL always produce the same outputs (no unseeded randomness).

#### Scenario: Reproducible output
- **WHEN** se ejecutan dos motores idénticos con la misma secuencia de comandos y ticks
- **THEN** producen exactamente las mismas muestras de onda

### Requirement: ECG waveform generation
The engine SHALL generate a bounded ECG sample for a given rhythm and time, producing an organized waveform for Sinusal/TV/PEA and a flat line for Asistolia.

#### Scenario: Asystole is flat
- **WHEN** el ritmo es Asistolia y se pide un buffer de ECG
- **THEN** todas las muestras son ~0 (línea plana dentro de tolerancia)

#### Scenario: Organized rhythms are non-flat
- **WHEN** el ritmo es Sinusal y se pide un buffer de ECG de al menos un ciclo
- **THEN** el buffer contiene una onda periódica acotada (amplitud dentro de un rango definido) y no es constante

### Requirement: PEA has organized rhythm without pulse
The engine SHALL model PEA as an organized electrical rhythm with no palpable pulse flag.

#### Scenario: PEA electrical activity
- **WHEN** el ritmo es PEA
- **THEN** el ECG es organizado y el flag de pulso es falso

### Requirement: Shock transition
The engine SHALL change the rhythm when a valid shock is delivered: a shockable rhythm SHALL transition to Sinusal; a non-shockable rhythm SHALL be unchanged.

#### Scenario: Shock on shockable rhythm
- **WHEN** se aplica una descarga válida sobre FV o TV
- **THEN** el ritmo pasa a Sinusal

#### Scenario: Shock on non-shockable rhythm
- **WHEN** se aplica una descarga sobre Asistolia
- **THEN** el ritmo permanece Asistolia

### Requirement: Charge and discharge state machine
The engine SHALL model energy charge as `Idle → Charging → Charged → Idle`, allow manual energy only within 1..360 J, and SHALL accept a shock only when `Charged`.

#### Scenario: Energy bounds
- **WHEN** se intenta fijar una energía fuera de 1..360 J
- **THEN** el motor la rechaza o la limita al rango válido

#### Scenario: Shock requires charged state
- **WHEN** se intenta descargar sin estar en estado `Charged`
- **THEN** la descarga es rechazada y el estado no cambia

#### Scenario: Full charge cycle
- **WHEN** se inicia la carga y transcurre el tiempo de carga
- **THEN** el estado pasa por `Charging` hasta `Charged`

### Requirement: Paddles dual-button rule
When the therapy source is `Palas`, the engine SHALL require both paddle discharge buttons to deliver a shock and SHALL reject a shock from the front button.

#### Scenario: Paddles require both buttons
- **WHEN** la fuente es `Palas` y solo se activa un botón de pala
- **THEN** la descarga es rechazada

#### Scenario: Paddles with both buttons
- **WHEN** la fuente es `Palas` y se activan ambos botones de pala estando `Charged`
- **THEN** la descarga se aplica

### Requirement: Pacing
The engine SHALL model a pacer with fixed and demand modes, a default rate of 70 ppm and a default output of 30 mA, where demand mode only paces below the programmed rate.

#### Scenario: Pacer defaults
- **WHEN** se crea el marcapasos por defecto
- **THEN** la frecuencia es 70 ppm y la salida es 30 mA

#### Scenario: Demand mode paces below rate
- **WHEN** el modo es Demanda y la frecuencia del paciente es inferior a la programada
- **THEN** el marcapasos estimula; si es igual o superior, no estimula

### Requirement: Alarm limits
The engine SHALL expose the domain alarm limits as constants: heart rate 120/50 and respiration 30/8.

#### Scenario: Limits available
- **WHEN** se consultan los límites de alarma del motor
- **THEN** devuelve FC 120/50 y Resp 30/8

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
