# Tasks: waveforms-vitals

TDD estricto con **evidencia RED** por requisito. Backend: `cargo test`/`cargo clippy --all-targets -- -D warnings`/`cargo fmt --check`. Frontend: `pnpm test`/`pnpm typecheck`/`pnpm lint`.

## 1. Motor: señales y vitales (`sim-core`)
- [ ] 1.1 (RED) Test: `pleth_buffer` es periódico, acotado y no constante en Sinusal; plano (~0) en Asistolia. Evidencia RED.
- [ ] 1.2 (GREEN) Implementar generación de pletismografía determinista.
- [ ] 1.3 (RED) Test: `resp_buffer` es periódico, acotado y de frecuencia inferior a la cardiaca. Evidencia RED.
- [ ] 1.4 (GREEN) Implementar generación de respiración.
- [ ] 1.5 (RED) Test: `vitals()` devuelve SpO2 90–100 y rpm>0 en Sinusal; SpO2 no medible (0) en Asistolia. Evidencia RED.
- [ ] 1.6 (GREEN) `Vitals`/`vitals()` coherentes con el ritmo; sin aleatoriedad (reproducibilidad).

## 2. Protocolo (`protocol`)
- [ ] 2.1 (RED) Test: `WaveChunk` serializa/deserializa con `pleth` y `resp`; `RoomState` con `spo2_percent`/`resp_rpm` (roundtrip + export TS). Evidencia RED.
- [ ] 2.2 (GREEN) Extender `WaveChunk` y `RoomState` (serde camelCase + ts-rs) y **regenerar** `frontend/src/generated/`.

## 3. Servidor (`server`)
- [ ] 3.1 (RED) Test de integración: cada `WaveChunk` emitido lleva `ecg`/`pleth`/`resp` de igual longitud y `start_tick`/`sample_rate_hz` compartidos. Evidencia RED.
- [ ] 3.2 (GREEN) `RoomActor` emite las tres señales por tick.
- [ ] 3.3 (RED) Test: el `State` difundido incluye `spo2_percent` y `resp_rpm` coherentes. Evidencia RED.
- [ ] 3.4 (GREEN) Añadir vitales al `State` difundido.

## 4. Frontend: wrapper uPlot
- [ ] 4.1 (RED) Test: `useUplot` crea una instancia uPlot sobre el `<canvas>` y la destruye en cleanup (uPlot mock/inyectable). Evidencia RED.
- [ ] 4.2 (GREEN) Hook `useUplot` (ref + `useEffect`, `setData`, `destroy`), sin dependencias nuevas.

## 5. Frontend: trazados
- [ ] 5.1 (RED) Test: `WaveformCanvas` dibuja ECG/Plet/Resp desde el buffer (uPlot inyectado) y no usa SVG. Evidencia RED.
- [ ] 5.2 (GREEN) Render de los tres canales con ventana acotada; alimentación desde `useWaves()`.
- [ ] 5.3 (RED) Test: Asistolia → línea base plana en ECG y Plet. Evidencia RED.
- [ ] 5.4 (GREEN) Manejo de línea plana / sin señal.
- [ ] 5.5 (RED) Test: al apagar, los trazados dejan de actualizarse y se limpian. Evidencia RED.
- [ ] 5.6 (GREEN) Pausa/limpieza en apagado.

## 6. Frontend: numéricos clínicos
- [ ] 6.1 (RED) Test: `VitalNumber` muestra HR/SpO2/Resp con unidad y estado de alarma según límites (120/50, 90–100, 30/8). Evidencia RED.
- [ ] 6.2 (GREEN) `VitalNumber` con estados normal/alarma (tokens).
- [ ] 6.3 (RED) Test: etiquetas/unidades/ganancia (`ECG`/`mV`/`1 mV`, `SpO2`/`%`, `Resp`/`rpm`, fuente `Elect`/`Parche`/`Palas`, `x2`). Evidencia RED.
- [ ] 6.4 (GREEN) Etiquetas/unidades/ganancia en los canales.

## 7. Integración y verificación
- [ ] 7.1 (RED) Test de integración: flujo SSE con `state` (vitales) + `wave` (ecg/pleth/resp) actualiza trazados y numéricos en `MonitorPage`. Evidencia RED.
- [ ] 7.2 (GREEN) Cableado final; ajustar fakes de test existentes al nuevo `WaveChunk`/`RoomState`.
- [ ] 7.3 `cargo test`/`clippy`/`fmt` y `pnpm test`/`typecheck`/`lint` verdes; `just check` y build OK.
- [ ] 7.4 Revisión visual contra `docs/referencia/03-monitorizacion-base.png`.
- [ ] 7.5 `docs/waveforms-vitals.md`; PR a `development`; archivar el change.
