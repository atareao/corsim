# Design: realtime-server

## Context

Fase 4. Conecta `sim-core` + `store` con los clientes vía WS. El servidor es **autoritativo**: el cliente solo envía comandos y renderiza lo que recibe.

## Goals / Non-Goals

**Goals**
- Salas concurrentes y aisladas; difusión consistente dentro de una sala.
- Contrato WS tipado y compartido con el frontend (ts-rs).

**Non-Goals**
- UI, audio, autenticación, packaging.

## Decisions

- **Patrón actor por sala**: una tarea tokio por sala (`RoomActor`) posee el motor `sim-core`, el id de sesión (`store`) y el `broadcast::Sender<ServerEvent>`. Recibe `ClientCommand` por `mpsc`; emite estado/ondas por `broadcast`. Esto evita `Mutex` compartidos sobre el motor y da determinismo dentro de la sala.
- **Registro**: `DashMap<SessionId, RoomHandle>` con el `mpsc::Sender` de comandos y el `broadcast::Sender`. La sala se crea al primer cliente que se une a una sesión existente.
- **Tick**: `tokio::time::interval` a 40 ms (25 Hz); cada tick avanza el motor 4 muestras (a 100 Hz) y difunde `WaveChunk` + `State`.
- **Roles**: `Role::{Monitor, Instructor}` desde el query param. Comandos de instructor (`SetRhythm`, `SetAccessory`) rechazados para `Monitor` con un `ServerEvent::Error`.
- **Protocolo**: `ClientCommand` y `ServerEvent` en `protocol` con serde + ts-rs (nombres en `camelCase` para TS con `#[serde(rename_all="camelCase")]`).
- **Sesiones**: `POST /api/sessions` crea una sesión en `store` y devuelve su id; el WS exige que la sesión exista (si no, cierra con error). `GET /api/sessions/{id}/summary` devuelve el `RescueSummary` en JSON.
- **SPA estático**: `tower-http::services::ServeDir` sobre un directorio configurable por env `STATIC_DIR` (default `frontend/dist`), con fallback a `index.html` para rutas de la SPA.

## Risks / Trade-offs

- **Sin autenticación**: el rol es un claim del cliente; aceptable para formación. Se documenta como follow-up.
- **Broadcast sin backpressure**: si un cliente se atrasa, se saltan mensajes (comportamiento de `broadcast`). Suficiente para 25 Hz; se valoraría un ring buffer si hiciera falta.

## Migration Plan

Sin migración de datos. Flujo SDD+TDD: este change → apply (Red-Green-Refactor) → archivar.

## Open Questions

- ¿Canal dedicado para el resumen en vivo vs. descarga HTTP? Por ahora HTTP (`GET .../summary`).
