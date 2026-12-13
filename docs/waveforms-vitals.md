# waveforms-vitals — Trazados en tiempo real (uPlot) y numéricos clínicos (Fase 6)

> Issue [#13](https://github.com/atareao/corsim/issues/13) · Épica [#1](https://github.com/atareao/corsim/issues/1) · Plan `plans/PLAN-003-ARCHIVED.md` · Change `openspec/changes/waveforms-vitals/`.

## Qué es

Convierte los contenedores `<canvas>` de la Fase 5 en **trazados reales** (ECG/Plet/Resp) y añade los **numéricos clínicos** con límites de alarma. Es **fullstack**: extiende el motor y el protocolo con las señales que no existían (pletismografía y respiración) y sus vitales, y los dibuja con uPlot en el frontend.

## Ficheros implicados

Backend:
- `backend/crates/sim-core/src/lib.rs` — `Vitals { spo2_percent, resp_rpm }`, `pleth_buffer`, `resp_buffer`, `vitals()`, `Rhythm::resp_rpm()`; perfusión derivada de `Rhythm::has_pulse()`.
- `backend/crates/protocol/src/lib.rs` — `WaveChunk` + `pleth`/`resp`; `RoomState` + `spo2_percent`/`resp_rpm` (serde camelCase + ts-rs).
- `backend/crates/server/src/lib.rs` — el `RoomActor` emite las tres señales por tick y los vitales en el `State`.
- `frontend/src/generated/` — tipos TS regenerados (`RoomState`, `ServerEvent`).

Frontend:
- `frontend/src/hooks/useUplot.ts` — wrapper de uPlot (ref + `useEffect` + `setData`/`destroy`), fábrica **inyectable** (no instancia uPlot real en jsdom).
- `frontend/src/hooks/useRoomStream.ts` / `useRoom.ts` — buffer de ondas con `ecg`/`pleth`/`resp` (acotado a `MAX_WAVE_SAMPLES = 1200`), aislado del estado lento.
- `frontend/src/components/WaveformCanvas/` — `WaveformCanvas.tsx`, `waveformChannels.ts` (etiquetas/unidades/colores desde `tokens.ts`), `waveformUtils.ts` (alineado de datos).
- `frontend/src/components/VitalNumber/VitalNumber.tsx` — numérico por canal con estado de alarma y `aria-live`.
- `frontend/src/pages/MonitorPage.tsx` — integración: propaga `poweredOn`/`rhythm` y cablea vitales/ondas del stream.
- Tests: `MonitorPage.integration.test.tsx` (Power off / Asistolia), `VitalNumber.test.tsx`, `WaveformCanvas.test.tsx`, `useUplot.test.tsx`, `frontend/src/test/mockUPlot.ts`.

## Cómo funciona

- **Motor**: `pleth_buffer`/`resp_buffer` son funciones puras del estado (no avanzan el tiempo, deterministas). **Perfusión = `Rhythm::has_pulse()`**: solo Sinusal perfunde → Plet periódica y SpO₂ 90–100 %; **Asistolia, FV, TV y PEA** → Plet/Resp planas y SpO₂/rpm 0 (PEA = actividad eléctrica sin pulso).
- **Contrato**: cada `WaveChunk` (40 ms / 4 muestras @ 100 Hz) lleva `ecg`/`pleth`/`resp` alineadas por `start_tick`/`sample_rate_hz`; cada `State` lleva `hrPpm`/`spo2Percent`/`respRpm`.
- **Render**: uPlot dibuja cada canal en su `<canvas>` con **ventana deslizante de 6 s** (`WAVEFORM_WINDOW_SECONDS`). Solo los canvas se re-renderizan por chunk (ondas vía `useSyncExternalStore`, fuera del estado lento).
- **Numéricos**: HR (ppm, alarma fuera de 50–120), SpO2 (%, 90–100; 0 = `--`), Resp (rpm, 8–30) con color de alarma; etiquetas/unidades/ganancia (`1 mV` en Elect, `x2` en Parche/Palas) desde `tokens.ts`.
- **Apagado/Asistolia**: al apagar los trazados dejan de actualizarse y se limpian; en Asistolia ECG/Plet se dibujan planos.

## Variables / configuración

- `WAVEFORM_WINDOW_SECONDS = 6`, `MAX_WAVE_SAMPLES = 1200` (12 s @100 Hz). Sin variables de entorno nuevas.
- Límites de alarma: constantes del motor en backend y duplicadas como umbrales de UI (follow-up: exponerlos por protocolo).

## Cómo ejecutar / verificar

- Backend (desde `backend/`): `cargo test`, `cargo clippy --all-targets -- -D warnings`, `cargo fmt --check`.
- Frontend (desde `frontend/`): `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`.
- Raíz: `just check`. Criterio visual: `docs/referencia/03-monitorizacion-base.png`.

## Decisiones

- Perfusión unificada con `has_pulse()`: evita contradicciones clínicas (PEA/TV/FV sin pulso ⇒ sin Plet/SpO₂).
- uPlot inyectable: jsdom no implementa canvas 2D → los tests inyectan `mockUPlot`; en producción usa uPlot real.
- Ondas fuera del estado lento (heredado de Fase 5): evita re-render del chasis a 100 Hz.
- Sinergia de tipos: contrato TS regenerado por ts-rs desde `protocol` (única fuente).

## Follow-ups

- **Fase 7**: lógica clínica DEA/Manual/Marcap, alarmas reales de servidor, audio de carga, y exposición de los límites de alarma por protocolo (hoy duplicados en el frontend).
- **Fase 8**: panel de instructor remoto.
- Refactor menor: unificar etiquetas/unidades `HR`/`ECG`, `SpO2`/`Plet` en un módulo compartido (`frontend/src/domain/`) cuando haya más consumidores.
