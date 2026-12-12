# Realtime server (Fase 4)

Servidor HTTP+SSE autoritativo (Axum) que conecta `sim-core` + `store` con los clientes.

## Endpoints
- `GET /health` → `200 ok`.
- `POST /api/sessions` → crea sesión en SQLite y devuelve `{ "id": "<uuid>" }`.
- `GET /api/session/{id}/stream?role=monitor|instructor` → SSE (`text/event-stream`). Rechaza sesión inexistente con 404 (no crea sala).
- `POST /api/session/{id}/command` body `{ role, command }` → aplica comando al actor y devuelve el `ServerEvent` resultante (`State`/`LogAppended`/`Error`). 404 si la sesión no existe.
- `GET /api/sessions/{id}/summary` → resumen de rescate (`RescueSummary`) en JSON.
- SPA estática desde `STATIC_DIR` (default `frontend/dist`) con fallback a `index.html`.

## Modelo
- **Actor por sala** (`tokio::spawn`): posee `SimEngine` + accesorio + `broadcast::Sender<ServerEvent>`, recibe comandos por `mpsc` con respuesta `oneshot`.
- **Tick 40 ms (25 Hz)**: avanza 4 muestras (100 Hz), difunde `WaveChunk` + `State`. Se ignoran `Lag` en suscriptores lentos.
- **Roles**: `SetRhythm`/`SetAccessory` solo `instructor`; `monitor` recibe `Error` sin cambio de estado.
- **Eventos SSE con nombre**: `event: state|wave|log|error` y `data:` JSON del `ServerEvent` (`#[serde(tag="type", rename_all="camelCase")]`).
- **Persistencia**: `LogEvent` → `store::append_event` + difusión `LogAppended`; `Shock` exitoso registra evento `Shock`.

## Contrato compartido
`protocol` exporta `Role`, `ClientCommand`, `ServerEvent`, `RoomState`, `LogEntry` (serde + ts-rs) a `frontend/src/generated/`.
