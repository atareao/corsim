# Spec Delta: realtime-server

## ADDED Requirements

### Requirement: Therapy state broadcast
The server SHALL include the active therapy mode and its mode-specific state in every `State` broadcast: `therapyMode` (`Dea`|`Manual`|`Pacer`), `deaState` (state, energy, shockCount), `manualState` (energy, chargeState, impedance, sync), `pacerState` (mode, rate, output, capture, ecgElectrodesWarning).

#### Scenario: State includes DEA state
- **WHEN** sala en modo DEA y se difunde `State`
- **THEN** `therapyMode == "Dea"` y `deaState` presente con estado actual y energía

#### Scenario: State includes Manual state with sync
- **WHEN** sala en modo Manual y `Sync == true`
- **THEN** `manualState.sync == true` y `chargeState` refleja `Idle/Charging/Charged/Armed`

#### Scenario: State includes Pacer state
- **WHEN** sala en modo Pacer
- **THEN** `pacerState` incluye `mode`, `rate`, `output`, `capture`, `ecgElectrodesWarning`

### Requirement: Alarm limits broadcast
The server SHALL broadcast alarm limits once per session join (or on change) via a dedicated `ServerEvent::AlarmLimits` (or embedded in `State`) so the frontend never hardcodes limits. Limits: HR 120/50, SpO2 90–100, Resp 30/8.

#### Scenario: Limits received on join
- **WHEN** cliente se suscribe al stream
- **THEN** recibe `AlarmLimits` con HR/SpO2/Resp min/max antes del primer `State`

### Requirement: Real-time alarm generation
The server SHALL evaluate vitals against limits on each tick and broadcast `Alarm` events (or include `alarms` array in `State`) with `{ channel, severity: "critical"|"warning", message }`. Critical: HR>120 or <50, SpO2<90 (or 0), Resp>30 or <8. Warning: HR near limits.

#### Scenario: Critical HR alarm broadcast
- **WHEN** `hrPpm > 120` en tick
- **THEN** `State` incluye alarma `{ channel: "hr", severity: "critical", message: "FC alta" }`

#### Scenario: SpO2 zero alarm
- **WHEN** `spo2Percent == 0` (no medible)
- **THEN** alarma crítica SpO2

### Requirement: Therapy commands
The server SHALL accept and apply new `ClientCommand` variants: `SetTherapyMode`, `DeaAction` (StartAnalysis, Cancel), `ManualAction` (Charge, Shock, SetSync), `PacerAction` (SetMode, SetRate, SetOutput), plus existing `SetEnergy`, `Charge`, `Shock`. Commands SHALL be validated (e.g., Shock only when `Armed`; Pacer params in range).

#### Scenario: SetTherapyMode switches tab
- **WHEN** cliente envía `SetTherapyMode { mode: "Manual" }`
- **THEN** sala cambia a Manual, `State` refleja `therapyMode == "Manual"`

#### Scenario: Manual Charge only when Idle
- **WHEN** `Charge` con `chargeState == Idle`
- **THEN** transición a `Charging`; si ya cargando, ignorado

#### Scenario: Shock only when Armed
- **WHEN** `Shock` con `chargeState != Armed`
- **THEN** comando rechazado (`Error`), estado no cambia

#### Scenario: Pacer params validated
- **WHEN** `PacerAction { rate: 200 }` (fuera de 40–170)
- **THEN** rechazado; rate sin cambios

## MODIFIED Requirements

### Requirement: Command evaluation
The server SHALL apply valid `ClientCommand`s received via `POST /api/session/{id}/command` to the room engine and broadcast the resulting `State`; invalid commands SHALL produce an error result without changing state. **Extended**: new therapy command variants, validation rules.

#### Scenario: Valid command changes state
- **WHEN** un cliente hace `POST /api/session/{id}/command` con `SetEnergy { joules }` dentro de rango
- **THEN** la respuesta es un `State` con la nueva energía y el mismo se difunde a la sala

#### Scenario: Invalid command rejected
- **WHEN** un cliente envía una energía fuera de rango
- **THEN** la respuesta es un `Error` y el estado no cambia

#### Scenario: Command requires existing session
- **WHEN** se envía un comando a una sesión inexistente
- **THEN** el servidor responde `404` y no crea la sala

#### Scenario: Therapy command changes state
- **WHEN** `POST /api/session/{id}/command` con `DeaAction { type: "StartAnalysis" }`
- **THEN** respuesta `State` con `deaState.analyzing == true`

### Requirement: Event logging
The server SHALL persist logged events to the room session and broadcast a `LogAppended` event. **Extended**: log therapy actions (DEA shock, Manual charge/shock, Pacer start/stop) with joules/mode.

#### Scenario: Drug logged
- **WHEN** un cliente envía `LogEvent { kind: adrenaline }`
- **THEN** el evento se guarda en la sesión y se difunde `LogAppended` a la sala

#### Scenario: Manual shock logged
- **WHEN** descarga Manual ejecutada
- **THEN** `LogAppended` con `{ kind: "shock", joules, mode: "Manual", sync }`

### Requirement: Summary export
The server SHALL expose `GET /api/sessions/{id}/summary` returning the ordered rescue summary as JSON. **Extended**: summary includes therapy mode transitions, each shock with joules/mode/sync, pacer periods.

#### Scenario: Summary returned
- **WHEN** se pide el resumen de una sesión con eventos
- **THEN** responde `200` con el timeline ordenado (incluye descargas con julios y modo)

#### Scenario: Summary includes therapy timeline
- **WHEN** se pide resumen de sesión con terapia
- **THEN** timeline ordenado con modo, descargas (J, modo, sync), pacer (rate, output, duración)
