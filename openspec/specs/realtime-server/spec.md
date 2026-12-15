# realtime-server Specification

## Purpose
TBD - created by archiving change realtime-server. Update Purpose after archive.

## Requirements

### Requirement: Health endpoint
The server SHALL expose `GET /health` returning `200 OK` with body `ok`.

#### Scenario: Health responds
- **WHEN** se pide `GET /health`
- **THEN** responde `200 OK` con cuerpo `ok`

### Requirement: Static SPA serving
The server SHALL serve the built SPA from a configurable directory and fall back to `index.html` for unknown client routes.

#### Scenario: SPA fallback
- **WHEN** se pide una ruta de cliente desconocida (p. ej. `/instructor`)
- **THEN** el servidor devuelve el `index.html` del SPA con `200 OK`

### Requirement: Create session over HTTP
The server SHALL create a session with `POST /api/sessions` and return its id.

#### Scenario: Session created
- **WHEN** se hace `POST /api/sessions`
- **THEN** responde `201`/`200` con un id de sesión no vacío y la sesión queda persistida

### Requirement: Join room stream via SSE
The server SHALL accept an SSE subscription at `GET /api/session/{id}/stream?role=monitor|instructor`, responding with `Content-Type: text/event-stream`, and SHALL reject a subscription to a session that does not exist without creating a room.

#### Scenario: Valid subscription
- **WHEN** existe la sesión y un cliente se suscribe a `/api/session/{id}/stream?role=monitor`
- **THEN** la respuesta es `text/event-stream` y el cliente empieza a recibir `ServerEvent`s

#### Scenario: Unknown session rejected
- **WHEN** un cliente se suscribe a una sesión inexistente
- **THEN** el servidor responde `404` y no crea la sala

### Requirement: Named SSE events
Each SSE message SHALL carry an `event:` field naming the event kind in lowercase (`state`, `wave`, `log`, `error`) and a `data:` field with the `ServerEvent` as JSON.

#### Scenario: Wave chunk is a named event
- **WHEN** el servidor emite un `WaveChunk` a una sala con suscriptores
- **THEN** el mensaje SSE usa `event: wave` y `data:` con el `WaveChunk` en JSON

#### Scenario: State is a named event
- **WHEN** el servidor difunde un cambio de estado
- **THEN** el mensaje SSE usa `event: state` y `data:` con el `State` en JSON

### Requirement: Consistent in-room broadcast
The server SHALL make all subscribers of the same room receive the same ordered stream of events.

#### Scenario: Two subscribers share the stream
- **WHEN** un `monitor` y un `instructor` están suscritos a la misma sala
- **THEN** ambos reciben los mismos `State`/`WaveChunk` para cada tick

### Requirement: Wave streaming
The server SHALL drive a per-room simulation tick and stream `WaveChunk` events at a steady rate, where each chunk carries the three monitoring signals — `ecg`, `pleth` (SpO2) and `resp` — aligned by `start_tick` and `sample_rate_hz`.

#### Scenario: Chunks flowing
- **WHEN** una sala tiene al menos un suscriptor y el motor avanza
- **THEN** los suscriptores reciben `WaveChunk` con muestras periódicas de ECG, Plet y Resp

#### Scenario: Signals aligned within a chunk
- **WHEN** se recibe un `WaveChunk`
- **THEN** `ecg`, `pleth` y `resp` tienen la misma longitud y comparten `start_tick` y `sample_rate_hz`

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

### Requirement: Role-restricted commands
The server SHALL reject instructor-only commands (`SetRhythm`, `SetAccessory`) sent with the `monitor` role.

#### Scenario: Monitor cannot change rhythm
- **WHEN** un cliente con rol `monitor` envía `SetRhythm`
- **THEN** recibe un `Error` y el ritmo no cambia

#### Scenario: Instructor can change rhythm
- **WHEN** un cliente con rol `instructor` envía `SetRhythm`
- **THEN** el ritmo de la sala cambia y se difunde en el `State`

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

### Requirement: Vitals in broadcast state
The broadcast `State` event SHALL include the clinical vitals `spo2_percent` and `resp_rpm` alongside the existing `hr_ppm`, consistent with the engine snapshot.

#### Scenario: Vitals broadcast
- **WHEN** el servidor difunde un `State` de la sala
- **THEN** el estado incluye `hr_ppm`, `spo2_percent` y `resp_rpm` coherentes con la simulación

### Requirement: Patient profile in room state
El servidor SHALL incluir el perfil de paciente activo (`Adult`|`Pediatric`|`Neonate`) en el `State` difundido y SHALL aceptar un comando para cambiarlo. Al cambiarlo, el motor SHALL recalcular la energía por defecto según la categoría y el estado SYNC vigente.

#### Scenario: Profile in broadcast state
- **WHEN** el cliente recibe un `State`
- **THEN** incluye el perfil de paciente activo (`Adult`/`Pediatric`/`Neonate`)

#### Scenario: Command changes profile
- **WHEN** el cliente envía el comando de cambio de perfil de paciente
- **THEN** el servidor lo aplica al motor, recalcula la energía por defecto de esa categoría y lo refleja en el `State`
