# PLAN-016 — Esqueleto firmware (issue #40)

- **Issue**: #40 `feat: firmware nRF52/ESP32 integration scaffold` — asignado a @atareao. Punto de entrada correcto.
- **Rama**: `feature/firmware-skeleton` desde `development`. PR a `development`.
- **OpenSpec change**: `firmware-skeleton` (capacidad nueva `firmware-client`).
- **Metodología**: SDD + TDD (red-green-refactor), conventional commits + gitmoji.

## Contexto

El backend (Axum 0.8.9, Tokio) ya expone el contrato completo documentado en `docs/firmware-integration.md`:

- `POST /api/sessions` → creación de sesión (handler sin body; respuesta `CreateSessionResponse`).
- `GET /api/session/{id}/stream?role=monitor|instructor` → SSE con eventos nombrados `state|wave|log|error`.
- `POST /api/session/{id}/command` → `ClientCommand` (serde camelCase, crate `protocol`); restricción por rol en `handle_command` (monitor no puede `SetRhythm`/`SetAccessory`).
- `GET /api/sessions/{id}/summary`, `GET /api/theme`, `GET /health`.

No hay toolchain embedded (targets thumbv*/RISC-V) instalada. Entregable: **crate cliente Rust en host** que emula el firmware D30 contra el contrato; el port a nRF52/ESP32 queda documentado como seguimiento.

## Objetivos

- **G1** — Crate `firmware` como miembro del workspace backend (reutiliza los tipos `protocol`: cero deriva de serialización).
- **G2** — Handler SSE: parser mínimo de `event:`/`data:` (chunks multilínea) + reconexión automática con backoff exponencial (tope 30 s).
- **G3** — Cola de comandos + envío asíncrono + role-gate en cliente (monitor bloquea `SetRhythm`/`SetAccessory`); la restricción del servidor se verifica en test.
- **G4** — Binario `firmware-mock` guiado por variables de entorno: `CORSIM_BASE_URL` (defecto `http://127.0.0.1:3000`), `CORSIM_ROLE` (`monitor`|`instructor`), `CORSIM_SESSION_ID` (opcional; si falta, crea sesión).
- **G5** — Test de integración mock firmware → router real Axum: SetEnergy aceptado, SetRhythm denegado como monitor (evento `error`) / aceptado como instructor, actualizaciones de estado visibles en el stream, reconexión tras caída.
- **G6** — Documentación `docs/firmware.md`, actualización de `docs/firmware-integration.md`, recetas just (`fw-test`, `fw-run`); CI cubierto por el job backend del workspace.

## Arquitectura

```
backend/crates/firmware/
  Cargo.toml            # miembro; deps: reqwest, tokio, serde, serde_json, protocol, tracing
  src/lib.rs            # orquestación FirmwareClient (API pública)
  src/config.rs         # configuración por entorno (base_url, role, session_id)
  src/session.rs        # creación de sesión (POST /api/sessions)
  src/sse.rs            # parser SSE + reconexión (núcleo agnóstico del transporte)
  src/commands.rs       # cola + envío + role-gate
  src/bin/firmware_mock.rs  # binario ejecutable
  tests/firmware_integration.rs
```

Decisiones:

- Parser SSE propio (sin crate `eventsource-*`): menos dependencias, testeable con tests unitarios sobre chunks de bytes.
- Núcleo (parser/cola/gate) separado del transporte (reqwest) para facilitar el port embedded futuro.
- TLS, HL7 y FTP fuera de alcance (documentado en docs/firmware.md).

## Tareas TDD

- [x] 0. Change OpenSpec `firmware-skeleton` (proposal + specs + design + tasks) — pendiente de aprobación del usuario.
- [x] 1. RED: tests unitarios del parser SSE (frame completo, `data:` multilínea, chunk partido, evento desconocido).
- [x] 2. GREEN: implementar `sse.rs`.
- [x] 3. RED: tests de role-gate + cola (monitor deniega; instructor acepta; orden FIFO).
- [x] 4. GREEN: implementar `commands.rs` + `config.rs` + `session.rs`.
- [x] 5. RED: test de integración (router in-process): flujo completo, denegación por rol vía servidor, reconexión tras caída.
- [x] 6. GREEN: implementar `FirmwareClient` + binario `firmware_mock`.
- [x] 7. Auditoría `@rust-reviewer`; correcciones vía `@rust-writer`/`@backend-dev`.
- [x] 8. Verificación final: `cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo fmt --check`, `just check`.
- [x] 9. Documentación (`docs/firmware.md`), justfile, actualización de `docs/firmware-integration.md`.
- [x] 10. Archivar change OpenSpec (`openspec archive firmware-skeleton`), actualizar `HANDOFF.md`, PR → `development`, cerrar #40. PR #45 abierto; #40 se cierra al merge.

## Criterios de aceptación (issue #40)

- [x] SSE estable (reconecta ante caída) — G2/G5
- [x] Firmware puede enviar SetEnergy/SetRhythm — G3/G5
- [x] Actualizaciones de estado observables en el stream (mismo SSE que consume el frontend) — G5
- [x] Restricciones de rol aplicadas — G3/G5
- [x] Test de integración pasa (mock firmware → stack completo) — G5

## No objetivos

- Port real a nRF52/ESP32 (sin toolchain; seguimiento documentado en `docs/firmware.md`).
- TLS/mTLS, tokens de auth más allá del rol, HL7/FTP.
- Cambios en el frontend (consume la misma API pública).

## Riesgos

- SSE sobre stream de bytes de reqwest → mitigado con tests unitarios sobre chunks partidos.
- `POST /api/sessions` sin body: verificar respuesta exacta en fase RED; adaptar `session.rs` si cambia.
- Miembro nuevo del workspace: `cargo test --workspace` tardará más; aceptable (cliente con pocos tests).
