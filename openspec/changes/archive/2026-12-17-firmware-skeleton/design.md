# Design: firmware-skeleton

## Context

El backend expone el contrato (POST /api/sessions, GET /api/session/{id}/stream?role=, POST /api/session/{id}/command). Los tipos `ClientCommand`/`ServerEvent` (serde camelCase) viven en el crate `protocol`. La restricción por rol ya existe en el servidor (`handle_command`) y está testeada. No hay toolchain embedded instalada, por lo que el entregable es un cliente Rust en host que emula el firmware.

## Decisions

1. **Ubicación del crate**: `backend/crates/firmware` como miembro del workspace, en vez de `firmware/` de primer nivel. Motivo: dependencia directa del crate `protocol` (cero deriva de serialización) y cobertura del job de CI existente (`cargo test --workspace`). Trade-off: el workspace backend crece; mitigado porque el crate es cliente (no forma parte del binario `server`).
2. **Parser SSE propio** sobre el stream de bytes de `reqwest` en vez del crate `eventsource-client`: menos dependencias y testeable con tests unitarios sobre chunks partidos. El parser es agnóstico del transporte (recibe chunks, emite eventos) para facilitar el port futuro a nRF52/ESP32 (Embassy/ESP-IDF).
3. **Role-gate en cliente**: el crate replica exhaustivamente la regla del servidor (`handle_command` en `backend/crates/server/src/lib.rs`, fuente de verdad). La función `is_instructor_only` usa un `match` exhaustivo sobre `ClientCommand` (sin wildcard para variantes guardadas), de modo que el compilador obliga a clasificar cualquier variante nueva. Comandos solo-instructor (denegados al rol monitor en cliente y servidor): `SetRhythm`, `SetAccessory`, `SetPatientProfile`, `SetTherapyMode`, `DeaStartAnalysis`, `DeaCancel`, `SetManualEnergy`, `SetManualSync`, `SetImpedance`, `SetPacerMode`, `SetPacerRate`, `SetPacerOutput`, `SetPacerEnabled`. Comandos permitidos a ambos roles: `SetEnergy`, `Charge`, `Shock`, `LogEvent`, `SetFrozen`, `SetAlarmLimits`. El servidor sigue siendo la autoridad final; el gate cliente mejora UX y se testea en ambos lados.
4. **Cola de comandos**: cola mpsc + única tarea emisora que consume y hace POST de comandos; los fallos se registran y no rompen la suscripción.
5. **Configuración por entorno**: `CORSIM_BASE_URL` (defecto `http://127.0.0.1:3000`), `CORSIM_ROLE` (`monitor`|`instructor`, defecto `monitor`), `CORSIM_SESSION_ID` (opcional). Sin secretos en el repo (el rol no es secreto).

## Risks / Trade-offs

- SSE sobre HTTP/1.1 chunked: reqwest gestiona el stream; el parseo manual cubre frames parciales y `data:` multilínea.
- `POST /api/sessions` sin body: se verifica la respuesta exacta en la fase RED; si cambia, sólo afecta a `session.rs`.
- Sin TLS en el skeleton: supuesto de red local/confiable; documentado en docs/firmware.md como seguimiento.

## Migration

Ninguna: cambio puramente aditivo. No se modifican APIs de backend ni frontend.

## Open Questions

- Port embedded futuro: ¿framework Embassy (nRF52) o ESP-IDF (ESP32)? Fuera de alcance de este change.
