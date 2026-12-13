# Proposal

## Why

Fase 6 entregó el chasis UI, trazados en tiempo real (ECG/Plet/Resp) y numéricos clínicos con alarmas. Falta la **lógica clínica de los 3 modos de terapia** (DEA, Manual, Marcap) que son el núcleo funcional del simulador BeneHeart D30, y **alarmas reales de servidor** (hoy solo UI, límites duplicados en frontend). Esta fase convierte el monitor en un simulador de RCP completo para entrenamiento.

## What Changes

- **Backend `sim-core`**: máquina de estados DEA, lógica Manual (energía, carga, sincronía, impedancia, regla palas), lógica Pacer (fijo/demanda, rate/output, spikes), eventos de audio.
- **Backend `protocol`**: nuevos campos en `RoomState`/`ServerEvent` para estado terapia + alarmas + límites de alarma expuestos.
- **Backend `server`**: `RoomActor` genera alarmas reales, gestiona comandos terapia, broadcast límites alarma.
- **Frontend hooks**: `useTherapy`, `useAlarms`, `useChargeTone` (Web Audio API).
- **Frontend componentes**: `DeaPanel` (gráfico parches + estados guiados + barra eventos RCP), `ManualPanel` (CPM gauge, ciclo 2:00, selector energía sync, Sync R-wave, Charge/Shock con audio, regla palas), `PacerPanel` (Fixed/Demand, rate/output, aviso electrodos, pacing spikes en ECG).
- **Integración**: pestañas `TherapyTabs` funcionales, alarmas banner/por canal desde protocolo.

**BREAKING**: `RoomState` y `ServerEvent` cambian (campos nuevos); tipos TS regenerados.

## Capabilities

### New Capabilities
- `clinical-logic`: lógica clínica de los 3 modos de terapia (DEA, Manual, Pacer) en `sim-core` y servidor; eventos de audio; reglas clínicas (palas, sincronía, captura).

### Modified Capabilities
- `simulation-core`: nuevos requisitos de estado terapia en motor, impedancia, pacing spikes, audio events.
- `realtime-server`: alarmas reales generadas por servidor, límites de alarma expuestos, comandos terapia, broadcast estado terapia.
- `ui-chassis`: pestañas DEA/Manual/Pacer funcionales (antes placeholders), alarmas reales en banner/por canal, audio Charge/Shock.

## Impact

- `backend/crates/sim-core/src/lib.rs` — motor clínico principal
- `backend/crates/protocol/src/lib.rs` — contrato extendido (RoomState, ServerEvent, AlarmLimits)
- `backend/crates/server/src/lib.rs` — RoomActor con alarmas + comandos terapia
- `frontend/src/hooks/useTherapy.ts`, `useAlarms.ts`, `useChargeTone.ts`
- `frontend/src/components/TherapyArea/` — DeaPanel, ManualPanel, PacerPanel, RcpEventBar
- `frontend/src/components/WaveformCanvas/` — overlay pacing spikes (hooks.draw uPlot)
- `frontend/src/pages/MonitorPage.tsx` — integración completa
- `frontend/src/generated/` — regenerado (ts-rs)
