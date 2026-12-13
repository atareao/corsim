# Design: waveforms-vitals

## Context

Fase 6 (fullstack). La Fase 5 monta los `<canvas>` y la capa SSE (`useWaves()`/`getWaves()`, buffer acotado `MAX_WAVE_SAMPLES = 1200`). El backend solo genera ECG (`sim-core`) y `WaveChunk { ecg, start_tick, sample_rate_hz }`; `RoomState` solo lleva `hr_ppm`. Esta fase añade las señales Plet y Resp y los vitales, y dibuja los trazados con uPlot.

## Goals / Non-Goals

**Goals**
- Señales Plet y Resp deterministas en el motor, transportadas por el stream y renderizadas con uPlot.
- Numéricos clínicos con límites de alarma; etiquetas/unidades/ganancia fieles al equipo.
- Sin fugas de memoria y sin re-render del chasis por cada chunk (ya resuelto en Fase 5: ondas aisladas del estado lento).

**Non-Goals**
- Lógica clínica de terapia, alarmas de servidor, audio (Fase 7). Panel instructor (Fase 8).

## Decisions

- **Motor (`sim-core`)**: añadir `pleth_buffer(samples)` y `resp_buffer(samples)` análogos a `ecg_buffer`, como funciones puras del estado (no avanzan tiempo). Formas:
  - Plet: pulso periódico suavizado a la frecuencia efectiva del ritmo (perfusión), plano en Asistolia.
  - Resp: sinusoide lenta (p. ej. 12–16 rpm) con ligera modulación; acotada.
  - `vitals()` → `Vitals { spo2_percent: u16, resp_rpm: u16 }`; Asistolia → SpO2 0 (no medible).
  - Determinismo preservado: sin aleatoriedad (cumple el requisito *Deterministic tick*).
- **Protocolo (`protocol`)**: extender `WaveChunk` con `pleth: Vec<f64>` y `resp: Vec<f64>`; extender `RoomState` con `spo2_percent: u16` y `resp_rpm: u16`. serde camelCase + `ts-rs` (regenera `frontend/src/generated/`). Cambio de contrato compartido → regenerar tipos antes de tocar el frontend.
- **Servidor (`server`)**: el `RoomActor` incluye `pleth`/`resp` en el `WaveChunk` por tick (mismas 4 muestras @100 Hz) y añade los vitales al `State`. Sin cambios de arquitectura.
- **Frontend — render**: `uplot` es vanilla; se escribe un wrapper propio `useUplot` (ref al contenedor `<canvas>`, `uPlot` en `useEffect` con cleanup `destroy()`), sin añadir dependencias externas de React. Los datos se alimentan desde `useWaves()` (store aislado de Fase 5) vía `setData` en un `requestAnimationFrame`/efecto suscrito al store, de modo que **solo** los canvas se re-renderizan por chunk.
- **Ventana**: ventana deslizante fija (p. ej. 6–8 s) con `scales.x` fijo; sin acumulación ilimitada. El buffer ya está acotado a 1200 muestras.
- **Numéricos**: componentes de vital por canal (`VitalNumber`) con estado normal/alarma según límites (`HR 120/50`, `SpO2 90–100`, `Resp 30/8`) usando `tokens.ts`. La lógica de umbrales puede duplicar los constantes del motor si no se exponen por protocolo; se documenta.
- **Etiquetas/ganancia**: `ECG`/`SpO2`(`Plet`)/`Resp`, unidad (`mV`, `%`, `rpm`), ganancia `x2`/`1 mV`, fuente desde `state.accessory` (`Elect`/`Parche`/`Palas`).
- **Apagado**: al apagar, parar la alimentación de datos y limpiar (`clear`).

## Risks / Trade-offs

- **Cambio de protocolo**: `WaveChunk`/`RoomState` cambian; hay que regenerar TS y actualizar los fakes de test del frontend. Se mitiga regenerando primero y ajustando los fakes existentes (`frontend/src/test/fakeEventSource.ts`, tests de Fase 5).
- **uPlot a 25 Hz**: redibujar tres canvas a esa tasa es barato con ventana fija; se evita recrear instancias (solo `setData`).
- **Determinismo**: las nuevas ondas deben seguir siendo funciones puras deterministas (test de reproducibilidad).
- **Duplicación de límites**: si los límites no se exponen por protocolo, se duplican constantes en el frontend; follow-up: exportarlos en `RoomState`/constantes.

## Migration Plan

Flujo SDD+TDD: proposal → specs (gate) → backend RED/GREEN (sim-core → protocol → server → regenerar TS) → frontend RED/GREEN (useUplot → trazados → numéricos → integración) → PR a `development` → archivar. Sin migración de datos.
