# Spec Delta: realtime-server

## ADDED Requirements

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

### Requirement: Join room via WebSocket
The server SHALL accept a WebSocket at `/ws/session/{id}` with a `role` of `monitor` or `instructor`, and SHALL reject a connection to a session that does not exist.

#### Scenario: Valid join
- **WHEN** existe la sesión y un cliente se conecta a `/ws/session/{id}?role=monitor`
- **THEN** el WebSocket se establece y el cliente empieza a recibir eventos

#### Scenario: Unknown session rejected
- **WHEN** un cliente se conecta a una sesión inexistente
- **THEN** el servidor rechaza/cierra la conexión y no crea la sala

### Requirement: Consistent in-room broadcast
The server SHALL make all clients of the same room receive the same ordered stream of events.

#### Scenario: Two clients share the stream
- **WHEN** un `monitor` y un `instructor` están en la misma sala
- **THEN** ambos reciben los mismos `State`/`WaveChunk` para cada tick

### Requirement: Wave streaming
The server SHALL drive a per-room simulation tick and stream `WaveChunk` events at a steady rate.

#### Scenario: Chunks flowing
- **WHEN** una sala tiene al menos un cliente y el motor avanza
- **THEN** los clientes reciben `WaveChunk` con muestras de onda de forma periódica

### Requirement: Command evaluation
The server SHALL apply valid `ClientCommand`s to the room engine and broadcast the resulting `State`; invalid commands SHALL produce an error event without changing state.

#### Scenario: Valid command changes state
- **WHEN** un cliente envía `SetEnergy { joules }` dentro de rango
- **THEN** el estado difundido refleja la nueva energía

#### Scenario: Invalid command rejected
- **WHEN** un cliente envía una energía fuera de rango
- **THEN** recibe un `Error` y el estado no cambia

### Requirement: Role-restricted commands
The server SHALL reject instructor-only commands (`SetRhythm`, `SetAccessory`) sent by a `monitor` role.

#### Scenario: Monitor cannot change rhythm
- **WHEN** un cliente `monitor` envía `SetRhythm`
- **THEN** recibe un `Error` y el ritmo no cambia

#### Scenario: Instructor can change rhythm
- **WHEN** un cliente `instructor` envía `SetRhythm`
- **THEN** el ritmo de la sala cambia y se difunde en el `State`

### Requirement: Event logging
The server SHALL persist logged events to the room session and broadcast a `LogAppended` event.

#### Scenario: Drug logged
- **WHEN** un cliente envía `LogEvent { kind: Adrenaline }`
- **THEN** el evento se guarda en la sesión y se difunde `LogAppended` a la sala

### Requirement: Summary export
The server SHALL expose `GET /api/sessions/{id}/summary` returning the ordered rescue summary as JSON.

#### Scenario: Summary returned
- **WHEN** se pide el resumen de una sesión con eventos
- **THEN** responde `200` con el timeline ordenado (incluye descargas con julios y modo)
