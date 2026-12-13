# PLAN-003 — Fase 6: Trazados en tiempo real (uPlot) y numéricos clínicos

> Issue: [#13](https://github.com/atareao/corsim/issues/13) · Épica: [#1](https://github.com/atareao/corsim/issues/1) · Fase previa: [#11/#12]. Change OpenSpec: `openspec/changes/waveforms-vitals/`.

## Contexto

- Fases 1–5 mergeadas en `development`. La Fase 5 dejó contenedores `<canvas>` vacíos y la capa SSE (`RoomProvider`/`useRoomStream`, buffer acotado `MAX_WAVE_SAMPLES = 1200`, ondas aisladas del estado lento vía `useSyncExternalStore`).
- El backend **solo genera ECG** (`sim-core::ecg_buffer`); `WaveChunk { ecg, start_tick, sample_rate_hz }` y `RoomState { …, hr_ppm }` no llevan Plet ni Resp ni sus vitales.
- La Fase 6 es **fullstack**: extiende motor/protocolo/servidor y renderiza con uPlot.
- Fidelidad visual CRÍTICA: fotos `docs/referencia/03-monitorizacion-base.png` etc.

## Alcance

- `sim-core`: generación determinista de **Plet (SpO2)** y **Resp** + snapshot de **vitales** (`spo2_percent`, `resp_rpm`); Asistolia → sin señal/pulso.
- `protocol`: `WaveChunk` con `pleth`/`resp`; `RoomState` con `spo2_percent`/`resp_rpm`; regenerar tipos TS (ts-rs).
- `server`: emite las tres señales por tick (40 ms / 4 muestras @100 Hz) y los vitales en el `State`.
- Frontend: dibujo **ECG/Plet/Resp con uPlot** en `<canvas>` desde `useWaves()`/`getWaves()`; **numéricos clínicos** con límites (HR 120/50, SpO2 90–100, Resp 30/8); etiquetas/unidades/ganancia (`Elect`/`Parche`/`Palas`, `x2`, `1 mV`).

## Fuera de alcance

- Lógica clínica de DEA/Manual/Marcap y alarmas reales de servidor (Fase 7).
- Panel de instructor remoto (Fase 8).

## Decisiones

- uPlot es vanilla: wrapper propio `useUplot` (ref + `useEffect`, `setData`/`destroy`), sin dependencias React nuevas.
- Solo los `<canvas>` se re-renderizan por chunk (ondas ya aisladas del estado lento desde Fase 5).
- Ventana deslizante fija (6–8 s); sin crecimiento ilimitado.
- Determinismo del motor preservado (sin aleatoriedad); Asistolia → línea plana.

## Flujo SDD + TDD

1. Issue [#13](https://github.com/atareao/corsim/issues/13) — hecho.
2. Change `waveforms-vitals`: proposal + deltas (simulation-core, realtime-server, ui-chassis, waveform-rendering) + design + tasks — hecho; **gate de aprobación**.
3. TDD Red-Green-Refactor por requisito: backend (`cargo test`/`clippy`/`fmt`) y frontend (`pnpm test`/`typecheck`/`lint`).
4. `docs/waveforms-vitals.md`; PR a `development` (gitmoji); archivar el change.

## Tareas

- [x] Aprobar el spec del change `waveforms-vitals` (gate).
- [x] Backend: bloques 1–3 (sim-core → protocol + regenerar TS → server) con evidencia RED.
- [x] Frontend: bloques 4–6 (`useUplot`, trazados, numéricos) con evidencia RED.
- [x] Integración y verificación (bloque 7); revisión visual contra `docs/referencia/`.
- [x] PR a `development`; `docs/waveforms-vitals.md`; archivar el change.
