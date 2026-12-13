# PLAN-005 — Fase 8: Panel de instructor (ritmo, accesorios, impedancia y resumen de rescate)

> **ARCHIVADO** — Fase 8 completada e integrada en `development` (PR #20). Ver `docs/instructor-panel.md`.
>
> Issue: [#19](https://github.com/atareao/corsim/issues/19) · Épica: [#1](https://github.com/atareao/corsim/issues/1) · Change OpenSpec: `openspec/changes/instructor-panel/` · Rama: `feature/instructor-panel` · Base: `development`

## Contexto

- Fases 1–7 completadas (scaffold, sim-core, store, server SSE, chasis UI, trazados+vitales, modos DEA/Manual/Marcap + alarmas). Ver `plans/PLAN-001.md`, `plans/PLAN-002.md`, `plans/PLAN-004-ARCHIVED.md`.
- La ruta `/instructor` es hoy un placeholder (`frontend/src/pages/InstructorPage.tsx`).
- El backend ya expone: `Role::Instructor` (permisos), `ClientCommand::SetRhythm`/`SetAccessory`/`LogEvent`, registro de `Shock` (julios+modo) y `GET /api/sessions/{id}/summary` → `RescueSummary`.
- Decisiones del usuario: (1) sesión compartida por **URL con id** (`/instructor?session=<id>`); (2) **sí** a orden backend `SetImpedance`; (3) resumen en **pantalla + JSON y CSV**.

## Objetivo

Superficie de control del instructor que comparte la misma sesión que el monitor y permite guiar el escenario en vivo y exportar el resumen del rescate.

## Mapa arquitectónico

- **`protocol`**: nueva variante `ClientCommand::SetImpedance { ohm }` (serde + ts-rs → `frontend/src/generated/`).
- **`sim-core`**: `ManualEngine::set_impedance(ohm)` con rango 0..=300 Ω (0 = circuito abierto) + `SimEngine::set_impedance` + constantes de rango.
- **`server`**: handler de `SetImpedance` **solo instructor** (rechazo `Error` para `monitor`); difusión de `State`.
- **frontend**: página `/instructor` (rol `instructor`, reutiliza `RoomProvider`/`useSendCommand`); hooks `useSessionFromUrl`, `useRescueSummary`; controles de ritmo/accesorio/impedancia; barra de eventos; tabla de resumen + descarga JSON/CSV; el monitor expone enlace a `/instructor?session=<id>`.
- **Contrato**: sin cambios más allá de `SetImpedance`; el resumen ya existe en `store::export_session`.

## Tareas

Ver `openspec/changes/instructor-panel/tasks.md` (bloques 1–7 con TDD RED→GREEN→REFACTOR):

1. Backend impedancia configurable (`set_impedance` + `SetImpedance` + handler instructor-only).
2. Frontend sesión por URL + página de instructor.
3. Controles de ritmo y accesorio.
4. Control de impedancia.
5. Eventos de rescate (fármacos/intubación).
6. Resumen de rescate + export JSON/CSV.
7. Puertas (backend+frontend), verificación visual, `docs/instructor-panel.md` y archivo del change.

## Flujo SDD + TDD

1. Issue #19 (punto de entrada) — hecho.
2. Change OpenSpec `instructor-panel` (proposal + deltas + tasks) — hecho; **gate de aprobación del usuario**.
3. TDD por tarea (evidencia RED en los tests).
4. Verificación: `cargo test --workspace`, `clippy -D warnings`, `fmt --check`; `pnpm test`, `typecheck`, `lint` (0 warnings); capturas.
5. `docs/instructor-panel.md`; PR a `development`; archivar el change.
