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
The engine SHALL model energy charge as `Idle → Charging → Charged → Idle`, allow manual energy only within 1..360 J, and SHALL accept a shock only when `Charged`. **Extended**: charge timing per D30 spec; `Armed` sub-state for Shock button flash; sync cardioversion path.

#### Scenario: Energy bounds
- **WHEN** se intenta fijar una energía fuera de 1..360 J
- **THEN** el motor la rechaza o la limita al rango válido

#### Scenario: Shock requires charged state
- **WHEN** se intenta descargar sin estar en estado `Charged`
- **THEN** la descarga es rechazada y el estado no cambia

#### Scenario: Full charge cycle
- **WHEN** se inicia la carga y transcurre el tiempo de carga
- **THEN** el estado pasa por `Charging` hasta `Charged`

#### Scenario: Full charge cycle with Armed
- **WHEN** se inicia la carga y transcurre el tiempo de carga
- **THEN** el estado pasa por `Charging` → `Charged` → `Armed` (Shock flash) → `Idle` post-shock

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
The engine SHALL expose the domain alarm limits as constants: heart rate 120/50, SpO2 90–100, and respiration 30/8.

#### Scenario: Limits available
- **WHEN** se consultan los límites de alarma del motor
- **THEN** devuelve FC 120/50 y Resp 30/8

#### Scenario: Limits available including SpO2
- **WHEN** se consultan los límites de alarma del motor
- **THEN** devuelve FC 120/50, SpO2 90–100, Resp 30/8

### Requirement: DEA state machine
The engine SHALL implement a DEA (AED) state machine with states: `Idle` → `PadsConnect` → `Analyzing` → `ShockAdvised` | `NoShockAdvised` → `Charging` → `Armed` → `Delivered` | `Cancelled`, driven by rhythm analysis and user actions. Only shockable rhythms (FV, TV) transition to `ShockAdvised`; non-shockable (Asistolia, PEA) transition to `NoShockAdvised`. Energy for shock is determined by rhythm (FV/TV → 200 J biphasic). A shock counter SHALL increment on each delivered shock.

#### Scenario: DEA analyzes and advises shock on VF
- **WHEN** ritmo es FV y DEA entra en `Analyzing`
- **THEN** transiciona a `ShockAdvised` con energía 200 J y contador descargas listo

#### Scenario: DEA advises no shock on Asystole
- **WHEN** ritmo es Asistolia y DEA entra en `Analyzing`
- **THEN** transiciona a `NoShockAdvised` (sin carga)

#### Scenario: DEA shock delivered increments counter
- **WHEN** DEA en `Armed` y se confirma descarga
- **THEN** estado pasa a `Delivered`, contador de descargas +1, ritmo pasa a Sinusal

### Requirement: Manual defibrillation with sync
The engine SHALL support manual defibrillation with selectable energy (standard D30 ladder: 2,3,5,7,10,20,30,50,70,100,150,200,360 J), charge state machine (`Idle` → `Charging` → `Charged` → `Armed` → `Idle` post-shock), simulated impedance (default 51 Ω), and a `Sync` boolean. When `Sync` is true, the engine SHALL mark R-waves on the ECG buffer and a shock SHALL only discharge on the next R-wave (cardioversion); when false, shock discharges immediately (defibrillation).

#### Scenario: Manual energy selection within ladder
- **WHEN** se fija energía manual a un valor de la escalera D30
- **THEN** el motor la acepta y queda como energía seleccionada

#### Scenario: Sync mode marks R-waves
- **WHEN** `Sync == true` y ritmo es Sinusal
- **THEN** el buffer ECG incluye marcas de onda R en las posiciones correspondientes

#### Scenario: Synced shock waits for R-wave
- **WHEN** `Sync == true`, energía cargada (`Charged`/`Armed`) y se ordena shock
- **THEN** la descarga se ejecuta en la siguiente onda R (no inmediata)

#### Scenario: Unsynced shock immediate
- **WHEN** `Sync == false`, energía cargada y se ordena shock
- **THEN** la descarga se ejecuta inmediatamente

### Requirement: Pacer fixed and demand modes
The engine SHALL model a transcutaneous pacer with modes `Fixed` and `Demand`, programmable rate (40–170 ppm, default 70) and output (0–200 mA, default 30). In `Demand` mode, pacing SHALL only occur when the intrinsic rate is below the programmed rate. The engine SHALL generate pacing spikes on the ECG buffer when output exceeds a capture threshold (simulated). An ECG-electrodes warning SHALL be active when the accessory is not `Elect`.

#### Scenario: Pacer defaults
- **WHEN** se inicializa el marcapasos
- **THEN** modo `Demand`, rate 70 ppm, output 30 mA

#### Scenario: Demand mode inhibits above rate
- **WHEN** modo `Demand`, rate programado 70, ritmo intrínseco Sinusal 80 ppm
- **THEN** no se generan spikes de marcapaso

#### Scenario: Fixed mode paces at rate
- **WHEN** modo `Fixed`, rate 70 ppm
- **THEN** spikes generados a 70 ppm independientemente del ritmo intrínseco

#### Scenario: ECG electrodes warning
- **WHEN** accesorio ≠ `Elect` y marcapasos activo
- **THEN** aviso `Electrodos ECG requeridos` activo

### Requirement: Paddles dual-button rule enforced
When the therapy source is `Palas`, the engine SHALL require both paddle discharge buttons to be pressed simultaneously to deliver a shock; the front-panel Shock button SHALL be ignored in this mode.

#### Scenario: Paddles single button rejected
- **WHEN** fuente `Palas`, estado `Charged`/`Armed`, solo un botón de pala pulsado
- **THEN** descarga rechazada, estado no cambia

#### Scenario: Paddles both buttons accepted
- **WHEN** fuente `Palas`, estado `Charged`/`Armed`, ambos botones de pala pulsados
- **THEN** descarga aplicada, transición a `Delivered`

### Requirement: Audio events
The engine SHALL emit audio event markers: `ChargeTone` (ascending, during `Charging` state) and `ShockDelivered` (beep, on shock delivery). These are event markers only; synthesis is a frontend concern.

#### Scenario: ChargeTone during charging
- **WHEN** motor entra en `Charging` (DEA o Manual)
- **THEN** emite `AudioEvent::ChargeTone` cada tick hasta `Charged`

#### Scenario: ShockDelivered beep
- **WHEN** se ejecuta una descarga (DEA o Manual)
- **THEN** emite `AudioEvent::ShockDelivered`

### Requirement: Configurable impedance
El motor Manual SHALL exponer la impedancia del paciente como un valor **configurable** (por defecto 51 Ω) dentro del rango válido 0..=300 Ω, y SHALL rechazar valores fuera de rango sin modificar el estado. El valor `0` representa circuito abierto (mal contacto).

#### Scenario: Set valid impedance
- **WHEN** se llama a `set_impedance(250)` en el motor Manual
- **THEN** el estado pasa a `impedance_ohm == 250`

#### Scenario: Reject out-of-range impedance
- **WHEN** se llama a `set_impedance(400)`
- **THEN** devuelve error y `impedance_ohm` conserva el valor anterior

#### Scenario: Default impedance
- **WHEN** se crea un motor Manual nuevo
- **THEN** `impedance_ohm == 51`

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

### Requirement: Manual defibrillation energy ladder
El motor SHALL exponer una única escalera de energía para la desfibrilación manual con los valores `{10, 15, 20, 25, 30, 50, 70, 100, 120, 150, 170, 200, 300, 360}` J y un máximo de 360 J, idéntica a la del equipo (manual §6.x/§22.7.2.2). Cualquier valor fuera de rango SHALL rechazarse con `EnergyOutOfRange`.

#### Scenario: Escalera correcta
- **WHEN** se consultan los escalones de energía disponibles
- **THEN** son `{10,15,20,25,30,50,70,100,120,150,170,200,300,360}` J (sin 2,3,5,7 y sin duplicar 200)

#### Scenario: Máximo 360 J
- **WHEN** se intenta seleccionar una energía mayor que 360 J
- **THEN** la operación se rechaza con `EnergyOutOfRange`

### Requirement: Category-based default energy
La energía por defecto de la desfibrilación manual SHALL depender de la categoría de paciente y del modo: Adulto 200 J, Pediátrico 100 J, Adulto en SYNC 120 J y Pediátrico en SYNC 25 J (manual §22.7.2.2). Al cambiar la categoría de paciente, la energía por defecto SHALL recalcularse.

#### Scenario: Adulto sin SYNC
- **WHEN** la categoría es Adulto y SYNC está inactivo
- **THEN** la energía por defecto es 200 J

#### Scenario: Pediátrico sin SYNC
- **WHEN** la categoría es Pediátrico y SYNC está inactivo
- **THEN** la energía por defecto es 100 J

#### Scenario: Adulto en SYNC
- **WHEN** la categoría es Adulto y SYNC está activo
- **THEN** la energía por defecto es 120 J

#### Scenario: Cambio de categoría
- **WHEN** cambia la categoría de paciente
- **THEN** la energía por defecto se actualiza al valor de la nueva categoría

### Requirement: Pacer default mode and ranges
El modo de marcapasos por defecto SHALL ser **Demanda** (manual §22.7.2.3). La frecuencia SHALL abarcar 30–210 ppm (defecto 70) y la salida 0–200 mA (defecto 30), con un paso de salida de 5 mA.

#### Scenario: Modo por defecto
- **WHEN** se accede al modo Marcap
- **THEN** el modo activo es Demanda

#### Scenario: Rango de frecuencia
- **WHEN** se ajusta la frecuencia del marcap
- **THEN** el rango permitido es 30–210 ppm y el defecto 70 ppm

#### Scenario: Rango y paso de salida
- **WHEN** se ajusta la salida del marcap
- **THEN** el rango es 0–200 mA, el defecto 30 mA y el paso 5 mA

### Requirement: Patient category Neonate
Las categorías de paciente SHALL ser tres — `Adult`, `Pediatric` y `Neonate` — como en el equipo (manual §3.6.1). La categoría `Neonate` SHALL aplicar su propia energía por defecto y sus límites de alarma.

#### Scenario: Tres categorías disponibles
- **WHEN** se consultan las categorías de paciente
- **THEN** están disponibles Adult, Pediatric y Neonate

#### Scenario: Neonate aplica sus parámetros
- **WHEN** la categoría es Neonate
- **THEN** la energía por defecto y los límites de alarma corresponden a la configuración Neonate del equipo
