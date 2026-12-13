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
The server SHALL apply valid `ClientCommand`s received via `POST /api/session/{id}/command` to the room engine and broadcast the resulting `State`; invalid commands SHALL produce an error result without changing state.

#### Scenario: Valid command changes state
- **WHEN** un cliente hace `POST /api/session/{id}/command` con `SetEnergy { joules }` dentro de rango
- **THEN** la respuesta es un `State` con la nueva energía y el mismo se difunde a la sala

#### Scenario: Invalid command rejected
- **WHEN** un cliente envía una energía fuera de rango
- **THEN** la respuesta es un `Error` y el estado no cambia

#### Scenario: Command requires existing session
- **WHEN** se envía un comando a una sesión inexistente
- **THEN** el servidor responde `404` y no crea la sala

### Requirement: Role-restricted commands
The server SHALL reject instructor-only commands (`SetRhythm`, `SetAccessory`) sent with the `monitor` role.

#### Scenario: Monitor cannot change rhythm
- **WHEN** un cliente con rol `monitor` envía `SetRhythm`
- **THEN** recibe un `Error` y el ritmo no cambia

#### Scenario: Instructor can change rhythm
- **WHEN** un cliente con rol `instructor` envía `SetRhythm`
- **THEN** el ritmo de la sala cambia y se difunde en el `State`

### Requirement: Event logging
The server SHALL persist logged events to the room session and broadcast a `LogAppended` event.

#### Scenario: Drug logged
- **WHEN** un cliente envía `LogEvent { kind: adrenaline }`
- **THEN** el evento se guarda en la sesión y se difunde `LogAppended` a la sala

### Requirement: Summary export
The server SHALL expose `GET /api/sessions/{id}/summary` returning the ordered rescue summary as JSON.

#### Scenario: Summary returned
- **WHEN** se pide el resumen de una sesión con eventos
- **THEN** responde `200` con el timeline ordenado (incluye descargas con julios y modo)

### Requirement: Vitals in broadcast state
The broadcast `State` event SHALL include the clinical vitals `spo2_percent` and `resp_rpm` alongside the existing `hr_ppm`, consistent with the engine snapshot.

#### Scenario: Vitals broadcast
- **WHEN** el servidor difunde un `State` de la sala
- **THEN** el estado incluye `hr_ppm`, `spo2_percent` y `resp_rpm` coherentes con la simulación
