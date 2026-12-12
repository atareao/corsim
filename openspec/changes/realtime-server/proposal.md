# Proposal: realtime-server

> Change de **Fase 4** (`plans/PLAN-001.md`). Servidor axum con WebSocket por sala.

## Why

`sim-core` simula y `store` persiste, pero nada los conecta con la UI ni permite que monitor e instructor compartan escenario. Necesitamos el servidor autoritativo que corre el motor por **sala**, difunde el estado/ondas en tiempo real y sirve el SPA.

## What Changes

- Router axum: `GET /health`, `GET /ws/session/{id}?role=monitor|instructor`, `POST /api/sessions`, `GET /api/sessions/{id}/summary`, y servido estático del SPA con fallback.
- Registro de **salas** concurrente, cada una con su motor `sim-core` y su sesión en `store`.
- **Tick por sala** que emite `WaveChunk`/`State` por `broadcast` de tokio a todos los clientes de la sala.
- Protocolo WS de comandos/eventos tipado en `protocol` (compartido con el frontend vía ts-rs).
- Restricción por rol (comandos de instructor) y registro de eventos en `store`.

## Capabilities

### New Capabilities
- `realtime-server`: comportamiento verificable del servidor HTTP/WS, salas, difusión y servido del SPA.

### Modified Capabilities
- (ninguna)

## Non-goals

- Sin UI ni trazados (fases posteriores).
- Sin autenticación real (la sala se identifica por su id; el rol es un claim del cliente).
- Sin audio (el tono de carga lo reproduce el cliente).
- Sin empaquetado de binario único (fase de packaging).

## Impact

- Modifica `backend/crates/server` y `backend/crates/protocol`.
- Consume `sim-core` y `store`. Regenera tipos TS.
