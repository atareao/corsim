# Proposal: simulation-core

> Change de **Fase 2** (`plans/PLAN-001.md`). Implementa el motor de simulación puro y los tipos de dominio compartidos.

## Why

El scaffold ya compila, pero `sim-core` y `protocol` están vacíos. Sin un motor de simulación determinista y testeable no podemos construir ni el servidor (WS) ni la UI. Esta fase es la base lógica: ritmos, ondas, transiciones clínicas y tipos que backend y frontend comparten.

## What Changes

- **`sim-core`** (motor puro, sin I/O): clasificación de ritmos, generación determinista de ondas ECG, transición de ritmo tras descarga, máquina de estados de carga/descarga, regla de palas, marcapasos (fijo/demanda) e impedancia; límites de alarma de constantes.
- **`protocol`**: amplía los tipos de dominio (`Accessory`, `Energy`, `ChargeState`, `PacerMode`, `PacerSettings`, `Sync`…) y mantiene la exportación TS vía `ts-rs`.

## Capabilities

### New Capabilities
- `simulation-core`: comportamiento verificable del motor de simulación y de los tipos de dominio compartidos (ritmos, ondas, transiciones, carga/descarga, marcapasos, accesorios).

### Modified Capabilities
- (ninguna)

## Non-goals

- Sin streaming por WebSocket, sin salas, sin servidor (fase `server`).
- Sin esquema SQLite ni persistencia (fase `store`).
- Sin UI ni trazados en pantalla (solo el motor que los alimentará).
- Sin integración de audio real (solo el estado de carga que dispara el tono).

## Impact

- Modifica `backend/crates/sim-core` y `backend/crates/protocol`.
- Regenera tipos TS en `frontend/src/generated/`.
- No afecta al `server` salvo que este consumirá el motor en fases posteriores.
