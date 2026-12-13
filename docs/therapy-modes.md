# therapy-modes — Modos clínicos DEA / Manual / Marcap + alarmas reales (Fase 7)

> Issue [#15](https://github.com/atareao/corsim/issues/15) · Épica [#1](https://github.com/atareao/corsim/issues/1) · Plan `plans/PLAN-004-ARCHIVED.md` · Change `openspec/changes/therapy-modes/` (archivado tras merge de specs).

## Qué es

Implementa la **lógica clínica** de los 3 modos de terapia del BeneHeart D30 (DEA, Manual, Marcap) sobre el chasis y trazados de Fases 5–6, y convierte las alarmas en **reales de servidor**: límites de alarma expuestos por protocolo (fuente única) y evaluación por tick en el `RoomActor`.

## Ficheros implicados

Backend (`backend/`):
- `crates/sim-core/src/lib.rs` — integra motores de terapia, `Vitals`/`alarm_limits()` (fuente única HR/SpO2/Resp), marcas R y spikes de pacing, entrega de shock diferido.
- `crates/sim-core/src/therapy/{dea,manual,pacer,audio}.rs` — máquinas de estado DEA/Manual/Pacer y eventos de audio (`ChargeTone`, `ShockDelivered`).
- `crates/protocol/src/lib.rs` — `RoomState` extendido (`therapyMode`, `deaState`, `manualState`, `pacerState`, `alarmLimits`), `ServerEvent` (`AlarmLimits`, `Alarms`, `WaveChunk.rWaveMarks/pacingSpikes`), comandos terapia (`SetTherapyMode`, `DeaStartAnalysis/DeaCancel`, `SetManual*`, `SetPacer*`), `EnergyLadder` (misma fuente que `sim-core`).
- `crates/server/src/lib.rs` — `RoomActor`: routing de `Charge/Shock` por modo (validación Idle/Armed, sin mutación en rechazo), `AlarmLimits` por suscriptor al join, alarmas por tick (incl. SpO2==0, lista vacía = limpieza), shock sincronizado persistido al entregarse en R.
- `frontend/src/generated/*` — tipos TS regenerados (ts-rs).

Frontend (`frontend/src/`):
- `hooks/useTherapy.ts`, `useAlarms.ts`, `useChargeTone.ts` (+ tests) — estado derivado, comandos tipados, alarmas desde servidor, tono/bleep Web Audio (lazy, fallback jsdom).
- `components/DeaPanel/*`, `ManualPanel/*`, `PacerPanel/*`, `RcpEventBar/*` — paneles funcionales (tokens).
- `components/TherapyTabs/` + `TherapyArea/` — pestañas DEA/Manual/Marcap funcionales.
- `components/WaveformCanvas/*` — overlay R-wave marks y pacing spikes (hooks uPlot, `setData`, sin recrear por chunk).
- `pages/MonitorPage.tsx` — integración: ondas aisladas en `EcgWaveRow` (perf), energía unificada (D30), CPM/timer 2:00 local documentado, alarmas por canal.
- `components/PhysicalPanel/energySteps.ts` — escalera D30 única.
- `test/fakeEventSource.ts` — helpers para `alarmLimits`/`alarms`/marcas.

## Cómo funciona

- **DEA**: `Idle→PadsConnect→Analyzing→ShockAdvised|NoShockAdvised→Charging→Armed→Delivered|Cancelled`. Solo FV/TV aconsejan shock (200 J). Contador de descargas real.
- **Manual**: escalera D30 `[2,3,5,7,10,20,30,50,70,100,150,200,360]`; carga `Idle→Charging→Charged→Armed`; `Sync` marca R-waves (base temporal = `time_ticks`, misma fase que el ECG) y el shock sincronizado se entrega en la **siguiente R** (no inmediato). Impedancia fija 51 Ω.
- **Pacer**: `Fixed`/`Demand`, rate 40–170 (def 70), output 0–200 (def 30); `Demand` inhibe si ritmo intrínseco ≥ rate; spikes de captura; aviso electrodos si accesorio ≠ `Elect`.
- **Regla palas**: con fuente `Palas`, el shock requiere ambos botones de pala; el botón frontal se deshabilita/bloquea.
- **Alarmas**: `AlarmLimits` (HR 120/50, SpO2 100/90, Resp 30/8) broadcast al join; `Alarms` evaluadas por tick desde `engine.vitals()` (SpO2==0 crítica) y emitidas siempre (vacío = limpieza). UI banner + indicadores por canal.
- **Audio**: `ChargeTone` (rampa 400→1200 Hz rearmada mientras carga) y beep de shock (Web Audio, gesto usuario).

## Variables / configuración

- Sin variables de entorno nuevas. Escalera y límites definidos en `sim-core`/`protocol` (fuente única).
- CPM=110 y ciclo RCP 2:00 son derivación local de frontend mientras DEA/Manual activo (backend no expone feedback CPR); documentado en `MonitorPage.tsx`.

## Cómo ejecutar / verificar

- Backend (desde `backend/`): `cargo test --workspace`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo fmt --check`.
- Frontend (desde `frontend/`): `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`.
- Raíz: `just check`. Criterio visual: `docs/referencia/04-modo-dea.png`, `05-modo-manual.png`, `06-modo-marcap.png`.

## Decisiones

- Lógica clínica en `sim-core` (determinista, sin tokio); `RoomActor` orquesta.
- Sync cardioversión: pendiente hasta la R real (misma base temporal que ECG); no se reporta descarga al solicitarla.
- Límites de alarma por protocolo (el frontend no hardcodea).
- Energía unificada en una sola escalera D30 compartida (físico = selector Manual).
- Perf: ondas en store separado; canvas actualiza por `setData` (sin re-render del chasis por chunk).

## Follow-ups

- **Fase 8**: panel de instructor remoto (cambio de ritmo en vivo, desconexión accesorios, exportar resumen).
- Feedback CPR real desde backend (CPM/ciclo) en vez de derivación local.
- Unificar severidad por canal en la UI con la de `useAlarms` (hoy el indicador de canal marca crítico ante alarma activa) y terminar de tokenizar literales geométricos residuales (`DeaPanel`/`PacerPanel`).
- Impedancia variable por ritmo/paciente.

## Fidelidad visual (réplica D30)

Revisión de fidelidad de la UI contra las fotos de `docs/referencia/` (criterio de aceptación), verificada con capturas headless:

- **Carcasa**: bloque ~4:3 centrado sobre fondo "mesa", carcasa carbón redondeada, bezel negro, tira inferior con rejilla de altavoz, marcas `mindray` / `BeneHeart D30` + distintivo naranja `360`. Pantalla ~72% / botonería ~28%.
- **Botonería**: Power `⏻`, fila `−`/`+`, `Charge` amarillo grande, **Shock = círculo naranja solo con rayo** (`aria-label="Shock"`), `AED` con borde claro, dial circular (sin "OK"). Energía en J discreta (sin display prominente).
- **Barra de estado**: banda azul acero fina; adulto, timer RCP, estado central, batería/red y fecha `dd-mm-yyyy hh:mm`.
- **Monitorización**: ECG verde con `1 mV`, Plet cian y Resp amarillo (trazas `uPlot` **sin ejes, leyenda, cursor ni rejilla**), numéricos a la derecha con etiqueta/unidad y límites diminutos.
- **Acciones rápidas**: una sola fila, con `Función Desfib/Marcap` en degradado naranja como último botón; tres iconos verdes debajo.
- **Panel de terapia**: **cerrado por defecto** (vista base); se abre con `Función Desfib/Marcap` mostrando **DEA**; cabecera con píldora activa melocotón + `✕`; contenido (parches, guía, fármacos) contenido dentro del panel.

> Nota uPlot 1.6.x: `axes: []` **cae al default x+y**; para ocultar ejes hay que pasar `axes: [{ show: false }, { show: false }]` (`waveformUtils.ts`).

## Bootstrap de sesión (frontend)

La vista `/` crea la sesión con `POST /api/sessions` (rol `monitor`) y monta el `RoomProvider` con el id devuelto; sin red antes de tener id. `MonitorPage` acepta `sessionId` opcional (tests) para saltar el bootstrap. La creación es inyectable (`createSessionFn`/`fetchFn`).
