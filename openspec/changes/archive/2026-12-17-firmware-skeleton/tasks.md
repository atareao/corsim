# Tasks: firmware-skeleton

## 1. Scaffold

- [x] 1.1 Crear crate `backend/crates/firmware` y añadirlo al workspace; `cargo check` verde.

## 2. RED — parser SSE

- [x] 2.1 Tests unitarios: frame completo `event:`+`data:`, `data:` multilínea, chunk partido, evento desconocido.
- [x] 2.2 Ejecutar `cargo test -p firmware` y confirmar RED (stub parser no emitía; luego GREEN).

## 3. GREEN — parser SSE

- [x] 3.1 Implementar `src/sse.rs` (parser agnóstico del transporte + reconexión con backoff).
- [x] 3.2 `cargo test -p firmware` verde.

## 4. RED/GREEN — comandos y role-gate

- [x] 4.1 Tests: monitor deniega SetRhythm/SetAccessory localmente; instructor acepta; orden FIFO.
- [x] 4.2 Implementar `src/commands.rs`, `src/config.rs`, `src/session.rs`.

## 5. RED/GREEN — integración

- [x] 5.1 Test `tests/firmware_integration.rs`: mock firmware → router real; SetEnergy aceptado (instructor), SetRhythm denegado (monitor) con evento `error`, estado visible en stream, reconexión tras caída.
- [x] 5.2 Implementar `FirmwareClient` en `src/lib.rs` y binario `src/bin/firmware_mock.rs`.

## 6. Auditoría y verificación

- [x] 6.1 Auditoría `@rust-reviewer`; correcciones vía `@rust-writer`.
- [x] 6.2 `cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo fmt --check`, `just check`.

## 7. Documentación y cierre

- [x] 7.1 `docs/firmware.md` + actualización de `docs/firmware-integration.md` + justfile (`fw-test`, `fw-run`).
- [x] 7.2 `openspec archive firmware-skeleton`, actualizar `HANDOFF.md`, PR a `development`, cerrar #40.
