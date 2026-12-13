# PLAN-004 — Fase 7: Modos clínicos DEA / Manual / Marcap + alarmas reales

> Issue [#15](https://github.com/atareao/corsim/issues/15) · Épica #1 · Change `therapy-modes` · Rama `feature/therapy-modes`.

## Objetivo
Implementar la **lógica clínica completa** de los 3 modos de terapia (pestañas en `TherapyArea`) sobre el chasis y trazados ya montados (Fases 5–6), y convertir las alarmas en reales de servidor (exponer límites por protocolo + generar en `RoomActor`).

## Entregables
- OpenSpec change `therapy-modes` con spec deltas y `tasks.md`
- `docs/therapy-modes.md`
- Implementación TDD (backend → frontend) + auditorías `@rust-reviewer` / `@react-reviewer`
- PR a `development` · `plans/PLAN-004-ARCHIVED.md` · `HANDOFF.md` actualizado

---

## Desglose por bloques (orden TDD)

### Bloque 1 — Backend: motor clínico (`sim-core`)
- [ ] **1.1** `TherapyMode` enum (`Dea`, `Manual`, `Pacer`) + estado por modo en `SimEngine`
- [ ] **1.2** **DEA**: máquina de estados (`Idle` → `PadsConnect` → `Analyzing` → `ShockAdvised`/`NoShock` → `Charging` → `Armed` → `Delivered`/`Cancelled`), energía por ritmo (VF/TV → 200J biphasic; PEA/Asystole → no shock), contador descargas
- [ ] **1.3** **Manual**: selector energía (lista estándar D30: 2,3,5,7,10,20,30,50,70,100,150,200,360), `ChargeState` (Idle/Charging/Ready/Armed), impedancia simulada, `Sync` boolean + detección R-wave para cardioversión
- [ ] **1.4** **Pacer**: modo `Fixed`/`Demand`, rate ppm (40–170), output mA (0–200), aviso electrodos ECG, captura simulada (marca pacing spikes en ECG si output > threshold)
- [ ] **1.5** Regla **palas**: `Shock` por palas solo si `source == Palas` y ambos botones pulsados (frontal bloqueado)
- [ ] **1.6** Audio events: `ChargeTone` (ascending), `ShockDelivered` (beep) — solo eventos, sin síntesis

### Bloque 2 — Backend: protocolo + servidor
- [ ] **2.1** Extender `RoomState` / `ServerEvent` con: `therapyMode`, `deaState`, `manualState` (energy, chargeState, impedance, sync), `pacerState` (mode, rate, output, capture), `alarms` (array de `{channel, severity, message}`)
- [ ] **2.2** **Exponer límites de alarma** por protocolo (nuevo `ServerEvent::AlarmLimits` o dentro de `RoomState`) → elimina duplicación frontend
- [ ] **2.3** `RoomActor`: genera alarmas reales por vitales fuera de límites; broadcast; gestiona comandos terapia (`SetTherapyMode`, `DeaAction`, `ManualAction`, `PacerAction`, `SetEnergy`, `Charge`, `Shock`, `SetSync`, `SetPacerParams`)
- [ ] **2.4** TS regenerado (`pnpm gen:types` / `cargo test -p protocol`)

### Bloque 3 — Frontend: hooks y estado terapia
- [ ] **3.1** `useTherapy.ts`: estado local DEA/Manual/Pacer + `useSendCommand` tipado; derive de `RoomState` (alarms, therapyMode, deaState...)
- [ ] **3.2** `useAlarms.ts`: consume `alarms` del stream, muestra banner central + indicadores por canal (rojo/ámbar)
- [ ] **3.3** Audio hook: `useChargeTone()` (Web Audio API, oscilador ascendente durante `ChargeState == Charging`)

### Bloque 4 — Frontend: componentes DEA
- [ ] **4.1** `DeaPanel`: gráfico colocación parches (SVG simple), estados guiados (conectar → analizando → shock/no shock), contador energía/descargas
- [ ] **4.2** `RcpEventBar`: botones Adrenalina/Amiodarona/Atropina/Resumen/Volumen/Menú (disparan comandos)
- [ ] **4.3** Integración en `TherapyTabs`/`TherapyArea` (pestaña DEA funcional)

### Bloque 5 — Frontend: componentes Manual
- [ ] **5.1** `ManualPanel`: gauge CPM (100–120, arco coloreado), timer ciclo 2:00, selector energía (sync con −/+/Charge), impedancia, toggle Sync (marca R en ECG)
- [ ] **5.2** Lógica Charge/Shock: tono ascendente (hook audio), *Ready* visual, Shock parpadea naranja cuando `Armed`, regla palas (frontal deshabilitado si `source == Palas`)

### Bloque 6 — Frontend: componentes Pacer
- [ ] **6.1** `PacerPanel`: toggle Fixed/Demand, steppers Rate/Output, aviso electrodos ECG, pacing spikes en ECG (overlay)

### Bloque 7 — Integración y tests E2E
- [ ] **7.1** Cablear todo en `MonitorPage`: pestañas funcionales, comandos SSE, alarmas reales
- [ ] **7.2** Tests integración: flujo DEA completo, Manual Charge→Shock (synced/unsynced), Pacer capture, alarmas broadcast
- [ ] **7.3** `pnpm test`/`typecheck`/`lint` + `cargo test`/`clippy`/`fmt` verdes · `just check`

---

## Criterios de aceptación (visuales + funcionales)
- Fotos `docs/referencia/04-modo-dea.png`, `05-modo-manual.png`, `06-modo-marcap.png` = referencia
- DEA: transiciones de estado correctas, contador descargas, barra eventos RCP
- Manual: CPM gauge, ciclo 2:00, energía sync con botonería, Sync marca R, Charge tono, Shock armed parpadea, regla palas
- Pacer: Fixed/Demand, rate/output steppers, aviso electrodos, spikes en ECG
- Alarmas: banner central + por canal, límites desde protocolo (no hardcoded)
- Audio: tono ascendente en Charge, beep en Shock

---

## Riesgos / decisiones abiertas
- **Impedancia**: ¿simulada fija por ritmo o variable? → empezar fija (51 Ω) configurable luego
- **Pacing spikes**: ¿overlay en `WaveformCanvas` o capa separada? → overlay en mismo canvas (uPlot `hooks.draw`)
- **Audio**: Web Audio API necesita interacción de usuario (gesto) → activar en primer `Charge` click
- **Límites alarma**: ¿`RoomState.alarmLimits` fijo o `ServerEvent::AlarmLimits` broadcast una vez? → broadcast al join

---

## Referencias
- PRD: `docs/ayuda de gemini ia DF.docx` (sección terapia)
- Fotos: `docs/referencia/04-06`
- Spec actual: `openspec/specs/{simulation-core,realtime-server,ui-chassis,waveform-rendering}`
