# Proposal: waveforms-vitals

> Change de **Fase 6** (`plans/PLAN-003.md`, épica #1). Convierte los contenedores `<canvas>` de la Fase 5 en **trazados reales** y añade los **numéricos clínicos**, extendiendo el motor y el protocolo con las señales que hoy no existen.

## Why

La Fase 5 dejó contenedores `<canvas>` vacíos y la capa SSE cableada, pero el backend **solo genera ECG** (`sim-core::ecg_buffer`) y `WaveChunk`/`RoomState` no llevan Plet ni Resp ni sus vitales. Sin esas señales el monitor no es una réplica útil: faltan SpO2/Plet, Resp y sus números con límites de alarma. Esta fase cierra ese hueco de extremo a extremo.

## What Changes

- **`sim-core`**: añade generación determinista de **pletismografía (SpO2)** y **respiración (Resp)** por ritmo, y expone **vitales** (`spo2_percent`, `resp_rpm`) coherentes con el ritmo (Asistolia → sin señal/pulso).
- **`protocol`**: `ServerEvent::WaveChunk` incorpora `pleth` y `resp` (alineadas por `start_tick`/`sample_rate_hz`); `RoomState` incorpora `spo2_percent` y `resp_rpm`. Regenera los tipos TS (`ts-rs`).
- **`server`**: emite las tres señales en cada tick (40 ms / 4 muestras a 100 Hz).
- **Frontend**: dibuja **ECG/Plet/Resp con uPlot** sobre los `<canvas>` ya reservados, consumiendo el buffer (`useWaves()`/`getWaves()`); muestra **numéricos clínicos** (HR ppm con límites 120/50; SpO2 90–100 %; Resp 30/8 rpm) con etiquetas, unidades y ganancia (`Elect`/`Parche`/`Palas`, `x2`, `1 mV`) fieles a `docs/referencia/`.
- **`ui-chassis`**: los *placeholders* de trazado pasan a trazados reales; la estructura (3 `<canvas>`) se conserva.

## Capabilities

### New Capabilities
- `waveform-rendering`: comportamiento verificable del trazado en canvas (ECG/Plet/Resp con uPlot) y de los numéricos clínicos con sus límites de alarma.

### Modified Capabilities
- `simulation-core`: nuevas señales (Plet, Resp) y vitales (SpO2, rpm) generados por el motor.
- `realtime-server`: `WaveChunk` transporta Plet y Resp; el estado difundido incluye SpO2 y rpm.
- `ui-chassis`: los contenedores de trazado dejan de ser placeholders y renderizan ondas reales.

## Impact

- Modifica `backend/crates/{sim-core,protocol,server}` y regenera `frontend/src/generated/` (ts-rs).
- Modifica `frontend/src/components/WaveformCanvas/`, nuevos componentes de numéricos y hooks de render; `docs/referencia/` como criterio visual.
- Tests: `cargo test`/`clippy`/`fmt` (backend) y `pnpm test`/`typecheck`/`lint` (frontend).
