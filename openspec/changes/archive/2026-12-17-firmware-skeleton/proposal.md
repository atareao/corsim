# Proposal: firmware-skeleton

## Why

El issue #40 pide un scaffold de firmware nRF52/ESP32 que hable con el backend corsim sobre el contrato ya documentado (sesión + SSE + comandos). El backend ya expone todos los endpoints, pero no existe ningún cliente que ejercite ese contrato de extremo a extremo; sin él, la integración de firmware queda sin verificar y las garantías de rol/SSE sólo se validan desde el frontend.

## What Changes

- Nuevo crate Rust `firmware` como miembro del workspace backend (`backend/crates/firmware`), reutilizando los tipos del crate `protocol` (`ClientCommand`, `ServerEvent`) para evitar deriva de serialización.
- Librería cliente de firmware: creación de sesión, suscripción SSE con rol, reconexión automática con backoff exponencial, cola de comandos con role-gate en cliente.
- Binario ejecutable `firmware-mock` guiado por variables de entorno (`CORSIM_BASE_URL`, `CORSIM_ROLE`, `CORSIM_SESSION_ID`).
- Tests de integración: mock firmware → router Axum real (comandos aceptados, denegación por rol, actualizaciones de estado en el stream, reconexión).
- Documentación `docs/firmware.md` y actualización de `docs/firmware-integration.md`; recetas just `fw-test`/`fw-run`.
- Sin cambios breaking: no se modifican las APIs del backend ni del frontend.

## Capabilities

**New Capabilities**:

- `firmware-client`: comportamiento del cliente de firmware frente al contrato corsim (sesión, SSE con reconexión, comandos con role-gate, parseo de eventos).

**Modified Capabilities**:

- Ninguna. El contrato del servidor (`realtime-server`) no cambia: la restricción por rol y los eventos SSE ya existen y están testeados.

## Impact

- Código: crate nuevo `backend/crates/firmware` (lib + bin + tests); `backend/Cargo.toml` (miembro); `justfile` (recetas); `docs/`.
- Dependencias: `reqwest` (streaming), `tokio`, `serde`/`serde_json`, crate interno `protocol`, `tracing`. Sin servicios nuevos externos.
- CI: cubierto por el job backend existente (`cargo test --workspace`).
