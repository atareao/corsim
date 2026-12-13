# Proposal

## Why

Follow-ups menores al cerrar la Fase 8 (#19, PR #20): los botones del panel de instructor tienen bajo contraste sobre fondo oscuro; la impedancia no se puede ver cuando el monitor no está en modo Manual; y `@rust-reviewer` señaló redundancias de estilo en el backend.

## What Changes

- **Frontend**: reestilizar los botones del panel (`InstructorControls`) con `tokens.ts` para contraste correcto sobre fondo oscuro.
- **Frontend**: el panel muestra la impedancia fijada aunque `manualState` no venga (recordando el último valor comandado) con una nota cuando el monitor no está en Manual.
- **Backend**: eliminar `ImpedanceOutOfRange::source()` redundante y simplificar la cota de rango de `set_impedance`.

## Capabilities

### Modified Capabilities
- `instructor-panel`: realimentación de impedancia fuera del modo Manual + estilos de control accesibles.

## Impact
- `frontend/src/components/InstructorControls/`, `frontend/src/theme/tokens.ts`.
- `backend/crates/sim-core/src/therapy/manual.rs`.

## Non-Goals
- Cambiar el contrato de `RoomState` (no se añade `manualState` fuera de Manual).
- Autenticación del instructor.
