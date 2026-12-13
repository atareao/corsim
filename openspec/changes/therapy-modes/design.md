# Design

## Context

Fase 6 entregó: chasis UI (75/25), status bar, botonería física, trazados uPlot (ECG/Plet/Resp, ventana 6s, Asistolia plana, limpieza al apagar), numéricos con alarmas visuales (HR 120/50, SpO2 90–100, Resp 30/8), SSE stream (`state` + `wave` con 3 señales), `RoomState` con `spo2Percent`/`respRpm`. Motor `sim-core` puro/determinista, `protocol` con ts-rs, `server` RoomActor 40ms/4 muestras @100Hz. Fotos referencia: `docs/referencia/04-modo-dea.png`, `05-modo-manual.png`, `06-modo-marcap.png`.

**Constraints**: TS 5.9.3 (no 7), ts-rs v12 sin feature `export`, `store` usa `sqlx::query` runtime, `sim-core` sin tokio/axum/sqlx. Frontend tests: `setup.ts` sin auto-cleanup → `afterEach(cleanup)`, `EventSource` y `uPlot` no funcionan en jsdom → fakes inyectables (`fakeEventSource.ts`, `mockUPlot.ts`).

## Goals / Non-Goals

**Goals:**
- Lógica clínica completa DEA/Manual/Pacer en `sim-core` (máquinas de estado, reglas, audio events)
- Alarmas reales generadas en servidor + límites expuestos por protocolo (elimina duplicación frontend)
- Componentes terapia funcionales con UX fiel a fotos (gráficos, estados, gauge CPM, spikes pacing)
- Audio Web API: tono ascendente en Charge, beep en Shock
- Integración end-to-end: pestañas funcionales, comandos SSE, alarmas banner/por canal

**Non-Goals:**
- Panel instructor remoto (Fase 8)
- Persistencia de rescates más allá del log existente
- Síntesis de voz real (solo eventos de audio; texto guiado en DEA)
- Impedancia variable por ritmo (empezar fija 51 Ω)

## Decisions

### 1. Estado terapia en `SimEngine` vs `RoomActor`
**Decisión**: Toda la lógica clínica (máquinas de estado DEA/Manual/Pacer, reglas palas, sincronía, pacing, audio events) vive en `SimEngine` (`sim-core`). `RoomActor` solo reenvía comandos, expone estado en `State` y genera alarmas por límites.
**Razón**: `sim-core` es puro/determinista/testable sin tokio; mantiene la arquitectura Fase 6. `RoomActor` queda como adaptador.
**Alternativa**: Lógica en `RoomActor` — descartada (acopla tokio, rompe determinismo, difícil test).

### 2. Representación de `Sync` y cardioversión
**Decisión**: `Sync: bool` en `ManualState`. Cuando `true`, `SimEngine` marca R-waves en `ecg_buffer` (pico vertical en muestra R) y `Shock` se encola para disparar en la siguiente R-wave (estado `ArmedSynced` interno). `WaveChunk` lleva las marcas R para que frontend las dibuje.
**Razón**: Cardioversión sincronizada es requisito clínico core; marcas R visibles en ECG son criterio visual (foto 05).
**Alternativa**: Solo flag sin marcas R — descartada (no permite verificación visual).

### 3. Pacing spikes en ECG
**Decisión**: `SimEngine.ecg_buffer` incluye spikes de marcapaso (pulsos estrechos de 2ms a la rate programada) cuando `Pacer.active && output > threshold`. Frontend los dibuja igual (uPlot `hooks.draw` overlay). Threshold simulado fijo (ej. 40 mA).
**Razón**: Spikes son criterio visual de captura (foto 06); mantener en motor asegura determinismo.
**Alternativa**: Solo frontend — descartada (rompe determinismo, desincroniza con motor).

### 4. Audio events vs síntesis
**Decisión**: `SimEngine` emite `AudioEvent::ChargeTone` (cada tick en `Charging`) y `AudioEvent::ShockDelivered` (evento discreto). Frontend `useChargeTone` usa Web Audio API: `OscillatorNode` frecuencia ascendente 400→1200 Hz durante `Charging`; `AudioContext.resume()` en primer click usuario (gesture).
**Razón**: Separación responsabilidad: motor = cuándo; frontend = cómo. Web Audio API requiere gesto usuario.
**Alternativa**: Archivos de audio pregrabados — descartada (menos flexible, más assets).

### 5. Alarmas reales: `State.alarms` vs evento dedicado
**Decisión**: Incluir `alarms: Alarm[]` en `State` (broadcast cada tick). `Alarm { channel: "hr"|"spo2"|"resp", severity: "critical"|"warning", message: string }`. Además, `ServerEvent::AlarmLimits` broadcast único al join con `{ hr: {min,max}, spo2: {min,max}, resp: {min,max} }`.
**Razón**: `State` ya broadcast cada tick; añadir array es mínimo cambio. `AlarmLimits` elimina hardcode frontend.
**Alternativa**: Evento `alarm` SSE separado — descartada (más complejidad, orden relativo a `state`).

### 6. DEA state machine granularity
**Decisión**: Estados: `Idle` → `PadsConnect` (espera accesorio `Parche`) → `Analyzing` (simula 5-10s) → `ShockAdvised`|`NoShockAdvised` → `Charging` (auto si advised) → `Armed` → `Delivered`|`Cancelled`. Transiciones automáticas salvo `StartAnalysis` (usuario) y `Shock` (usuario en `Armed`).
**Razón**: Refleja flujo real D30 (foto 04); `Analyzing` tiempo fijo determinista.

### 7. Energía Manual: escalera D30 hardcodeada en motor
**Decisión**: `ENERGY_LADDER = [2,3,5,7,10,20,30,50,70,100,150,200,360]` en `sim-core`. `SetEnergy` valida contra lista. Frontend usa misma lista (compartida via `protocol` o `energySteps.ts` existente).
**Razón**: Escalera fija del dispositivo; evitar desincronización.
**Alternativa**: Rango 1-360 cualquier valor — descartada (no fiel al dispositivo).

### 8. Impedancia simulada
**Decisión**: Valor fijo configurable (default 51 Ω) en `ManualState.impedance`. No varía por ritmo en Fase 7.
**Razón**: Simplificación; foto 05 muestra valor fijo. Extensible en Fase 8.

### 9. Compartir `energySteps` entre backend y frontend
**Decisión**: Exportar `ENERGY_LADDER` desde `protocol` (ts-rs) → `frontend/src/generated/`. Frontend usa esa lista en selector y botonería.
**Razón**: Single source of truth; ya hay patrón `generated/` para tipos compartidos.

## Risks / Trade-offs

| Riesgo | Mitigación |
|--------|------------|
| Complejidad estado terapia en `SimEngine` crece mucho | Separar submódulos internos (`dea.rs`, `manual.rs`, `pacer.rs`, `audio.rs`) bajo `sim-core/src/therapy/` |
| Web Audio API `AudioContext` suspendido sin gesto usuario | Activar en primer `Charge` click (`useChargeTone` llama `resume()`); testear en navegador real |
| `Sync` + R-wave marks determinismo en buffer | `ecg_buffer` genera marcas R en posiciones fijas por ritmo Sinusal; test unitario verifica posiciones |
| Pacing spikes + ECG base en mismo buffer | Spikes superpuestos aditivos; test verifica forma combinada |
| Alarmas cada tick → ruido en UI | `RoomActor` deduplica: solo emite alarma si cambia severidad/canal vs tick anterior |
| ts-rs export de `ENERGY_LADDER` (array) | Usar `#[ts(export)]` en `const ENERGY_LADDER: &[u16]` o struct wrapper |

## Migration Plan

1. **Backend**: `sim-core` (therapy modules) → `protocol` (tipos + `ENERGY_LADDER` + `AlarmLimits`) → `server` (RoomActor alarmas + comandos) → regenerar TS.
2. **Frontend hooks**: `useTherapy`, `useAlarms`, `useChargeTone` (tests con fake audio context).
3. **Frontend componentes**: `DeaPanel`, `ManualPanel`, `PacerPanel`, `RcpEventBar` (tests unitarios + integración con `MonitorPage`).
4. **Integración**: `MonitorPage` cablea todo, `WaveformCanvas` overlay spikes (uPlot `hooks.draw`).
5. **Verificación**: `just check` verde, auditorías, `docs/therapy-modes.md`, PR.

## Open Questions

- ¿`Impedance` variable por ritmo en Fase 8? (Dejar hook en `ManualState` para extender)
- ¿Umbral captura pacing configurable por instructor? (Fase 8 panel instructor)
- ¿Tiempo `Analyzing` DEA fijo 8s o configurable? (Empezar 8s determinista)
