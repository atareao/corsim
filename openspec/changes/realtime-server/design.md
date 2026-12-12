# Design: realtime-server

## Context

Fase 4. Conecta `sim-core` + `store` con los clientes vía **SSE** (descendente) + **HTTP POST** (comandos). El servidor es **autoritativo**: el cliente solo envía comandos y renderiza lo que recibe.

## Goals / Non-Goals

**Goals**
- Salas concurrentes y aisladas; difusión consistente dentro de una sala.
- Contrato de eventos tipado y compartido con el frontend (ts-rs).
- Stream simple, reconectable y amigable con proxies.

**Non-Goals**
- UI, audio, autenticación, packaging, WebSocket.

## Decisions

- **Transporte**: sentido servidor→cliente por **SSE** (`GET /api/session/{id}/stream?role=…`, `Content-Type: text/event-stream`). Sentido cliente→servidor por **HTTP POST** (`POST /api/session/{id}/command` con `{ role, command }`).
- **Eventos SSE con nombre**: cada `ServerEvent` se emite como un mensaje SSE con `event:` igual al tipo en minúsculas (`state`, `wave`, `log`, `error`) y `data:` con el JSON del `ServerEvent` (etiqueta interna, camelCase). Así el cliente puede discriminar por `addEventListener('wave', …)` o parsear el JSON genéricamente. Se incluye `KeepAlive` periódico.
- **Patrón actor por sala**: una tarea tokio por sala (`RoomActor`) posee el motor `sim-core`, el id de sesión (`store`) y el `broadcast::Sender<ServerEvent>`. Recibe comandos por `mpsc` con un `oneshot` de respuesta (para devolver el resultado inmediato al POST) y emite estado/ondas por `broadcast`.
- **Registro**: `DashMap<SessionId, RoomHandle>` con el `mpsc::Sender` de comandos y el `broadcast::Sender`. La sala se crea perezosamente (get-or-create) al primer acceso a una **sesión existente** (stream o comando); si la sesión no existe, se rechaza (404/cierre) y no se crea sala.
- **Tick**: `tokio::time::interval` a 40 ms (25 Hz); cada tick avanza el motor 4 muestras (a 100 Hz) y difunde `WaveChunk` + `State`. Difundir a cero receptores es barato (el envío se descarta).
- **SSE handler**: se suscribe al `broadcast` de la sala y lo expone como stream (`tokio_stream::wrappers::BroadcastStream` + `axum::response::sse::Sse`), con `KeepAlive`. Los `Lag` de `broadcast` se saltan (se pierde algún frame pero no se corta el stream).
- **Roles**: `Role::{Monitor, Instructor}` (query param en SSE; campo del body en el POST). Comandos de instructor (`SetRhythm`, `SetAccessory`) rechazados para `Monitor` con un `ServerEvent::Error` devuelto al POST (y difundido a la sala).
- **Protocolo**: `ClientCommand` y `ServerEvent` en `protocol` con serde + ts-rs. Nombres `camelCase` para TS con `#[serde(rename_all="camelCase")]`; el enum de eventos usa etiqueta interna para ser legible en el cliente.
- **Sesiones**: `POST /api/sessions` crea una sesión en `store` y devuelve su id. `GET /api/sessions/{id}/summary` devuelve el `RescueSummary` en JSON.
- **SPA estático**: `tower-http::services::ServeDir` sobre un directorio configurable por env `STATIC_DIR` (default `frontend/dist`), con fallback a `index.html` para rutas de la SPA.
- **Dependencias nuevas de `server`**: `tower-http` (serve-dir), `tokio-stream` (BroadcastStream), `futures` (adaptadores), `serde`/`serde_json`, `uuid`, `dashmap`, `protocol`, `sim-core`, `store`.

## Risks / Trade-offs

- **Sin autenticación**: el rol es un claim del cliente; aceptable para formación. Se documenta como follow-up.
- **SSE es solo texto**: las ondas viajan como arrays JSON de `f64`; suficiente a 25 Hz para formación. Un formato binario sería un follow-up si hubiera muchos clientes.
- **Broadcast sin backpressure**: si un cliente se atrasa, se saltan mensajes. Suficiente para 25 Hz; se valoraría un ring buffer si hiciera falta.
- **Cada comando es un request HTTP**: latencia por comando algo mayor que un WS, irrelevante porque los comandos son escasos frente al stream.

## Migration Plan

Sin migración de datos. Flujo SDD+TDD: este change → apply (Red-Green-Refactor) → archivar.

## Open Questions

- ¿Canal dedicado para el resumen en vivo vs. descarga HTTP? Por ahora HTTP (`GET .../summary`).
