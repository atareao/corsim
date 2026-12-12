# Tasks: realtime-server

TDD estricto con **evidencia RED** por requisito (test que falla por la razón correcta antes de implementar).

## 1. Protocolo de eventos
- [ ] 1.1 (RED) Test: `ClientCommand`/`ServerEvent` serializan/deserializan (roundtrip) y exportan TS. Evidencia RED.
- [ ] 1.2 (GREEN) Definir en `protocol` `Role`, `ClientCommand`, `ServerEvent` (+payloads) con serde camelCase + ts-rs.

## 2. HTTP básico
- [ ] 2.1 (RED) Test: `GET /health` → 200 `ok`. Evidencia RED (si aplica).
- [ ] 2.2 (GREEN) Router con `/health` y servido estático del SPA con fallback a `index.html` (`STATIC_DIR`, default `frontend/dist`).
- [ ] 2.3 (RED) Test: `POST /api/sessions` crea sesión y devuelve id. Evidencia RED.
- [ ] 2.4 (GREEN) Handler de creación de sesión usando `store`.

## 3. Salas y SSE
- [ ] 3.1 (RED) Test: suscripción SSE a sesión inexistente → 404 sin crear sala; a sesión existente → `text/event-stream`. Evidencia RED.
- [ ] 3.2 (GREEN) Endpoint SSE con `role`, registro `DashMap` y `RoomActor`; suscripción al `broadcast` vía `BroadcastStream`.
- [ ] 3.3 (RED) Test de integración: dos suscriptores (monitor+instructor) en la misma sala reciben los mismos eventos de tick. Evidencia RED.
- [ ] 3.4 (GREEN) Tick por sala (40 ms) que difunde `WaveChunk` + `State` por `broadcast`.

## 4. Comandos y roles
- [ ] 4.1 (RED) Test: `SetEnergy` válido responde `State` con nueva energía; fuera de rango → `Error` sin cambio. Evidencia RED.
- [ ] 4.2 (GREEN) Endpoint `POST /api/session/{id}/command` que envía al actor y devuelve el resultado (`oneshot`).
- [ ] 4.3 (RED) Test: `SetRhythm` rechazado para `monitor`, aceptado para `instructor`. Evidencia RED.
- [ ] 4.4 (GREEN) Restricción por rol.
- [ ] 4.5 (RED) Test: comando a sesión inexistente → 404. Evidencia RED.

## 5. Eventos y export
- [ ] 5.1 (RED) Test: `LogEvent` persiste en `store` y difunde `LogAppended`. Evidencia RED.
- [ ] 5.2 (GREEN) Integración con `store` en el `RoomActor`.
- [ ] 5.3 (RED) Test: `GET /api/sessions/{id}/summary` devuelve timeline ordenado. Evidencia RED.
- [ ] 5.4 (GREEN) Handler de resumen usando `store::export_session`.

## 6. Verificación y cierre
- [ ] 6.1 `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check`, `just check` verdes; CI verde.
- [ ] 6.2 `docs/realtime-server.md`; archivar el change.
