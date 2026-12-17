# clinical-logic Specification

## Purpose
Domain logic for the three therapy modes (DEA, Manual, Pacer) — state machines, clinical rules, audio events, and pacing simulation — implemented in the simulation core and exposed via the realtime server.

## Requirements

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
The engine SHALL support manual defibrillation with selectable energy (complete D30 manual ladder: 1,2,3,4,5,6,7,8,9,10,15,20,25,30,50,70,100,120,150,170,200,300,360 J — 23 steps per operator manual section A.7), charge state machine (`Idle` → `Charging` → `Charged` → `Armed` → `Idle` post-shock), simulated impedance (default 51 Ω, external range 25–300 Ω), and a `Sync` boolean. When `Sync` is true, the engine SHALL mark R-waves on the ECG buffer and a shock SHALL only discharge on the next R-wave (cardioversion); when false, shock discharges immediately (defibrillation).

#### Scenario: Manual energy selection within ladder
- **WHEN** se fija energía manual a un valor de la escalera D30 completa (1–360 J, 23 escalones)
- **THEN** el motor la acepta y queda como energía seleccionada

#### Scenario: Energy off ladder rejected
- **WHEN** se fija energía manual a un valor fuera de la escalera (p. ej. 0, 11, 16, 400)
- **THEN** el motor la rechaza con `EnergyOutOfRange`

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

### Requirement: Alarm limits as domain constants
The engine SHALL expose the domain alarm limits as constants: heart rate 120/50, SpO2 90–100, and respiration 30/8. These are the single source of truth; the server broadcasts them to clients.

#### Scenario: Limits available including SpO2
- **WHEN** se consultan los límites de alarma del motor
- **THEN** devuelve FC 120/50, SpO2 90–100, Resp 30/8
