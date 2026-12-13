# Proposal

## Why

El simulador BeneHeart D30 necesita una **superficie de control del instructor**: el formador debe poder **guiar el escenario en tiempo real** (cambiar el ritmo, conectar/desconectar accesorios, simular mala impedancia, registrar fármacos) y **exportar el resumen del rescate** para evaluar la práctica. Hoy la ruta `/instructor` es un placeholder y no hay forma de dirigir la simulación ni de extraer la línea temporal.

El backend ya expone casi todo (`Role::Instructor` con permisos, `SetRhythm`, `SetAccessory`, `LogEvent`, registro de `Shock` con julios+modo y `GET /api/sessions/{id}/summary`). Falta la UI del instructor y una orden para la **impedancia** (hoy solo de lectura).

## What Changes

- **Backend `sim-core`**: impedancia configurable (`ManualEngine::set_impedance` / `SimEngine::set_impedance`) con validación de rango (0..=300 Ω; `0` = circuito abierto / mal contacto).
- **Backend `protocol`**: nueva variante `ClientCommand::SetImpedance { ohm }` (viaja al frontend por ts-rs).
- **Backend `server`**: `SetImpedance` **solo instructor** (como `SetRhythm`/`SetAccessory`); rechazo con `Error` para `monitor`; tests de integración.
- **Frontend**: página `/instructor` real (rol `instructor` reutilizando `RoomProvider`) con:
  - **Ritmo** en vivo (Sinusal, FV, TV, Asistolia, PEA).
  - **Accesorio** (`Elect` / `Parche` / `Palas`).
  - **Impedancia** (mala impedancia) vía `SetImpedance`.
  - **Eventos de rescate** (Adrenalina, Amiodarona, Atropina, Intubación…) vía `LogEvent`.
  - **Resumen de rescate** en pantalla (tabla con la línea temporal) + descarga **JSON y CSV**.
- **Sesión compartida por URL**: `/instructor?session=<id>`; el monitor muestra/expone su id de sesión para poder abrir el panel del instructor en otro dispositivo.

## Capabilities

### New Capabilities
- `instructor-panel`: superficie de control del instructor (ritmo, accesorios, impedancia, eventos de rescate, resumen exportable), ligada a una sesión por id.

### Modified Capabilities
- `realtime-server`: nueva orden `SetImpedance` restringida a rol `instructor` (validación de rango, rechazo con `Error`).
- `simulation-core`: impedancia configurable en el motor Manual (validación de rango).

## Impact

- `backend/crates/sim-core/src/therapy/manual.rs`, `backend/crates/sim-core/src/lib.rs` — `set_impedance` + constantes de rango + tests.
- `backend/crates/protocol/src/lib.rs` — `ClientCommand::SetImpedance` (+ export ts-rs).
- `backend/crates/server/src/lib.rs` — handler instructor-only + tests de rol/rango.
- `frontend/src/pages/InstructorPage.tsx` — página real.
- `frontend/src/hooks/` — `useSessionFromUrl`, `useRescueSummary` (fetch + parseo).
- `frontend/src/App.tsx` — ruta `/instructor`.
- `frontend/src/generated/` — bindings regenerados.
- `docs/instructor-panel.md`.

## Non-Goals
- Autenticación del instructor (la seguridad es de red/tailnet, no de la app).
- Listado/mapa de sesiones activas (se descartó a favor de la URL con id).
- Otros cambios de contrato más allá de `SetImpedance`.
