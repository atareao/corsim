# Spec Delta: simulation-core

## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Alarm limits
The engine SHALL expose the domain alarm limits as constants: heart rate 120/50, SpO2 90–100, and respiration 30/8.

#### Scenario: Limits available
- **WHEN** se consultan los límites de alarma del motor
- **THEN** devuelve FC 120/50 y Resp 30/8

#### Scenario: Limits available including SpO2
- **WHEN** se consultan los límites de alarma del motor
- **THEN** devuelve FC 120/50, SpO2 90–100, Resp 30/8
