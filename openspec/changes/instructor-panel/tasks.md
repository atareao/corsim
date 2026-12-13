# Tasks — instructor-panel

## 1. Backend: impedancia configurable (TDD)
- [ ] 1.1 RED: tests `sim-core` de `set_impedance` (rango válido, fuera de rango, default 51).
- [ ] 1.2 GREEN: `ManualEngine::set_impedance` + constantes de rango + delegación `SimEngine::set_impedance`.
- [ ] 1.3 RED: test `protocol` de `ClientCommand::SetImpedance` (roundtrip serde + tag camelCase) y export ts-rs.
- [ ] 1.4 GREEN: variante `SetImpedance { ohm }` en `protocol`; regenerar bindings TS.
- [ ] 1.5 RED: tests `server` de `SetImpedance` instructor OK / monitor rechazado / fuera de rango rechazado.
- [ ] 1.6 GREEN: handler instructor-only en `server` + difusión de `State`.

## 2. Frontend: sesión por URL y página de instructor
- [ ] 2.1 RED: `useSessionFromUrl` (lee/valida `?session=`); test.
- [ ] 2.2 GREEN: hook + estado "falta id"/"sesión desconocida" en `/instructor`.
- [ ] 2.3 RED: montaje de `InstructorPage` con `RoomProvider role="instructor"`; test.
- [ ] 2.4 GREEN: `InstructorPage` real consumiendo `useRoomState`/`useSendCommand`.
- [ ] 2.5 Monitor expone enlace a `/instructor?session=<id>`; test.

## 3. Frontend: controles de ritmo y accesorio
- [ ] 3.1 RED: selector de ritmo envía `SetRhythm` y marca el activo; test.
- [ ] 3.2 GREEN: UI de ritmo (Sinusal/FV/TV/Asistolia/PEA).
- [ ] 3.3 RED: selector de accesorio envía `SetAccessory`; test.
- [ ] 3.4 GREEN: UI de accesorio (Elect/Parche/Palas).

## 4. Frontend: impedancia
- [ ] 4.1 RED: control de impedancia envía `SetImpedance` con el valor; test.
- [ ] 4.2 GREEN: UI de impedancia (0..=300 Ω, atajos "normal"/"mala"/"circuito abierto").

## 5. Frontend: eventos de rescate
- [ ] 5.1 RED: botones de fármacos/intubación envían `LogEvent` con el `kind` correcto; test.
- [ ] 5.2 GREEN: barra de eventos + registro de `LogAppended`.

## 6. Frontend: resumen de rescate y exportación
- [ ] 6.1 RED: `useRescueSummary` hace `GET /api/sessions/{id}/summary` y mapea el timeline; test con fetch inyectado.
- [ ] 6.2 GREEN: tabla de resumen en pantalla.
- [ ] 6.3 RED: helpers de exportación JSON y CSV (columnas hora/tipo/detalle, escapado CSV); test.
- [ ] 6.4 GREEN: botones «Descargar JSON» / «Descargar CSV» (Blob + descarga).

## 7. Puertas y cierre
- [ ] 7.1 Backend: `cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo fmt --check`.
- [ ] 7.2 Frontend: `pnpm test`, `pnpm typecheck`, `pnpm lint` (0 warnings).
- [ ] 7.3 Verificación visual (capturas) del panel de instructor y del flujo end-to-end con el monitor.
- [ ] 7.4 `docs/instructor-panel.md` + `plans/PLAN-00X.md`; archivar el change.
