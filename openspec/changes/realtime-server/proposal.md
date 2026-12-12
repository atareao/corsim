# Proposal: realtime-server

> Change de **Fase 4** (`plans/PLAN-001.md`). Servidor axum con streaming en tiempo real por **SSE** y comandos por HTTP.

## Why

`sim-core` simula y `store` persiste, pero nada los conecta con la UI ni permite que monitor e instructor compartan escenario. Necesitamos el servidor autoritativo que corre el motor por **sala**, empuja el estado/ondas en tiempo real y sirve el SPA.

El flujo dominante es **servidor → cliente** (ondas y estado a 25 Hz); los comandos del cliente son escasos. Por eso usamos **SSE** (`text/event-stream`, autoreconexión nativa de `EventSource`, sin upgrade) para el sentido descendente y **HTTP POST** para los comandos: más simple que un WebSocket bidireccional y atraviesa mejor proxies.

## What Changes

- Router axum: `GET /health`, `GET /api/session/{id}/stream?role=monitor|instructor` (SSE), `POST /api/session/{id}/command`, `POST /api/sessions`, `GET /api/sessions/{id}/summary`, y servido estático del SPA con fallback.
- Registro de **salas** concurrente, cada una con su motor `sim-core` y su sesión en `store`.
- **Tick por sala** que emite `State`/`WaveChunk` por `broadcast` de tokio a todos los suscriptores SSE de la sala.
- Protocolo de comandos/eventos tipado en `protocol` (compartido con el frontend vía ts-rs).
- Restricción por rol (comandos de instructor) y registro de eventos en `store`.

## Capabilities

### New Capabilities
- `realtime-server`: comportamiento verificable del servidor HTTP/SSE, salas, difusión y servido del SPA.

### Modified Capabilities
- (ninguna)

## Non-goals

- Sin UI ni trazados (fases posteriores).
- Sin WebSocket (SSE cubre el stream; los comandos van por POST).
- Sin autenticación real (el rol es un claim del cliente).
- Sin audio (el tono de carga lo reproduce el cliente).
- Sin empaquetado de binario único (fase de packaging).

## Impact

- Modifica `backend/crates/server` y `backend/crates/protocol`.
- Consume `sim-core` y `store`. Regenera tipos TS.
